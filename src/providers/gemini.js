const { GoogleGenerativeAI } = require('@google/generative-ai');

let client = null;

function getClient() {
  if (!client) {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is not configured');
    }
    client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  }
  return client;
}

async function query(prompt, systemPrompt) {
  const model = getClient().getGenerativeModel({
    model: 'gemini-2.0-flash',
    ...(systemPrompt ? { systemInstruction: systemPrompt } : {}),
  });
  const result = await model.generateContent(prompt);
  return result.response.text();
}

function isConfigured() {
  return !!process.env.GEMINI_API_KEY;
}

module.exports = { query, isConfigured, name: 'Gemini' };
