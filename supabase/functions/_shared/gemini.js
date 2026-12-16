// supabase/functions/_shared/gemini.js
// Centralized Gemini API client with modern model routing, automatic fallback, and robust error diagnostics.

import { getEnv } from './supabase-client.js';

export const GEMINI_TEXT_MODELS = [
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-3-flash-preview',
  'gemini-flash-latest',
];

export const GEMINI_EMBEDDING_MODELS = [
  'gemini-embedding-001',
  'gemini-embedding-2',
  'gemini-embedding-2-preview',
];

/**
 * Calls Google Gemini generateContent with fallback across modern supported models.
 *
 * @param {Object} options
 * @param {Array} options.contents - Array of content objects matching Gemini API spec
 * @param {string} [options.systemInstruction] - Optional system instruction
 * @param {string} [options.apiKey] - Optional explicit key override
 * @returns {Promise<string>} Generated text content
 */
export async function callGeminiGenerate({ contents, systemInstruction, apiKey }) {
  const key = apiKey || getEnv('GEMINI_API_KEY');
  if (!key) {
    throw new Error('AI service not configured. Please set GEMINI_API_KEY in .env.');
  }

  let lastError = null;

  for (const model of GEMINI_TEXT_MODELS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
      
      const bodyPayload = { contents };
      if (systemInstruction) {
        bodyPayload.systemInstruction = {
          parts: [{ text: systemInstruction }],
        };
      }

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });

      if (res.ok) {
        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text !== undefined) {
          return text;
        }
      }

      // Handle non-200 responses
      let errorMsg = `HTTP ${res.status} ${res.statusText}`;
      try {
        const errJson = await res.json();
        if (errJson.error?.message) {
          errorMsg = errJson.error.message;
        }
      } catch (_e) {
        // ignore JSON parse error
      }

      lastError = new Error(`Gemini API error (${model}): ${errorMsg}`);

      // If error is high demand (503), not found (404), or quota limit (429), try next model in fallback list
      if (res.status === 503 || res.status === 404 || res.status === 429) {
        console.warn(`Model ${model} returned ${res.status}, trying fallback model...`);
        continue;
      }

      // For auth errors (400, 401, 403), stop immediately as other models will fail with the same key
      throw lastError;
    } catch (err) {
      lastError = err;
      if (err.message && (err.message.includes('API_KEY_INVALID') || err.message.includes('permission'))) {
        throw err;
      }
    }
  }

  throw lastError || new Error('All Gemini models failed to generate content.');
}

/**
 * Generates embeddings using Gemini embedding models with target dimensionality.
 *
 * @param {string[]} texts
 * @param {number} [dimensions=384]
 * @param {string} [apiKey]
 * @returns {Promise<number[][]>} Array of float arrays
 */
export async function callGeminiEmbeddings(texts, dimensions = 384, apiKey) {
  const key = apiKey || getEnv('GEMINI_API_KEY');
  if (!key || !texts || texts.length === 0) return [];

  for (const model of GEMINI_EMBEDDING_MODELS) {
    try {
      const promises = texts.map(async (text) => {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent?key=${key}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content: { parts: [{ text }] },
            outputDimensionality: dimensions,
          }),
        });

        if (!res.ok) {
          let errText = `${res.status}`;
          try {
            const ej = await res.json();
            if (ej.error?.message) errText = ej.error.message;
          } catch (_e) {
            // ignore
          }
          throw new Error(`Embedding error (${model}): ${errText}`);
        }

        const data = await res.json();
        return data.embedding?.values || [];
      });

      const vectors = await Promise.all(promises);
      if (vectors.length === texts.length && vectors[0].length === dimensions) {
        return vectors;
      }
    } catch (err) {
      console.warn(`Gemini embedding model ${model} failed:`, err.message);
    }
  }

  return [];
}
