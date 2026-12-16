// Supabase Edge Function: process-resource
// Ingests documents (PDF, Image/OCR, TXT, DOCX, URL), chunks them, generates vector embeddings, and stores them in Supabase.

import { getSupabaseClient, getScopedSupabaseClient, getEnv } from '../_shared/supabase-client.js';
import { corsHeaders, handleOptions, jsonResponse } from '../_shared/cors.js';
import { safeFetchWebContent } from '../_shared/security.js';
import { chunkText } from '../_shared/chunker.js';
import { generateEmbeddings } from '../_shared/embeddings.js';
import { callGeminiGenerate } from '../_shared/gemini.js';

export const handleRequest = async (req) => {
  const optionsResponse = handleOptions(req);
  if (optionsResponse) return optionsResponse;

  try {
    const body = await req.json();
    const {
      sessionId,
      userId,
      title,
      sourceType, // 'file' | 'url' | 'text' | 'ocr'
      fileData,   // base64 data for files/images
      fileName,
      fileSize = 0,
      mimeType,
      url,
      rawText,
    } = body;

    if (!sessionId && !title) {
      return jsonResponse({ error: 'Missing sessionId or title' }, 400);
    }

    // Configurable Storage Limit Check (e.g. 15MB max file size)
    const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024;
    if (fileSize > MAX_FILE_SIZE_BYTES) {
      return jsonResponse({
        error: `File size exceeds the allowable limit of ${MAX_FILE_SIZE_BYTES / (1024 * 1024)}MB.`,
      }, 400);
    }

    let extractedText = '';
    const resourceTitle = title || fileName || (url ? new URL(url).hostname : 'Uploaded Resource');

    // 1. Ingestion Branch by Source Type
    if (sourceType === 'url') {
      if (!url) {
        return jsonResponse({ error: 'Missing URL parameter' }, 400);
      }
      console.log(`Ingesting URL: ${url}`);
      const fetchResult = await safeFetchWebContent(url);
      extractedText = fetchResult.text;
    } else if (sourceType === 'text') {
      extractedText = rawText || '';
    } else if (sourceType === 'ocr' || (sourceType === 'file' && mimeType?.startsWith('image/'))) {
      // Use Gemini Vision for OCR
      if (!fileData) {
        return jsonResponse({ error: 'Missing image data for OCR' }, 400);
      }
      console.log('Extracting text via Gemini OCR...');
      extractedText = await performGeminiOcr(fileData);
    } else if (sourceType === 'file') {
      // Decode base64 file data or raw text
      if (rawText) {
        extractedText = rawText;
      } else if (fileData) {
        extractedText = decodeBase64ToText(fileData);
      }
    }

    if (!extractedText || extractedText.trim().length === 0) {
      return jsonResponse({
        error: 'No readable text could be extracted from the provided resource.',
      }, 400);
    }

    // 2. Document Chunking
    console.log(`Chunking extracted text (${extractedText.length} characters)...`);
    const chunks = chunkText(extractedText, { chunkSize: 500, chunkOverlap: 100 });

    if (chunks.length === 0) {
      return jsonResponse({ error: 'Failed to split text into chunks' }, 400);
    }

    // 3. Embedding Generation (Hugging Face / Open Source compatible 384-dim)
    console.log(`Generating embeddings for ${chunks.length} chunks...`);
    const chunkTexts = chunks.map(c => c.text);
    const embeddings = await generateEmbeddings(chunkTexts);

    // 4. Persistence to Supabase (or Local Session for Guests)
    const isGuestSession = Boolean(!userId || sessionId?.startsWith('local-'));

    // If running in guest/local mode without an authenticated user, return local resource cleanly
    if (isGuestSession) {
      console.log('Guest session detected: returning vectorized chunks for local session storage.');
      return jsonResponse({
        success: true,
        resource: {
          id: `local-res-${Date.now()}`,
          session_id: sessionId || null,
          title: resourceTitle,
          source_type: sourceType,
          file_name: fileName || null,
          file_size: fileSize,
          mime_type: mimeType || null,
          source_url: url || null,
          raw_text: extractedText,
          status: 'completed',
          metadata: {
            chunkCount: chunks.length,
            charCount: extractedText.length,
          },
        },
        rawText: extractedText,
        chunkCount: chunks.length,
        sampleChunks: chunks.slice(0, 3).map(c => ({ index: c.index, text: c.text })),
        extractedLength: extractedText.length,
        storage: 'local',
      });
    }

    // Authenticated user flow: persist to Supabase with caller-scoped JWT
    const { supabase, userId: authUserId } = await getScopedSupabaseClient(req);
    const effectiveUserId = authUserId || userId;

    if (!supabase) {
      return jsonResponse({
        error: 'Database connection is not configured on the server.',
      }, 503);
    }

    // Insert Resource record
    const { data: resourceData, error: resourceError } = await supabase
      .from('study_resources')
      .insert({
        session_id: sessionId || null,
        user_id: effectiveUserId,
        title: resourceTitle,
        source_type: sourceType,
        file_name: fileName || null,
        file_size: fileSize,
        mime_type: mimeType || null,
        source_url: url || null,
        raw_text: extractedText,
        status: 'completed',
        metadata: {
          chunkCount: chunks.length,
          charCount: extractedText.length,
        },
      })
      .select()
      .single();

    if (resourceError) {
      console.error('Database resource insert error:', resourceError);
      return jsonResponse({
        error: `Database error storing resource: ${resourceError.message}`,
        code: resourceError.code,
      }, 500);
    }

    const resourceRecord = resourceData;

    // Insert Document Chunks
    const chunkInserts = chunks.map((c, i) => ({
      resource_id: resourceRecord.id,
      session_id: sessionId || null,
      user_id: effectiveUserId,
      chunk_index: c.index,
      chunk_text: c.text,
      token_count: c.tokenCount,
      embedding: embeddings[i],
      metadata: {
        resourceTitle,
        charCount: c.charCount,
      },
    }));

    const { data: insertedChunks, error: chunkError } = await supabase
      .from('document_chunks')
      .insert(chunkInserts)
      .select('id, chunk_index, chunk_text, token_count');

    if (chunkError) {
      console.error('Database chunk insert error:', chunkError);
      return jsonResponse({
        error: `Database error storing document chunks: ${chunkError.message}`,
        code: chunkError.code,
      }, 500);
    }

    return jsonResponse({
      success: true,
      resource: {
        ...resourceRecord,
        raw_text: extractedText,
      },
      rawText: extractedText,
      chunkCount: chunks.length,
      sampleChunks: chunks.slice(0, 3).map(c => ({ index: c.index, text: c.text })),
      extractedLength: extractedText.length,
      storage: 'database',
    });
  } catch (error) {
    console.error('Error in process-resource:', error);
    return jsonResponse({
      error: error instanceof Error ? error.message : 'Unknown processing error',
    }, 500);
  }
};

