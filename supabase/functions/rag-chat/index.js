// Supabase Edge Function: rag-chat
// Genuine RAG: Vector search retrieval, insufficient evidence guardrails, grounded answers with citations, and contextual follow-ups.

import { getSupabaseClient, getScopedSupabaseClient, getEnv } from '../_shared/supabase-client.js';
import { handleOptions, jsonResponse } from '../_shared/cors.js';
import { chunkText } from '../_shared/chunker.js';
import { generateEmbedding, generateEmbeddings, cosineSimilarity } from '../_shared/embeddings.js';
import { callGeminiGenerate } from '../_shared/gemini.js';

export const handleRequest = async (req) => {
  const optionsResponse = handleOptions(req);
  if (optionsResponse) return optionsResponse;

  try {
    const {
      question,
      sessionId,
      userId,
      history = [],
      similarityThreshold = 0.22,
      topK = 5,
      documentText = '',
    } = await req.json();

    if (!question || typeof question !== 'string') {
      return jsonResponse({ error: 'Question is required' }, 400);
    }

    console.log(`RAG Chat Query: "${question}" (Session: ${sessionId || 'none'})`);

    // 1. Generate query embedding (384-dimensional)
    const queryEmbedding = await generateEmbedding(question);

    // 2. Retrieve Top-K document chunks via Supabase
    const { supabase, userId: authUserId } = await getScopedSupabaseClient(req);
    const effectiveUserId = authUserId || userId || null;

    const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const dbSessionId = sessionId && UUID_REGEX.test(sessionId) ? sessionId : null;
    const dbUserId = effectiveUserId && UUID_REGEX.test(effectiveUserId) ? effectiveUserId : null;

    let matchingChunks = [];

    // Query Supabase only if database client is ready and session/user is a valid UUID
    if (supabase && (dbSessionId || dbUserId)) {
      // Try calling match_document_chunks RPC
      const { data: rpcChunks, error: rpcError } = await supabase.rpc('match_document_chunks', {
        query_embedding: queryEmbedding,
        match_threshold: similarityThreshold,
        match_count: topK,
        filter_session_id: dbSessionId,
        filter_user_id: dbUserId,
      });

      if (!rpcError && Array.isArray(rpcChunks) && rpcChunks.length > 0) {
        matchingChunks = rpcChunks;
      } else {
        if (rpcError) {
          console.warn('match_document_chunks RPC warning:', rpcError.message);
        }
        // Fallback: Query document chunks directly from table and compute cosine similarity in JS
        let chunkQuery = supabase
          .from('document_chunks')
          .select('id, resource_id, chunk_index, chunk_text, embedding, metadata, study_resources(title, source_type)')
          .limit(50);

        if (dbSessionId) {
          chunkQuery = chunkQuery.eq('session_id', dbSessionId);
        }
        if (dbUserId) {
          chunkQuery = chunkQuery.eq('user_id', dbUserId);
        }

        const { data: rawChunks, error: rawError } = await chunkQuery;

        if (rawError) {
          console.warn('Fallback chunk query warning:', rawError.message);
        } else if (Array.isArray(rawChunks) && rawChunks.length > 0) {
          matchingChunks = rawChunks
            .map(c => {
              const sim = c.embedding ? cosineSimilarity(queryEmbedding, c.embedding) : 0;
              return {
                id: c.id,
                resource_id: c.resource_id,
                chunk_index: c.chunk_index,
                chunk_text: c.chunk_text,
                similarity: sim,
                resource_title: c.study_resources?.title || c.metadata?.resourceTitle || 'Resource',
                source_type: c.study_resources?.source_type || 'file',
              };
            })
            .filter(c => c.similarity >= similarityThreshold)
            .sort((a, b) => b.similarity - a.similarity)
            .slice(0, topK);
        }
      }
    }

    // In-memory fallback if Supabase returns 0 chunks and documentText is provided (e.g. guest mode or Supabase offline)
    if (matchingChunks.length === 0 && documentText && documentText.trim().length > 0) {
      const localChunks = chunkText(documentText, { chunkSize: 500, chunkOverlap: 100 });
      if (localChunks.length > 0) {
        const chunkTexts = localChunks.map(c => c.text);
        const chunkEmbeddings = await generateEmbeddings(chunkTexts);
        matchingChunks = localChunks
          .map((c, i) => ({
            id: `local-chunk-${i}`,
            resource_id: 'local-session-resource',
            chunk_index: c.index,
            chunk_text: c.text,
            similarity: cosineSimilarity(queryEmbedding, chunkEmbeddings[i]),
            resource_title: 'Session Material',
            source_type: 'text',
          }))
          .filter(c => c.similarity >= similarityThreshold)
          .sort((a, b) => b.similarity - a.similarity)
          .slice(0, topK);
      }
    }

    // 3. Evidence Evaluation & Guardrail
    // If no chunks match or the highest similarity is below threshold, report insufficient evidence clearly.
    if (matchingChunks.length === 0) {
      return jsonResponse({
        answer: "I couldn't find sufficient evidence in your uploaded study documents to answer this question accurately. Please verify that your document covers this topic or try rephrasing your question.",
        isGrounded: false,
        insufficientEvidence: true,
        citations: [],
        followUpSuggestions: [
          "What topics are covered in the uploaded resources?",
          "Can you summarize the main themes of the document?",
          "How can I upload additional materials on this topic?",
        ],
        retrievedCount: 0,
      });
    }

    // 4. Construct Grounded Prompt with Citations
    const citations = matchingChunks.map((chunk, idx) => ({
      citationId: `[Doc ${idx + 1}]`,
      resourceTitle: chunk.resource_title,
      chunkIndex: chunk.chunk_index,
      similarity: Number(chunk.similarity.toFixed(3)),
      snippet: chunk.chunk_text.slice(0, 150) + (chunk.chunk_text.length > 150 ? '...' : ''),
    }));

    const contextSnippet = matchingChunks
      .map((c, i) => `[Source ${i + 1}: "${c.resource_title}" (Chunk #${c.chunk_index})]\n${c.chunk_text}`)
      .join('\n\n---\n\n');

    // 5. Query AI Model (Gemini)
    const answer = await generateGroundedAnswer(question, contextSnippet, history);

    // 6. Generate contextual follow-up questions
    const followUps = generateContextualFollowUps(question, answer);

    return jsonResponse({
      answer,
      isGrounded: true,
      insufficientEvidence: false,
      citations,
      followUpSuggestions: followUps,
      retrievedCount: matchingChunks.length,
      topSimilarity: matchingChunks[0]?.similarity || 0,
    });
  } catch (error) {
    console.error('Error in rag-chat:', error);
    return jsonResponse({
      error: error instanceof Error ? error.message : 'Unknown RAG error',
    }, 500);
  }
};

