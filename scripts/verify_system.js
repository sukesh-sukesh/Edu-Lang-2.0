// scripts/verify_system.js
// Complete End-to-End System Verification for EduLang 2.0 (Phase 2)
import fs from 'fs';

// Safely load .env
if (typeof process.loadEnvFile === 'function') {
  try { process.loadEnvFile(); } catch (_e) { /* ignore if missing */ }
}

const BACKEND_URL = 'http://localhost:8000';
const FRONTEND_URL = 'http://localhost:8080';
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

console.log('====================================================');
console.log('       EduLang 2.0 - Phase 2 Verification Suite     ');
console.log('====================================================\n');

const results = [];

function record(name, pass, details) {
  results.push({ name, pass, details });
  const icon = pass ? '✅ PASS' : '❌ FAIL';
  console.log(`${icon} | ${name}`);
  if (details) console.log(`   └─ ${details}`);
}

async function run() {
  // 1. Frontend Dev Server Check
  try {
    const res = await fetch(FRONTEND_URL);
    record('Frontend Dev Server (Port 8080)', res.ok, `Status ${res.status} ${res.statusText}`);
  } catch (err) {
    record('Frontend Dev Server (Port 8080)', false, err.message);
  }

  // 2. Backend Health & CORS
  try {
    const res = await fetch(`${BACKEND_URL}/health`);
    const data = await res.json();
    const cors = res.headers.get('access-control-allow-origin');
    const ok = res.ok && data.status === 'ok' && cors === '*';
    record('Backend Health & CORS (Port 8000)', ok, `Status: ${data.status}, CORS: ${cors}, AI: ${data.aiConfigured}, Supabase: ${data.supabaseConfigured}`);
  } catch (err) {
    record('Backend Health & CORS (Port 8000)', false, err.message);
  }

  // 3. Supabase Auth GoTrue Health Endpoint
  try {
    const healthUrl = `${SUPABASE_URL.replace(/\/$/, '')}/auth/v1/health`;
    const res = await fetch(healthUrl, { headers: { 'apikey': SUPABASE_KEY } });
    const data = await res.json();
    record('Supabase Auth API Reachability', res.ok, `GoTrue Version: ${data.version}, Endpoint: ${healthUrl}`);
  } catch (err) {
    record('Supabase Auth API Reachability', false, err.message);
  }

  // 4. Gemini 3.8 Flash Translation
  try {
    const res = await fetch(`${BACKEND_URL}/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: 'The solar system consists of the Sun and planetary bodies.',
        sourceLanguage: 'English',
        targetLanguage: 'Spanish',
      }),
    });
    const data = await res.json();
    const ok = res.ok && Boolean(data.translatedText);
    record('Gemini 3.8 Flash Translation', ok, `Output: "${data.translatedText || data.error}"`);
  } catch (err) {
    record('Gemini 3.8 Flash Translation', false, err.message);
  }

  // 5. RAG Chat Grounded Query with Real Citations
  try {
    const res = await fetch(`${BACKEND_URL}/rag-chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: 'What is photosynthesis and what does it produce?',
        documentText: 'Photosynthesis is the chemical process by which green plants absorb solar energy using chlorophyll. It converts water and atmospheric carbon dioxide into glucose sugar and oxygen gas.',
        similarityThreshold: 0.2,
      }),
    });
    const data = await res.json();
    const ok = res.ok && data.isGrounded && data.citations?.length > 0;
    record('RAG Chat Grounded Retrieval & Citations', ok, `Grounded: ${data.isGrounded}, Citations: ${data.citations?.length}, Top Sim: ${data.topSimilarity?.toFixed(3)}`);
  } catch (err) {
    record('RAG Chat Grounded Retrieval & Citations', false, err.message);
  }

  // 6. RAG Insufficient Evidence Guardrail
  try {
    const res = await fetch(`${BACKEND_URL}/rag-chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: 'What is the stock price of Apple today?',
        documentText: 'Plants absorb sunlight using chlorophyll for photosynthesis.',
        similarityThreshold: 0.65,
      }),
    });
    const data = await res.json();
    const ok = res.ok && data.insufficientEvidence === true;
    record('RAG Insufficient Evidence Guardrail', ok, `Correctly rejected out-of-context query (insufficientEvidence=${data.insufficientEvidence})`);
  } catch (err) {
    record('RAG Insufficient Evidence Guardrail', false, err.message);
  }

  // 7. Study Tool: Summarize
  try {
    const res = await fetch(`${BACKEND_URL}/study-tools`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolType: 'summarize',
        documentText: 'Mitochondria are membrane-bound cell organelles that generate most of the chemical energy needed to power the cell biochemical reactions. Chemical energy produced by the mitochondria is stored in a small molecule called adenosine triphosphate (ATP).',
      }),
    });
    const data = await res.json();
    const ok = res.ok && data.success && Boolean(data.data?.executiveSummary);
    record('Study Mode: Summarize', ok, `Executive Summary length: ${data.data?.executiveSummary?.length || 0} chars, Takeaways: ${data.data?.keyTakeaways?.length || 0}`);
  } catch (err) {
    record('Study Mode: Summarize', false, err.message);
  }

  // 8. Study Tool: Explain
  try {
    const res = await fetch(`${BACKEND_URL}/study-tools`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolType: 'explain',
        conceptOrTopic: 'ATP',
        documentText: 'Chemical energy produced by the mitochondria is stored in a small molecule called adenosine triphosphate (ATP).',
      }),
    });
    const data = await res.json();
    const ok = res.ok && data.success && Boolean(data.data?.simpleExplanation);
    record('Study Mode: Explain', ok, `Analogy: "${data.data?.realWorldAnalogy || ''}"`);
  } catch (err) {
    record('Study Mode: Explain', false, err.message);
  }

  // 9. Study Tool: Quiz
  try {
    const res = await fetch(`${BACKEND_URL}/study-tools`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolType: 'quiz',
        documentText: 'Mitochondria produce ATP. Chloroplasts carry out photosynthesis in plant cells.',
      }),
    });
    const data = await res.json();
    const ok = res.ok && data.success && Array.isArray(data.data?.questions) && data.data.questions.length > 0;
    record('Study Mode: Quiz', ok, `Generated ${data.data?.questions?.length || 0} multiple choice questions`);
  } catch (err) {
    record('Study Mode: Quiz', false, err.message);
  }

  // 10. Study Tool: Flashcards
  try {
    const res = await fetch(`${BACKEND_URL}/study-tools`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolType: 'flashcards',
        documentText: 'Mitochondria generate ATP. Chloroplasts contain chlorophyll for photosynthesis.',
      }),
    });
    const data = await res.json();
    const cards = data.data?.cards || data.data?.flashcards;
    const ok = res.ok && data.success && Array.isArray(cards) && cards.length > 0;
    record('Study Mode: Flashcards', ok, `Generated ${cards?.length || 0} flashcards`);
  } catch (err) {
    record('Study Mode: Flashcards', false, err.message);
  }

  // 11. Study Tool: Key Concepts
  try {
    const res = await fetch(`${BACKEND_URL}/study-tools`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolType: 'key_concepts',
        documentText: 'Mitochondria produce ATP through cellular respiration. Chloroplasts convert sunlight into chemical energy.',
      }),
    });
    const data = await res.json();
    const ok = res.ok && data.success && Array.isArray(data.data?.concepts) && data.data.concepts.length > 0;
    record('Study Mode: Key Concepts', ok, `Identified ${data.data?.concepts?.length || 0} key concepts`);
  } catch (err) {
    record('Study Mode: Key Concepts', false, err.message);
  }

  console.log('\n====================================================');
  const allPass = results.every(r => r.pass);
  console.log(`Summary: ${results.filter(r => r.pass).length}/${results.length} checks PASSED`);
  console.log(`Overall Status: ${allPass ? '🟢 ALL SYSTEMS OPERATIONAL' : '🟡 ISSUES DETECTED'}`);
  console.log('====================================================\n');
}

run().catch(console.error);
