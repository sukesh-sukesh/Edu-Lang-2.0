// backend-server.js - EduLang 2.0 Deno Oak Server in 100% JavaScript

// 1. Load environment variables from .env if present
try {
  if (typeof Deno !== 'undefined' && Deno.readTextFileSync) {
    const content = Deno.readTextFileSync('.env');
    content.split(/\r?\n/).forEach(line => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const key = trimmed.slice(0, idx).trim();
        let val = trimmed.slice(idx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (!Deno.env.get(key)) {
          Deno.env.set(key, val);
        }
      }
    });

    const su = Deno.env.get('SUPABASE_URL') || Deno.env.get('VITE_SUPABASE_URL');
    if (su) {
      let norm = su.trim();
      if (norm.startsWith('//')) norm = `https:${norm}`;
      else if (!norm.startsWith('http://') && !norm.startsWith('https://')) norm = `https://${norm}`;
      Deno.env.set('SUPABASE_URL', norm);
      Deno.env.set('VITE_SUPABASE_URL', norm);
    }
  }
} catch (_e) {
  // Ignore if .env is not present or permissions restricted
}

import { Application, Router } from 'https://deno.land/x/oak@v12.6.1/mod.ts';
import { oakCors } from 'https://deno.land/x/cors@v1.2.2/mod.ts';

// V1 Handlers
import { handleRequest as ocrHandler } from './supabase/functions/ocr/index.js';
import { handleRequest as ragQaHandler } from './supabase/functions/rag-qa/index.js';
import { handleRequest as translateHandler } from './supabase/functions/translate/index.js';

// V2 Smart Study & Genuine RAG Handlers
import { handleRequest as processResourceHandler } from './supabase/functions/process-resource/index.js';
import { handleRequest as ragChatHandler } from './supabase/functions/rag-chat/index.js';
import { handleRequest as studyToolsHandler } from './supabase/functions/study-tools/index.js';

const app = new Application();
const router = new Router();

console.log("Setting up EduLang 2.0 API routes...");

// Helper to adapt Fetch Request/Response to Oak context
async function routeToHandler(ctx, handler) {
  try {
    const response = await handler(ctx.request.originalRequest);
    ctx.response.status = response.status;
    ctx.response.body = response.body;
    response.headers.forEach((val, key) => ctx.response.headers.set(key, val));
  } catch (err) {
    console.error("API error in handler:", err);
    ctx.response.status = 500;
    ctx.response.body = JSON.stringify({ error: err.message || 'Internal server error' });
    ctx.response.headers.set('Content-Type', 'application/json');
  }
}

// Routes
router
  // Health check
  .get("/health", (ctx) => {
    ctx.response.body = { status: "ok", version: "2.0.0", platform: "EduLang 2.0" };
  })
  // V1 Core Services
  .post("/ocr", (ctx) => routeToHandler(ctx, ocrHandler))
  .post("/translate", (ctx) => routeToHandler(ctx, translateHandler))
  .post("/rag-qa", (ctx) => routeToHandler(ctx, ragQaHandler))
  // V2 Smart Study & Genuine RAG
  .post("/process-resource", (ctx) => routeToHandler(ctx, processResourceHandler))
  .post("/rag-chat", (ctx) => routeToHandler(ctx, ragChatHandler))
  .post("/study-tools", (ctx) => routeToHandler(ctx, studyToolsHandler));

// Enable CORS
app.use(oakCors({ origin: "*" }));
app.use(router.routes());
app.use(router.allowedMethods());

const port = Number(Deno.env.get("PORT") || 8000);
console.log(`🚀 EduLang 2.0 Deno Oak Server listening on http://localhost:${port}`);
await app.listen({ port });
