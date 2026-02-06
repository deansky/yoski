const Anthropic = require('@anthropic-ai/sdk');

let client = null;

function getClient() {
  if (!client) {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error('ANTHROPIC_API_KEY is not configured');
    }
    client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return client;
}

async function query(prompt, systemPrompt) {
  const messages = [{ role: 'user', content: prompt }];
  const params = {
    model: 'claude-sonnet-4-20250514',
    max_tokens: 4096,
    messages,
  };
  if (systemPrompt) {
    params.system = systemPrompt;
  }
  const response = await getClient().messages.create(params);
  return response.content[0].text;
}

function isConfigured() {
  return !!process.env.ANTHROPIC_API_KEY;
}

module.exports = { query, isConfigured, name: 'Claude' };
