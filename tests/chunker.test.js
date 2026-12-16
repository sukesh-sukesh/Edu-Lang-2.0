import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { chunkText } from '../supabase/functions/_shared/chunker.js';

describe('Document Chunker Engine', () => {
  it('should return empty array for empty or null text', () => {
    assert.deepEqual(chunkText(''), []);
    assert.deepEqual(chunkText(null), []);
  });

  it('should return single chunk if text is smaller than chunkSize', () => {
    const text = 'Photosynthesis is the process used by plants to convert light energy into chemical energy.';
    const chunks = chunkText(text, { chunkSize: 500 });
    assert.equal(chunks.length, 1);
    assert.equal(chunks[0].text, text);
    assert.equal(chunks[0].index, 0);
  });

  it('should split larger text into multiple overlapping chunks', () => {
    const paragraph = 'Cellular respiration is a set of metabolic reactions and processes that take place in the cells of organisms to convert biochemical energy from nutrients into adenosine triphosphate (ATP), and then release waste products. The reactions involved in respiration are catabolic reactions, which break large molecules into smaller ones, releasing energy because weak high-energy bonds, in particular in molecular oxygen, are replaced by stronger bonds in the products. Respiration is one of the key ways a cell gains useful energy to fuel cellular activity.';
    const fullText = Array(5).fill(paragraph).join('\n\n');

    const chunks = chunkText(fullText, { chunkSize: 300, chunkOverlap: 60 });
    assert.ok(chunks.length > 2, 'Should produce multiple chunks');
    
    // Check indices are contiguous
    chunks.forEach((chunk, i) => {
      assert.equal(chunk.index, i);
      assert.ok(chunk.text.length > 0);
      assert.ok(chunk.tokenCount > 0);
    });
  });
});
