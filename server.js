// server.js - Node.js ES Module Runner for EduLang 2.0 Backend
import http from 'http';
import fs from 'fs';
import path from 'path';

// 1. Load environment variables from .env if present
function loadEnv() {
  if (typeof process.loadEnvFile === 'function') {
    try {
      process.loadEnvFile();
      return;
    } catch (_e) {
      // Fallback to manual parsing if process.loadEnvFile cannot find or parse .env
    }
  }

  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    try {
      const content = fs.readFileSync(envPath, 'utf8');
      content.split(/\r?\n/).forEach(line => {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
          const idx = trimmed.indexOf('=');
          const key = trimmed.slice(0, idx).trim();
          let val = trimmed.slice(idx + 1).trim();
          if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
          }
          if (process.env[key] === undefined) {
            process.env[key] = val;
          }
        }
      });
    } catch (e) {
      console.warn('Warning: Could not read .env file:', e.message);
    }
  }

  // Normalize Supabase URL and mirror to SUPABASE_URL for backend edge functions
  const su = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  if (su) {
    let norm = su.trim();
    if (norm.startsWith('//')) norm = `https:${norm}`;
    else if (!norm.startsWith('http://') && !norm.startsWith('https://')) norm = `https://${norm}`;
    process.env.SUPABASE_URL = norm;
    process.env.VITE_SUPABASE_URL = norm;
  }
}
loadEnv();

import { handleRequest as ocrHandler } from './supabase/functions/ocr/index.js';
import { handleRequest as ragQaHandler } from './supabase/functions/rag-qa/index.js';
import { handleRequest as translateHandler } from './supabase/functions/translate/index.js';
import { handleRequest as processResourceHandler } from './supabase/functions/process-resource/index.js';
import { handleRequest as ragChatHandler } from './supabase/functions/rag-chat/index.js';
import { handleRequest as studyToolsHandler } from './supabase/functions/study-tools/index.js';

const PORT = Number(process.env.PORT) || 8000;

const routes = {
  '/ocr': ocrHandler,
  '/translate': translateHandler,
  '/rag-qa': ragQaHandler,
  '/process-resource': processResourceHandler,
  '/rag-chat': ragChatHandler,
  '/study-tools': studyToolsHandler,
};

const server = http.createServer(async (req, res) => {
  // CORS Headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'authorization, x-client-info, apikey, content-type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  if (pathname === '/health') {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({
      status: 'ok',
      version: '2.0.0',
      runner: 'node',
      port: PORT,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY || process.env.LOVABLE_API_KEY),
      supabaseConfigured: Boolean(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL),
    }));
    return;
  }

  const handler = routes[pathname];
  if (!handler) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: `Not found: ${pathname}` }));
    return;
  }

  try {
    // Read body buffer
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(chunk);
    }
    const bodyBuffer = Buffer.concat(chunks);

    // Create standard Fetch Request
    const fullUrl = `http://${req.headers.host}${req.url}`;
    const standardRequest = new Request(fullUrl, {
      method: req.method,
      headers: req.headers,
      body: req.method !== 'GET' && req.method !== 'HEAD' && bodyBuffer.length > 0 ? bodyBuffer : undefined,
    });

    const response = await handler(standardRequest);

    res.statusCode = response.status;
    response.headers.forEach((val, key) => {
      res.setHeader(key, val);
    });

    const responseBody = await response.arrayBuffer();
    res.end(Buffer.from(responseBody));
  } catch (err) {
    console.error(`Error handling ${pathname}:`, err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: err.message || 'Internal server error' }));
  }
});

server.listen(PORT, () => {
  console.log(`🚀 EduLang 2.0 Node.js backend server listening on http://localhost:${PORT}`);
});
