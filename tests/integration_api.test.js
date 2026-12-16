// tests/integration_api.test.js
// Integration test suite for EduLang 2.0 HTTP handlers, authentication scoping,
// document persistence contracts, RAG retrieval, and AI validation.

import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';

// Load environment variables for local testing
function initTestEnv() {
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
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
  }
}
initTestEnv();

import { handleRequest as processResourceHandler } from '../supabase/functions/process-resource/index.js';
import { handleRequest as ragChatHandler } from '../supabase/functions/rag-chat/index.js';
import { handleRequest as studyToolsHandler } from '../supabase/functions/study-tools/index.js';
import { handleRequest as translateHandler } from '../supabase/functions/translate/index.js';
import { getScopedSupabaseClient } from '../supabase/functions/_shared/supabase-client.js';

describe('1. Authentication Scoping & Client Security', () => {
  it('should initialize unauthenticated client when no bearer token is present', async () => {
    const dummyReq = new Request('http://localhost:8000/process-resource', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    const clientInfo = await getScopedSupabaseClient(dummyReq);
    assert.equal(clientInfo.userId, null);
    assert.equal(clientInfo.user, null);
    assert.equal(clientInfo.isServiceRole, false);
    assert.ok(clientInfo.supabase, 'Supabase client instance created for anon requests');
  });

  it('should extract bearer token and pass Authorization header for scoped queries', async () => {
    const fakeToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.dummyPayload.dummySignature';
    const reqWithAuth = new Request('http://localhost:8000/process-resource', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${fakeToken}`,
      },
      body: JSON.stringify({}),
    });

    const clientInfo = await getScopedSupabaseClient(reqWithAuth);
    assert.ok(clientInfo.supabase);
    // Invalid signature will not resolve a valid user, so userId should remain null safely
    assert.equal(clientInfo.userId, null);
    assert.equal(clientInfo.isServiceRole, false);
  });
});

describe('2. Document Ingestion & Persistence Contract', () => {
  it('should reject requests with missing sessionId or title with HTTP 400', async () => {
    const req = new Request('http://localhost:8000/process-resource', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceType: 'text', rawText: 'Some notes' }),
    });

    const res = await processResourceHandler(req);
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error, 'Missing sessionId or title');
  });

  it('should reject empty text resources with HTTP 400', async () => {
    const req = new Request('http://localhost:8000/process-resource', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: 'test-session',
        title: 'Empty Document',
        sourceType: 'text',
        rawText: '   ',
      }),
    });

    const res = await processResourceHandler(req);
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.ok(body.error.includes('No readable text'));
  });

  it('should ingest and vectorize study notes, returning rawText and chunks', async () => {
    const sampleText = 'Photosynthesis is the process used by plants and other organisms to convert light energy into chemical energy. Cellular respiration is a set of metabolic reactions that take place in the cells of organisms to convert biochemical energy from nutrients into ATP.';
    const req = new Request('http://localhost:8000/process-resource', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: 'local-test-session-123',
        title: 'Biology 101 Notes',
        sourceType: 'text',
        rawText: sampleText,
      }),
    });

    const res = await processResourceHandler(req);
    assert.equal(res.status, 200);
    const body = await res.json();

    assert.equal(body.success, true);
    assert.equal(body.rawText, sampleText, 'Response must return rawText');
    assert.equal(body.resource.raw_text, sampleText, 'Resource record must retain raw_text');
    assert.ok(body.chunkCount > 0, 'Must produce chunks');
    assert.equal(body.storage, 'local', 'Guest/local sessions must declare local storage');
    assert.ok(Array.isArray(body.sampleChunks) && body.sampleChunks.length > 0);
  });
});

describe('3. RAG Chat & Evidence Guardrails', () => {
  it('should require a question with HTTP 400', async () => {
    const req = new Request('http://localhost:8000/rag-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    const res = await ragChatHandler(req);
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error, 'Question is required');
  });

  it('should trigger insufficient evidence guardrail when no document text matches', async () => {
    const req = new Request('http://localhost:8000/rag-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: 'What is the speed of light in vacuum?',
        sessionId: 'nonexistent-session',
        documentText: '',
      }),
    });

    const res = await ragChatHandler(req);
    assert.equal(res.status, 200);
    const body = await res.json();

    assert.equal(body.insufficientEvidence, true, 'Guardrail must fire for ungrounded queries');
    assert.equal(body.isGrounded, false);
    assert.equal(body.citations.length, 0);
    assert.ok(body.answer.includes("couldn't find sufficient evidence"));
  });

  it('should retrieve matching chunks and return citations when document text is provided', async () => {
    const biologyContext = 'Mitochondria are membrane-bound cell organelles that generate most of the chemical energy needed to power the biochemical reactions of the cell. Chemical energy produced by the mitochondria is stored in a small molecule called adenosine triphosphate (ATP).';
    const req = new Request('http://localhost:8000/rag-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: 'What do mitochondria produce?',
        sessionId: 'local-test-session',
        documentText: biologyContext,
      }),
    });

    const res = await ragChatHandler(req);
    assert.equal(res.status, 200);
    const body = await res.json();

    assert.equal(body.insufficientEvidence, false);
    assert.equal(body.isGrounded, true);
    assert.ok(body.citations.length > 0, 'Must include grounded citations');
    assert.ok(body.citations[0].citationId);
    assert.ok(body.answer.length > 0);
    assert.ok(Array.isArray(body.followUpSuggestions));
  });
});

describe('4. Study Tools Real Execution & Error Handling', () => {
  it('should require toolType with HTTP 400', async () => {
    const req = new Request('http://localhost:8000/study-tools', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ documentText: 'Some material' }),
    });

    const res = await studyToolsHandler(req);
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error, 'toolType is required');
  });

  it('should return HTTP 400 when document text is missing', async () => {
    const req = new Request('http://localhost:8000/study-tools', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ toolType: 'summarize', documentText: '   ' }),
    });

    const res = await studyToolsHandler(req);
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.ok(body.error.includes('No study document or session context available'));
  });

  it('should successfully generate structured summary from study text', async () => {
    const doc = 'Newtonian mechanics describes the motion of macroscopic objects. Newton First Law states an object at rest stays at rest unless acted upon by a net force. Newton Second Law states F equals ma. Newton Third Law states for every action there is an equal and opposite reaction.';
    const req = new Request('http://localhost:8000/study-tools', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolType: 'summarize',
        documentText: doc,
      }),
    });

    const res = await studyToolsHandler(req);
    assert.equal(res.status, 200);
    const body = await res.json();

    assert.equal(body.success, true);
    assert.equal(body.toolType, 'summarize');
    assert.ok(body.data.executiveSummary, 'Must contain executiveSummary');
    assert.ok(Array.isArray(body.data.keyTakeaways), 'Must contain keyTakeaways array');
  });
});

describe('5. Database Migration & Security Specification Verification', () => {
  it('should verify migration SQL file contains required grants and security definer', () => {
    const migrationPath = path.resolve(process.cwd(), 'supabase/migrations/20261028000000_fix_permissions_and_rls.sql');
    assert.ok(fs.existsSync(migrationPath), 'Migration 20261028000000_fix_permissions_and_rls.sql must exist');

    const sql = fs.readFileSync(migrationPath, 'utf8');

    // 1. Schema grant
    assert.ok(sql.includes('GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;'));

    // 2. Authenticated permissions on tables
    assert.ok(sql.includes('GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;'));
    assert.ok(sql.includes('GRANT SELECT, INSERT, UPDATE, DELETE ON public.study_sessions TO authenticated;'));
    assert.ok(sql.includes('GRANT SELECT, INSERT, UPDATE, DELETE ON public.study_resources TO authenticated;'));
    assert.ok(sql.includes('GRANT SELECT, INSERT, UPDATE, DELETE ON public.document_chunks TO authenticated;'));

    // 3. Security Definer with search path on vector match RPC
    assert.ok(sql.includes('SECURITY DEFINER'));
    assert.ok(sql.includes('SET search_path = public, pg_temp'));

    // 4. Document ownership restriction
    assert.ok(sql.includes('auth.uid() = c.user_id') || sql.includes('c.user_id = auth.uid()'));

    // 5. No broad anonymous access to private study resources
    assert.ok(!sql.includes('GRANT ALL ON public.study_resources TO anon;'));
    assert.ok(!sql.includes('GRANT SELECT ON public.document_chunks TO anon;'));
  });
});
