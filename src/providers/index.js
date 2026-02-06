const claude = require('./claude');
const chatgpt = require('./chatgpt');
const grok = require('./grok');
const gemini = require('./gemini');

const providers = { claude, chatgpt, grok, gemini };

function getConfiguredProviders() {
  const configured = {};
  const missing = [];
  for (const [key, provider] of Object.entries(providers)) {
    if (provider.isConfigured()) {
      configured[key] = provider;
    } else {
      missing.push(provider.name);
    }
  }
  return { configured, missing };
}

module.exports = { providers, getConfiguredProviders };
