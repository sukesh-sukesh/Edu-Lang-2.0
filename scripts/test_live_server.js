// scripts/test_live_server.js
import http from 'http';
import { handleRequest as ragChatHandler } from '../supabase/functions/rag-chat/index.js';
import { handleRequest as studyToolsHandler } from '../supabase/functions/study-tools/index.js';

const PORT = 8002;

const routes = {
  '/rag-chat': ragChatHandler,
  '/study-tools': studyToolsHandler,
};

const server = http.createServer(async (req, res) => {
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
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }

  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const bodyBuffer = Buffer.concat(chunks);

  const standardRequest = new Request(`http://${req.headers.host}${req.url}`, {
    method: req.method,
    headers: req.headers,
    body: req.method !== 'GET' && bodyBuffer.length > 0 ? bodyBuffer : undefined,
  });

  const response = await handler(standardRequest);
  res.statusCode = response.status;
  response.headers.forEach((val, key) => res.setHeader(key, val));
  const responseBody = await response.arrayBuffer();
  res.end(Buffer.from(responseBody));
});

server.listen(PORT, async () => {
  console.log(`Test server running on port ${PORT}`);
  try {
    // 1. Health check
    const healthRes = await fetch(`http://localhost:${PORT}/health`);
    const healthJson = await healthRes.json();
    console.log('1. Health Check Status:', healthRes.status, healthJson);

    // 2. Preflight OPTIONS check
    const optionsRes = await fetch(`http://localhost:${PORT}/study-tools`, {
      method: 'OPTIONS',
      headers: {
        'Origin': 'http://localhost:5173',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'authorization, content-type',
      },
    });
    console.log('2. CORS Preflight Status:', optionsRes.status, 'Allow-Origin:', optionsRes.headers.get('access-control-allow-origin'));

    // 3. Protected study-tools request without AI key configured in test env
    const studyRes = await fetch(`http://localhost:${PORT}/study-tools`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer test-mock-token-xyz',
      },
      body: JSON.stringify({
        toolType: 'summarize',
        documentText: 'EduLang 2.0 is an AI-powered language learning platform.',
      }),
    });
    const studyJson = await studyRes.json();
    console.log('3. Study Tools Request with Bearer Token Status:', studyRes.status);
    console.log('   Response structure:', studyJson);

    // 4. RAG Chat request with documentText (in-memory fallback test)
    const ragRes = await fetch(`http://localhost:${PORT}/rag-chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer test-mock-token-xyz',
      },
      body: JSON.stringify({
        question: 'What is EduLang?',
        documentText: 'EduLang 2.0 is an advanced language learning application featuring AI study tools and RAG document assistance.',
      }),
    });
    const ragJson = await ragRes.json();
    console.log('4. RAG Chat in-memory fallback Request Status:', ragRes.status);
    console.log('   Response structure:', ragJson);

  } catch (err) {
    console.error('Integration test failure:', err);
  } finally {
    server.close(() => {
      console.log('Test server shut down cleanly.');
    });
  }
});
