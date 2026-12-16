// scripts/test_gemini_models.js
import fs from 'fs';

// Safely load .env
const envContent = fs.readFileSync('.env', 'utf8');
let apiKey = '';
envContent.split(/\r?\n/).forEach(line => {
  const trimmed = line.trim();
  const idx = trimmed.indexOf('=');
  if (idx > 0 && trimmed.slice(0, idx).trim() === 'GEMINI_API_KEY') {
    apiKey = trimmed.slice(idx + 1).trim();
    if ((apiKey.startsWith('"') && apiKey.endsWith('"')) || (apiKey.startsWith("'") && apiKey.endsWith("'"))) {
      apiKey = apiKey.slice(1, -1);
    }
  }
});

console.log('GEMINI_API_KEY present:', Boolean(apiKey), 'Length:', apiKey.length);

if (!apiKey) {
  console.error('No GEMINI_API_KEY found');
  process.exit(1);
}

// 1. List supported models for this API key on v1beta
try {
  console.log('\n--- Querying supported models on v1beta ---');
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
  console.log('List models HTTP status:', res.status, res.statusText);
  const data = await res.json();
  if (data.models) {
    const generateModels = data.models
      .filter(m => m.supportedGenerationMethods?.includes('generateContent'))
      .map(m => ({ name: m.name, displayName: m.displayName }));
    console.log(`Found ${generateModels.length} models supporting generateContent:`);
    generateModels.slice(0, 5).forEach(m => console.log('  -', m.name, `(${m.displayName})`));

    const embedModels = data.models
      .filter(m => m.supportedGenerationMethods?.includes('embedContent') || m.supportedGenerationMethods?.includes('batchEmbedContents'))
      .map(m => ({ name: m.name, methods: m.supportedGenerationMethods }));
    console.log(`\nFound ${embedModels.length} models supporting embedContent:`);
    embedModels.forEach(m => console.log('  -', m.name, m.methods));
  } else {
    console.log('Response without models:', data);
  }
} catch (err) {
  console.error('Failed to list models on v1beta:', err.message);
}

// 2. Test generateContent on gemini-2.5-flash-lite, gemini-flash-latest, and gemini-3.8-flash
const testModels = ['gemini-2.5-flash-lite', 'gemini-flash-latest', 'gemini-3.8-flash', 'gemini-3-flash-preview'];
for (const m of testModels) {
  try {
    console.log(`\n--- Testing ${m} on v1beta ---`);
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Translate "Hello world" to Spanish. Return only the translated text.' }] }],
      }),
    });
    console.log(`${m} status:`, res.status, res.statusText);
    const json = await res.json();
    if (!res.ok) {
      console.log('Error detail:', json.error);
    } else {
      console.log(`SUCCESS with ${m}! Text:`, json.candidates?.[0]?.content?.parts?.[0]?.text?.trim());
    }
  } catch (err) {
    console.error(`Failed to call ${m}:`, err.message);
  }
}

// 3. Test modern embedding models with batch Promise.all
try {
  console.log('\n--- Testing batch gemini-embedding-001 with 384 dimensions ---');
  const sampleTexts = ['EduLang semantic search', 'Machine learning in biology', 'Natural language processing for students'];
  const embedPromises = sampleTexts.map(t =>
    fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: { parts: [{ text: t }] },
        outputDimensionality: 384,
      }),
    }).then(r => r.json())
  );
  const results = await Promise.all(embedPromises);
  const all384 = results.every(r => r.embedding?.values?.length === 384);
  console.log('Batch embedding success:', all384, 'Counts:', results.map(r => r.embedding?.values?.length));
} catch (err) {
  console.error('Batch embedding error:', err.message);
}

// 4. Test multimodal vision on gemini-3.8-flash
try {
  console.log('\n--- Testing vision on gemini-3.8-flash ---');
  const dummyPngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{
        parts: [
          { text: 'Describe what you see in this image:' },
          { inlineData: { mimeType: 'image/png', data: dummyPngBase64 } }
        ]
      }],
    }),
  });
  console.log('gemini-3.8-flash vision status:', res.status, res.statusText);
  const json = await res.json();
  if (!res.ok) {
    console.log('Vision error:', json.error);
  } else {
    console.log('Vision SUCCESS! Response:', json.candidates?.[0]?.content?.parts?.[0]?.text?.trim()?.slice(0, 100));
  }
} catch (err) {
  console.error('Vision test error:', err.message);
}