/**
 * Calls Gemini to generate a grounded answer strictly from provided context
 */
async function generateGroundedAnswer(question, contextSnippet, history) {
  const apiKey = getEnv('GEMINI_API_KEY') || getEnv('LOVABLE_API_KEY');
  const systemInstruction = 'You are a precise study tutor. Answer the student\'s question strictly using the provided context snippets. Include exact facts and explain key concepts clearly. If the context does not contain sufficient information, state that clearly.';

  if (!apiKey) {
    // Graceful fallback for mock/local mode
    return `Based on your provided study material:\n\n${contextSnippet.slice(0, 300)}...\n\n(Note: Configure GEMINI_API_KEY for dynamic AI generation.)`;
  }

  if (getEnv('GEMINI_API_KEY')) {
    return await callGeminiGenerate({
      contents: [
        {
          role: 'user',
          parts: [{ text: `${systemInstruction}\n\nContext:\n${contextSnippet}\n\nQuestion: ${question}` }],
        },
      ],
      apiKey: getEnv('GEMINI_API_KEY'),
    });
  }

  // Gateway fallback
  const endpoint = 'https://ai.gateway.lovable.dev/v1/chat/completions';
  const formattedMessages = [
    { role: 'system', content: systemInstruction },
    ...history.slice(-4).map(h => ({ role: h.role, content: h.content })),
    {
      role: 'user',
      content: `Study Context:\n${contextSnippet}\n\nStudent Question: ${question}\n\nProvide a comprehensive, grounded answer:`,
    },
  ];

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'google/gemini-2.5-flash',
      messages: formattedMessages,
    }),
  });

  if (!response.ok) {
    throw new Error(`AI gateway error: ${response.status}`);
  }
  const data = await response.json();
  return data.choices?.[0]?.message?.content || 'No response generated.';
}

/**
 * Generates 3 contextual follow-up questions
 */
function generateContextualFollowUps(question, _answer) {
  const lower = question.toLowerCase();
  if (lower.includes('what is') || lower.includes('define') || lower.includes('meaning')) {
    return [
      "Can you give a real-world example of this?",
      "How does this relate to other concepts in the document?",
      "Could you create a quiz question on this topic?",
    ];
  }
  if (lower.includes('how') || lower.includes('explain') || lower.includes('why')) {
    return [
      "What are the main advantages and disadvantages?",
      "Can you summarize this in three simple bullet points?",
      "What are common pitfalls or misconceptions about this?",
    ];
  }
  return [
    "Can you explain this in simpler terms (ELI5)?",
    "What key flashcard would test this concept?",
    "Generate a multiple-choice question on this topic.",
  ];
}
