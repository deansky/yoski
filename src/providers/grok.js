const OpenAI = require('openai');

let client = null;

function getClient() {
  if (!client) {
    if (!process.env.XAI_API_KEY) {
      throw new Error('XAI_API_KEY is not configured');
    }
    // Grok uses an OpenAI-compatible API via xAI
    client = new OpenAI({
      apiKey: process.env.XAI_API_KEY,
      baseURL: 'https://api.x.ai/v1',
    });
  }
  return client;
}

async function query(prompt, systemPrompt) {
  const messages = [];
  if (systemPrompt) {
    messages.push({ role: 'system', content: systemPrompt });
  }
  messages.push({ role: 'user', content: prompt });

  const response = await getClient().chat.completions.create({
    model: 'grok-3',
    max_tokens: 4096,
    messages,
  });
  return response.choices[0].message.content;
}

function isConfigured() {
  return !!process.env.XAI_API_KEY;
}

module.exports = { query, isConfigured, name: 'Grok' };