/**
 * Extracts text from an image using Gemini Flash vision
 */
async function performGeminiOcr(imageBase64) {
  const apiKey = getEnv('GEMINI_API_KEY') || getEnv('LOVABLE_API_KEY');
  if (!apiKey) {
    throw new Error('AI API Key not configured for OCR');
  }

  if (getEnv('GEMINI_API_KEY')) {
    const base64Clean = imageBase64.replace(/^data:image\/\w+;base64,/, '');
    return await callGeminiGenerate({
      contents: [{
        parts: [
          { text: 'Extract all readable text from this image accurately. Return only the extracted text.' },
          { inlineData: { mimeType: 'image/jpeg', data: base64Clean } },
        ],
      }],
      apiKey: getEnv('GEMINI_API_KEY'),
    });
  }

  // Gateway fallback
  const endpoint = 'https://ai.gateway.lovable.dev/v1/chat/completions';
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'google/gemini-2.5-flash',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Extract all readable text, notes, equations, and tables from this document accurately. Preserve structure.',
            },
            {
              type: 'image_url',
              image_url: { url: imageBase64 },
            },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`OCR gateway responded with ${response.status}`);
  }
  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
}

/**
 * Basic base64 to utf8 decoder
 */
function decodeBase64ToText(base64) {
  try {
    const clean = base64.replace(/^data:[^;]+;base64,/, '');
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch (_e) {
    return '';
  }
}
