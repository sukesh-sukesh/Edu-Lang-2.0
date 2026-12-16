import { corsHeaders } from '../_shared/cors.js';
import { getEnv } from '../_shared/supabase-client.js';
import { callGeminiGenerate } from '../_shared/gemini.js';

export const handleRequest = async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imageBase64 } = await req.json();
    if (!imageBase64) {
      return new Response(
        JSON.stringify({ error: 'No image provided' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const apiKey = getEnv('GEMINI_API_KEY') || getEnv('LOVABLE_API_KEY');
    if (!apiKey) {
      console.error('AI API Key not configured for OCR');
      return new Response(
        JSON.stringify({ error: 'AI service not configured. Please set GEMINI_API_KEY in .env.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Processing OCR request...');

    let extractedText = '';

    // Direct Google Gemini API
    if (getEnv('GEMINI_API_KEY')) {
      const base64Clean = imageBase64.replace(/^data:image\/\w+;base64,/, '');
      extractedText = await callGeminiGenerate({
        contents: [
          {
            parts: [
              { text: 'Extract all readable text, handwriting, and tables from this document accurately. Return only the extracted text, nothing else.' },
              { inlineData: { mimeType: 'image/jpeg', data: base64Clean } },
            ],
          },
        ],
        apiKey: getEnv('GEMINI_API_KEY'),
      });
    } else {
      // Lovable AI Gateway
      const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash',
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: 'Extract all text from this image. Return only the extracted text, nothing else. If the image contains handwritten text, do your best to read it accurately.',
                },
                {
                  type: 'image_url',
                  image_url: { url: imageBase64 },
                },
              ],
            },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(`AI Gateway error: ${response.status}`);
      }
      const data = await response.json();
      extractedText = data.choices?.[0]?.message?.content || '';
    }

    console.log('OCR completed successfully');
    return new Response(
      JSON.stringify({ text: extractedText }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in OCR function:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
};
