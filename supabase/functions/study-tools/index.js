// Supabase Edge Function: study-tools
// Specialized AI study tools: Summarize, Explain, Quiz, Flashcards, Key Concepts

import { getSupabaseClient, getScopedSupabaseClient, getEnv } from '../_shared/supabase-client.js';
import { handleOptions, jsonResponse } from '../_shared/cors.js';
import { callGeminiGenerate } from '../_shared/gemini.js';

export const handleRequest = async (req) => {
  const optionsResponse = handleOptions(req);
  if (optionsResponse) return optionsResponse;

  try {
    const {
      toolType, // 'summarize' | 'explain' | 'quiz' | 'flashcards' | 'key_concepts'
      sessionId,
      userId,
      documentText,
      conceptOrTopic,
    } = await req.json();

    if (!toolType) {
      return jsonResponse({ error: 'toolType is required' }, 400);
    }

    // 1. Resolve study content: from parameter or from session resources in Supabase
    let contextText = documentText || '';

    if (!contextText && sessionId) {
      const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const dbSessionId = sessionId && UUID_REGEX.test(sessionId) ? sessionId : null;

      if (dbSessionId) {
        const { supabase, userId: authUserId } = await getScopedSupabaseClient(req);
        const effectiveUserId = authUserId || userId || null;
        const dbUserId = effectiveUserId && UUID_REGEX.test(effectiveUserId) ? effectiveUserId : null;

        if (supabase) {
          let query = supabase
            .from('study_resources')
            .select('title, raw_text')
            .eq('session_id', dbSessionId)
            .limit(5);

          if (dbUserId) {
            query = query.eq('user_id', dbUserId);
          }

          const { data: resources, error: resError } = await query;
          if (resError) {
            console.warn('Study tools resource fetch error:', resError.message);
          } else if (resources && resources.length > 0) {
            contextText = resources
              .map(r => `--- ${r.title} ---\n${r.raw_text?.slice(0, 4000) || ''}`)
              .join('\n\n');
          }
        }
      }
    }

    if (!contextText || contextText.trim().length === 0) {
      return jsonResponse({
        error: 'No study document or session context available. Please upload a resource first.',
      }, 400);
    }

    // 2. Dispatch to specific tool generator
    let result = {};

    switch (toolType) {
      case 'summarize':
        result = await generateSummary(contextText);
        break;
      case 'explain':
        result = await generateExplanation(contextText, conceptOrTopic);
        break;
      case 'quiz':
        result = await generateQuiz(contextText);
        break;
      case 'flashcards':
        result = await generateFlashcards(contextText);
        break;
      case 'key_concepts':
        result = await generateKeyConcepts(contextText);
        break;
      default:
        return jsonResponse({ error: `Unknown toolType: ${toolType}` }, 400);
    }

    return jsonResponse({
      toolType,
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('Error in study-tools:', error);
    return jsonResponse({
      error: error instanceof Error ? error.message : 'Study tool generation failed',
    }, 500);
  }
};

/**
 * AI Query helper with JSON parsing support
 */
async function callAi(prompt, systemPrompt) {
  const apiKey = getEnv('GEMINI_API_KEY') || getEnv('LOVABLE_API_KEY');
  if (!apiKey) {
    throw new Error('AI API key not configured. Please set GEMINI_API_KEY in .env.');
  }

  if (getEnv('GEMINI_API_KEY')) {
    return await callGeminiGenerate({
      contents: [{
        parts: [{ text: `${systemPrompt}\n\n${prompt}` }],
      }],
      apiKey: getEnv('GEMINI_API_KEY'),
    });
  }

  // Lovable Gateway fallback
  const endpoint = 'https://ai.gateway.lovable.dev/v1/chat/completions';
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'google/gemini-2.5-flash',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt },
      ],
    }),
  });

  if (!response.ok) {
    let errDetail = `${response.status} ${response.statusText}`;
    try {
      const errData = await response.json();
      if (errData.error?.message) errDetail = errData.error.message;
    } catch (_e) {
      // ignore JSON parse failure
    }
    throw new Error(`AI gateway error: ${errDetail}`);
  }
  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
}

/**
 * 1. Summarize
 */
async function generateSummary(text) {
  const prompt = `Please analyze the following study material and generate a structured summary:
Material:
${text.slice(0, 10000)}

Format your response as a valid JSON object matching:
{
  "executiveSummary": "A concise paragraph summarizing the core theme",
  "keyTakeaways": ["Point 1", "Point 2", "Point 3", "Point 4"],
  "coreSections": [
    { "title": "Section Title", "summary": "Section explanation" }
  ]
}
Return ONLY valid JSON.`;

  const raw = await callAi(prompt, 'You are an expert educational summarizer. Return strict JSON.');
  return parseAndValidateAiJson(raw, 'summarize');
}

/**
 * 2. Explain (ELI5 / Analogy / Breakdown)
 */
