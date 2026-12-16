// Document Chunking Engine

/**
 * Splits document text into overlapping chunks using recursive text splitting.
 * Respects paragraph boundaries, sentence endings, and words.
 * 
 * @param {string} text - The raw text of the document
 * @param {Object} [options]
 * @param {number} [options.chunkSize=500] - Target character count per chunk
 * @param {number} [options.chunkOverlap=100] - Overlap character count between consecutive chunks
 * @returns {Array<{ index: number, text: string, charCount: number, tokenCount: number }>}
 */
export function chunkText(text, options = {}) {
  const chunkSize = options.chunkSize || 500;
  const chunkOverlap = options.chunkOverlap || 100;

  if (!text || typeof text !== 'string') {
    return [];
  }

  const cleaned = text.trim().replace(/\r\n/g, '\n');
  if (cleaned.length <= chunkSize) {
    return [
      {
        index: 0,
        text: cleaned,
        charCount: cleaned.length,
        tokenCount: Math.ceil(cleaned.length / 4),
      },
    ];
  }

  const separators = ['\n\n', '\n', '. ', '! ', '? ', '; ', ' ', ''];
  const rawChunks = recursiveSplit(cleaned, chunkSize, separators);

  // Apply overlap and merge small fragments
  const chunks = [];
  let currentChunk = '';
  let chunkIndex = 0;

  for (let i = 0; i < rawChunks.length; i++) {
    const piece = rawChunks[i].trim();
    if (!piece) continue;

    if (!currentChunk) {
      currentChunk = piece;
    } else if (currentChunk.length + piece.length + 1 <= chunkSize) {
      currentChunk += ' ' + piece;
    } else {
      chunks.push({
        index: chunkIndex++,
        text: currentChunk,
        charCount: currentChunk.length,
        tokenCount: Math.ceil(currentChunk.length / 4),
      });

      // Extract overlap from the end of the previous chunk
      if (chunkOverlap > 0 && currentChunk.length > chunkOverlap) {
        const overlapSlice = currentChunk.slice(-chunkOverlap);
        const lastSpace = overlapSlice.indexOf(' ');
        const cleanOverlap = lastSpace !== -1 ? overlapSlice.slice(lastSpace + 1) : overlapSlice;
        currentChunk = cleanOverlap + ' ' + piece;
      } else {
        currentChunk = piece;
      }
    }
  }

  if (currentChunk.trim()) {
    chunks.push({
      index: chunkIndex++,
      text: currentChunk.trim(),
      charCount: currentChunk.trim().length,
      tokenCount: Math.ceil(currentChunk.trim().length / 4),
    });
  }

  return chunks;
}

/**
 * Helper to recursively break down text using prioritized separators
 */
function recursiveSplit(text, maxSize, separators) {
  if (text.length <= maxSize || separators.length === 0) {
    return [text];
  }

  const [separator, ...remainingSeparators] = separators;
  const splits = separator ? text.split(separator) : [text];
  const results = [];

  for (let i = 0; i < splits.length; i++) {
    const part = splits[i];
    if (part.length <= maxSize) {
      if (part) results.push(part);
    } else {
      const subSplits = recursiveSplit(part, maxSize, remainingSeparators);
      results.push(...subSplits);
    }
  }

  return results;
}
