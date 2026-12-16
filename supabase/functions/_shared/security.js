// SSRF (Server-Side Request Forgery) Protection & Security Utilities

/**
 * Validates whether a target URL is safe for server-side ingestion.
 * Rejects private IPs, loopback, link-local metadata, non-http(s) schemes.
 * @param {string} inputUrl 
 * @returns {{ safe: boolean, error?: string, parsedUrl?: URL }}
 */
export function validateUrlForIngestion(inputUrl) {
  if (!inputUrl || typeof inputUrl !== 'string') {
    return { safe: false, error: 'URL must be a non-empty string' };
  }

  let parsed;
  try {
    parsed = new URL(inputUrl.trim());
  } catch (_e) {
    return { safe: false, error: 'Invalid URL format' };
  }

  // 1. Only allow HTTP and HTTPS
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { safe: false, error: `Protocol "${parsed.protocol}" is not allowed. Only HTTP and HTTPS are permitted.` };
  }

  const hostname = parsed.hostname.toLowerCase();

  // 2. Reject localhost and local domains
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === '0.0.0.0'
  ) {
    return { safe: false, error: 'Access to localhost/local network addresses is prohibited' };
  }

  // 3. Reject exotic IP formats (single integer decimal, hex, octal)
  if (/^0x[0-9a-f]+$/i.test(hostname) || /^\d+$/.test(hostname)) {
    return { safe: false, error: 'Numeric or hexadecimal IP address formats are forbidden' };
  }

  // 4. Reject IPv4 Private, Loopback, Link-Local, and Cloud Metadata ranges
  // Matches: 127.0.0.1, 10.x.x.x, 192.168.x.x, 172.16-31.x.x, 169.254.x.x (AWS/GCP metadata)
  const ipv4Pattern = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
  const match = hostname.match(ipv4Pattern);
  if (match) {
    // Check for leading zero octal notation
    if (hostname.split('.').some(part => part.length > 1 && part.startsWith('0'))) {
      return { safe: false, error: 'Octal IP addresses are forbidden' };
    }

    const [_, o1, o2] = match.map(Number);
    // 127.0.0.0/8 - Loopback
    if (o1 === 127) {
      return { safe: false, error: 'Loopback IP addresses are forbidden' };
    }
    // 10.0.0.0/8 - Private
    if (o1 === 10) {
      return { safe: false, error: 'Private RFC1918 IP addresses are forbidden' };
    }
    // 172.16.0.0/12 - Private
    if (o1 === 172 && o2 >= 16 && o2 <= 31) {
      return { safe: false, error: 'Private RFC1918 IP addresses are forbidden' };
    }
    // 192.168.0.0/16 - Private
    if (o1 === 192 && o2 === 168) {
      return { safe: false, error: 'Private RFC1918 IP addresses are forbidden' };
    }
    // 169.254.0.0/16 - Link-local / Cloud metadata (e.g. 169.254.169.254)
    if (o1 === 169 && o2 === 254) {
      return { safe: false, error: 'Link-local and cloud metadata addresses are forbidden' };
    }
    // 0.0.0.0/8
    if (o1 === 0) {
      return { safe: false, error: 'Invalid destination IP address' };
    }
  }

  // 5. Reject IPv6 loopback (::1), Unique Local Addresses (fc00::/7, fe80::/10), and IPv4-mapped IPv6
  const cleanHost = hostname.replace(/^\[|\]$/g, '');
  if (
    cleanHost === '::1' ||
    cleanHost === '::' ||
    cleanHost.startsWith('::ffff:') ||
    cleanHost.startsWith('fc') ||
    cleanHost.startsWith('fd') ||
    cleanHost.startsWith('fe80')
  ) {
    return { safe: false, error: 'IPv6 private, loopback, or mapped addresses are forbidden' };
  }

  return { safe: true, parsedUrl: parsed };
}

/**
 * Safely fetches public web content with timeout, size limit, SSRF and redirect validation.
 * @param {string} url 
 * @param {number} maxBytes (default 5MB)
 * @param {number} timeoutMs (default 10s)
 */
export async function safeFetchWebContent(url, maxBytes = 5 * 1024 * 1024, timeoutMs = 10000) {
  let initialValidation = validateUrlForIngestion(url);
  if (!initialValidation.safe) {
    throw new Error(`SSRF Security Error: ${initialValidation.error}`);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let currentUrl = initialValidation.parsedUrl.href;
    let redirectCount = 0;
    const MAX_REDIRECTS = 3;
    let response;

    while (true) {
      response = await fetch(currentUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'EduLang-Bot/2.0 (Educational Ingestion Engine)',
          'Accept': 'text/html,text/plain,application/xhtml+xml;q=0.9,*/*;q=0.8',
        },
        redirect: 'manual',
      });

      // Handle HTTP redirects (301, 302, 303, 307, 308)
      if (response.status >= 300 && response.status < 400) {
        redirectCount++;
        if (redirectCount > MAX_REDIRECTS) {
          throw new Error('Too many redirects encountered while fetching resource');
        }

        const locationHeader = response.headers.get('location');
        if (!locationHeader) {
          throw new Error('Redirect response missing Location header');
        }

        const resolvedRedirect = new URL(locationHeader, currentUrl).href;
        const redirectCheck = validateUrlForIngestion(resolvedRedirect);
        if (!redirectCheck.safe) {
          throw new Error(`SSRF Security Error: Redirect target is forbidden: ${redirectCheck.error}`);
        }

        currentUrl = redirectCheck.parsedUrl.href;
        continue;
      }

      break;
    }

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Remote server responded with HTTP status ${response.status}: ${response.statusText}`);
    }

    // Check Content-Length header if available
    const contentLength = response.headers.get('content-length');
    if (contentLength && parseInt(contentLength, 10) > maxBytes) {
      throw new Error(`Resource size exceeds limit of ${Math.round(maxBytes / (1024 * 1024))}MB`);
    }

    const contentType = response.headers.get('content-type') || '';
    const rawText = await response.text();

    if (rawText.length > maxBytes) {
      throw new Error(`Downloaded content exceeds size limit of ${Math.round(maxBytes / (1024 * 1024))}MB`);
    }

    // Strip HTML tags if HTML
    let extractedText = rawText;
    if (contentType.includes('text/html') || rawText.includes('<html')) {
      extractedText = cleanHtmlText(rawText);
    }

    return {
      text: extractedText,
      contentType,
      url: currentUrl,
    };
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      throw new Error('Connection timed out while fetching remote URL');
    }
    throw err;
  }
}

/**
 * Cleans HTML markup into plain text content.
 * @param {string} html 
 * @returns {string}
 */
export function cleanHtmlText(html) {
  return html
    // Remove script and style tags and their contents
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    // Replace breaks and paragraphs with newlines
    .replace(/<(br|p|div|h[1-6]|li)\b[^>]*>/gi, '\n')
    // Remove all remaining HTML tags
    .replace(/<[^>]+>/g, ' ')
    // Decode common entities
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    // Normalize excessive whitespace
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n/g, '\n\n')
    .trim();
}