async function generateExplanation(text, concept) {
  const target = concept ? `the concept "${concept}"` : 'the central concept in this material';
  const prompt = `Explain ${target} using intuitive explanations, analogies, and step-by-step breakdowns based on this material:
Material:
${text.slice(0, 10000)}

Format your response as a valid JSON object matching:
{
  "simpleExplanation": "Clear, beginner-friendly explanation (like I'm 12)",
  "analogy": "A relatable real-world metaphor or analogy",
  "stepByStep": [
    { "step": 1, "title": "Step 1", "detail": "Explanation" },
    { "step": 2, "title": "Step 2", "detail": "Explanation" }
  ],
  "commonMisconceptions": ["Misconception 1 and why it is wrong"]
}
Return ONLY valid JSON.`;

  const raw = await callAi(prompt, 'You are a master teacher who explains complex ideas simply and clearly. Return strict JSON.');
  return parseAndValidateAiJson(raw, 'explain');
}

/**
 * 3. Quiz Generator
 */
async function generateQuiz(text) {
  const prompt = `Generate 5 high-quality educational multiple-choice quiz questions based on the following material:
Material:
${text.slice(0, 10000)}

Format your response as a valid JSON object matching:
{
  "title": "Quiz Title",
  "questions": [
    {
      "id": "q1",
      "question": "Question text?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Why this option is correct."
    }
  ]
}
Return ONLY valid JSON.`;

  const raw = await callAi(prompt, 'You are a certified educator creating examination and test questions. Return strict JSON.');
  return parseAndValidateAiJson(raw, 'quiz');
}

/**
 * 4. Flashcards Generator
 */
async function generateFlashcards(text) {
  const prompt = `Generate 6-8 comprehensive revision flashcards based on this material:
Material:
${text.slice(0, 10000)}

Format your response as a valid JSON object matching:
{
  "deckTitle": "Flashcard Deck",
  "cards": [
    {
      "id": "c1",
      "front": "Term or Question",
      "back": "Definition or Answer",
      "hint": "Helpful mnemonic or hint",
      "category": "Category name"
    }
  ]
}
Return ONLY valid JSON.`;

  const raw = await callAi(prompt, 'You are an active recall and spaced repetition expert. Return strict JSON.');
  return parseAndValidateAiJson(raw, 'flashcards');
}

/**
 * 5. Key Concepts
 */
async function generateKeyConcepts(text) {
  const prompt = `Extract 6-10 key concepts, terminology, formulas, or principles from this material:
Material:
${text.slice(0, 10000)}

Format your response as a valid JSON object matching:
{
  "concepts": [
    {
      "term": "Term or Concept Name",
      "definition": "Precise definition",
      "importance": "Why this matters in the subject",
      "example": "Practical example or application"
    }
  ]
}
Return ONLY valid JSON.`;

  const raw = await callAi(prompt, 'You are an academic concept extraction specialist. Return strict JSON.');
  return parseAndValidateAiJson(raw, 'key_concepts');
}

/**
 * Strict JSON extraction and schema validation helper.
 * Replaces silent fallback behavior with observable errors.
 * Never fabricates successful AI results.
 * 
 * @param {string} text 
 * @param {'summarize' | 'explain' | 'quiz' | 'flashcards' | 'key_concepts'} toolType 
 * @returns {object}
 */
function parseAndValidateAiJson(text, toolType) {
  if (!text || typeof text !== 'string') {
    throw new Error(`AI model returned empty response for ${toolType}`);
  }

  const clean = text.replace(/```json/gi, '').replace(/```/g, '').trim();
  const firstBrace = clean.indexOf('{');
  const lastBrace = clean.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error(`AI model response did not contain a valid JSON object for ${toolType}. Received: ${clean.slice(0, 180)}...`);
  }

  let parsed;
  try {
    parsed = JSON.parse(clean.slice(firstBrace, lastBrace + 1));
  } catch (err) {
    throw new Error(`Failed to parse AI response as JSON for ${toolType}: ${err.message}. Payload snippet: ${clean.slice(0, 180)}`);
  }

  // Schema validations
  switch (toolType) {
    case 'summarize':
      if (!parsed.executiveSummary || typeof parsed.executiveSummary !== 'string') {
        throw new Error('AI summary output missing required executiveSummary');
      }
      if (!Array.isArray(parsed.keyTakeaways)) {
        parsed.keyTakeaways = [];
      }
      break;

    case 'explain':
      if (!parsed.simpleExplanation || typeof parsed.simpleExplanation !== 'string') {
        throw new Error('AI explanation output missing required simpleExplanation');
      }
      break;

    case 'quiz':
      if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
        throw new Error('AI quiz generator returned no valid questions');
      }
      parsed.questions.forEach((q, idx) => {
        if (!q.question || !Array.isArray(q.options) || typeof q.correctIndex !== 'number') {
          throw new Error(`Quiz question #${idx + 1} has invalid structure`);
        }
      });
      break;

    case 'flashcards':
      if (!Array.isArray(parsed.cards) || parsed.cards.length === 0) {
        throw new Error('AI flashcard generator returned no valid cards');
      }
      parsed.cards.forEach((c, idx) => {
        if (!c.front || !c.back) {
          throw new Error(`Flashcard #${idx + 1} is missing front or back`);
        }
      });
      break;

    case 'key_concepts':
      if (!Array.isArray(parsed.concepts) || parsed.concepts.length === 0) {
        throw new Error('AI key concepts generator returned no valid concepts');
      }
      parsed.concepts.forEach((cp, idx) => {
        if (!cp.term || !cp.definition) {
          throw new Error(`Key concept #${idx + 1} is missing term or definition`);
        }
      });
      break;
  }

  return parsed;
}
