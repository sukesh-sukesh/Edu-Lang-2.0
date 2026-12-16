import { getEnv } from '../_shared/supabase-client.js';
import { callGeminiGenerate } from '../_shared/gemini.js';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type"
};
const handleRequest = async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    const { question, documentText } = await req.json();
    if (!question || !documentText) {
      return new Response(
        JSON.stringify({ error: "Missing question or document text" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const apiKey = getEnv("GEMINI_API_KEY") || getEnv("LOVABLE_API_KEY");
    if (!apiKey) {
      console.error("AI service not configured");
      return new Response(
        JSON.stringify({ error: "AI service not configured. Please set GEMINI_API_KEY in .env." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    console.log("Processing Q&A request...");

    const systemPrompt = "You are a helpful assistant that answers questions based on the provided document. Answer only based on the context given. If the answer is not in the document, say so clearly.";

    let answer = "";
    if (getEnv("GEMINI_API_KEY")) {
      answer = await callGeminiGenerate({
        contents: [
          {
            role: "user",
            parts: [{ text: `${systemPrompt}\n\nDocument Content:\n${documentText}\n\nQuestion: ${question}\n\nProvide answer:` }],
          },
        ],
        apiKey: getEnv("GEMINI_API_KEY"),
      });
    } else {
      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [
            {
              role: "system",
              content: systemPrompt
            },
            {
              role: "user",
              content: `Document Content:\n${documentText}\n\nQuestion: ${question}\n\nPlease provide a clear and concise answer based only on the document content above.`
            }
          ]
        })
      });
      if (!response.ok) {
        const errorText = await response.text();
        console.error("AI gateway error:", response.status, errorText);
        if (response.status === 429) {
          return new Response(
            JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
            { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        if (response.status === 402) {
          return new Response(
            JSON.stringify({ error: "AI credits depleted. Please add credits to continue." }),
            { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        return new Response(
          JSON.stringify({ error: "Failed to generate answer" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const data = await response.json();
      answer = data.choices[0]?.message?.content || "";
    }
    console.log("Q&A completed successfully");
    return new Response(
      JSON.stringify({ answer }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in RAG Q&A function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
};
export {
  handleRequest
};
