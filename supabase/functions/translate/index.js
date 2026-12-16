import { corsHeaders } from '../_shared/cors.js';
import { getSupabaseClient, getScopedSupabaseClient, getEnv } from '../_shared/supabase-client.js';
import { callGeminiGenerate } from '../_shared/gemini.js';

export const handleRequest = async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { text, sourceLanguage, targetLanguage, userId } = await req.json();

    if (!text || !targetLanguage) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: text and targetLanguage' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const apiKey = getEnv('GEMINI_API_KEY') || getEnv('LOVABLE_API_KEY');
    if (!apiKey) {
      console.error('AI API Key not configured');
      return new Response(
        JSON.stringify({ error: 'AI service not configured. Please set GEMINI_API_KEY in .env.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Translating from ${sourceLanguage} to ${targetLanguage}...`);

    let translatedText = '';
    const systemPrompt = `You are a professional educational translator. Translate the given text from ${sourceLanguage || 'English'} to ${targetLanguage}. Return ONLY the translated text, nothing else. Preserve original formatting, educational terms, and meaning accurately.`;

    if (getEnv('GEMINI_API_KEY')) {
      translatedText = await callGeminiGenerate({
        contents: [
          {
            role: 'user',
            parts: [{ text: `${systemPrompt}\n\nText to translate:\n${text}` }],
          },
        ],
        apiKey: getEnv('GEMINI_API_KEY'),
      });
    } else {
      const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: text },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(`AI gateway error: ${response.status}`);
      }
      const data = await response.json();
      translatedText = data.choices?.[0]?.message?.content || '';
    }

    // Save to translation history in Supabase
    const { supabase, userId: authUserId } = await getScopedSupabaseClient(req);
    const effectiveUserId = authUserId || userId || null;
    
    if (supabase) {
      const { error: histError } = await supabase.from('translation_history').insert({
        user_id: effectiveUserId,
        source_text: text,
        translated_text: translatedText,
        source_language: sourceLanguage || 'English',
        target_language: targetLanguage,
      });
      if (histError) {
        console.warn('Translation history insert warning:', histError.message);
      }
    }

    console.log('Translation completed successfully');
    return new Response(
      JSON.stringify({ translatedText }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in translate function:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
};
