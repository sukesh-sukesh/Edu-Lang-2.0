import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateUrlForIngestion, cleanHtmlText } from '../supabase/functions/_shared/security.js';

describe('SSRF Protection & URL Security', () => {
  it('should accept valid public HTTPS and HTTP URLs', () => {
    const valid1 = validateUrlForIngestion('https://en.wikipedia.org/wiki/Biology');
    assert.equal(valid1.safe, true);

    const valid2 = validateUrlForIngestion('http://example.edu/curriculum/syllabus');
    assert.equal(valid2.safe, true);
  });

  it('should reject loopback addresses (127.0.0.1, localhost)', () => {
    const res1 = validateUrlForIngestion('http://127.0.0.1:8000/secret');
    assert.equal(res1.safe, false);

    const res2 = validateUrlForIngestion('http://localhost:3000/admin');
    assert.equal(res2.safe, false);

    const res3 = validateUrlForIngestion('http://test.localhost/');
    assert.equal(res3.safe, false);
  });

  it('should reject AWS/Cloud metadata service addresses', () => {
    const res = validateUrlForIngestion('http://169.254.169.254/latest/meta-data/');
    assert.equal(res.safe, false);
    assert.ok(res.error.includes('forbidden'));
  });

  it('should reject RFC1918 private IPv4 networks (10.0.0.0, 192.168.0.0, 172.16.0.0)', () => {
    assert.equal(validateUrlForIngestion('http://10.0.0.1/').safe, false);
    assert.equal(validateUrlForIngestion('http://192.168.1.1/router').safe, false);
    assert.equal(validateUrlForIngestion('http://172.20.0.5/').safe, false);
  });

  it('should reject non-http schemes (file, ftp, gopher)', () => {
    assert.equal(validateUrlForIngestion('file:///etc/passwd').safe, false);
    assert.equal(validateUrlForIngestion('ftp://fileserver/data').safe, false);
  });

  it('should reject exotic IP formats like integer decimal and octal notation', () => {
    assert.equal(validateUrlForIngestion('http://2130706433/').safe, false); // 127.0.0.1 in decimal
    assert.equal(validateUrlForIngestion('http://0177.0.0.1/').safe, false); // 127.0.0.1 in octal
    assert.equal(validateUrlForIngestion('http://0x7f000001/').safe, false); // hex notation
  });

  it('should reject IPv6 loopback and mapped addresses', () => {
    assert.equal(validateUrlForIngestion('http://[::1]/').safe, false);
    assert.equal(validateUrlForIngestion('http://[::ffff:127.0.0.1]/').safe, false);
  });

  it('should clean HTML tags and extract readable text', () => {
    const html = '<html><body><h1>Intro</h1><script>evil()</script><p>Photosynthesis is vital.</p></body></html>';
    const text = cleanHtmlText(html);
    assert.ok(text.includes('Photosynthesis is vital.'));
    assert.ok(!text.includes('evil()'));
    assert.ok(!text.includes('<h1>'));
  });
});
