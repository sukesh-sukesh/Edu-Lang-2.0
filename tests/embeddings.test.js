import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateEmbedding, cosineSimilarity } from '../supabase/functions/_shared/embeddings.js';

describe('Embedding & Vector Similarity Engine', () => {
  it('should generate a 384-dimensional dense vector', async () => {
    const text = 'Mitosis is the process of cell division.';
    const vec = await generateEmbedding(text);
    assert.ok(Array.isArray(vec));
    assert.equal(vec.length, 384);
  });

  it('should ensure vector has unit length (L2 normalized)', async () => {
    const vec = await generateEmbedding('Newton laws of motion');
    const norm = Math.sqrt(vec.reduce((sum, val) => sum + val * val, 0));
    assert.ok(Math.abs(norm - 1.0) < 0.001, `Expected norm to be ~1.0, got ${norm}`);
  });

  it('should produce high cosine similarity for semantically close queries', async () => {
    const text1 = 'Cell division mitosis chromosome replication';
    const text2 = 'Cell division mitosis chromosomes';
    const text3 = 'Quantum electrodynamics black holes physics';

    const v1 = await generateEmbedding(text1);
    const v2 = await generateEmbedding(text2);
    const v3 = await generateEmbedding(text3);

    const simRelated = cosineSimilarity(v1, v2);
    const simUnrelated = cosineSimilarity(v1, v3);

    assert.ok(simRelated > simUnrelated, `Related similarity (${simRelated}) should exceed unrelated (${simUnrelated})`);
    assert.ok(simRelated > 0.5, `Related similarity should be strong (> 0.5), got ${simRelated}`);
  });
});
