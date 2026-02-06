const { providers, getConfiguredProviders } = require('../providers');

/**
 * Phase 1: Send the user's prompt to all configured AI models in parallel.
 * Returns { modelName: responseText } for each model.
 */
async function gatherInitialResponses(prompt, onProgress) {
  const { configured, missing } = getConfiguredProviders();
  const modelKeys = Object.keys(configured);

  if (modelKeys.length === 0) {
    throw new Error('No AI providers are configured. Add at least one API key to .env');
  }

  if (missing.length > 0 && onProgress) {
    onProgress({ type: 'warning', message: `Skipping unconfigured providers: ${missing.join(', ')}` });
  }

  const responses = {};
  const results = await Promise.allSettled(
    modelKeys.map(async (key) => {
      if (onProgress) onProgress({ type: 'status', model: configured[key].name, phase: 'initial', status: 'querying' });
      const text = await configured[key].query(prompt);
      if (onProgress) onProgress({ type: 'status', model: configured[key].name, phase: 'initial', status: 'done' });
      return { key, name: configured[key].name, text };
    })
  );

  for (const result of results) {
    if (result.status === 'fulfilled') {
      responses[result.value.key] = {
        name: result.value.name,
        text: result.value.text,
      };
    } else {
      if (onProgress) onProgress({ type: 'error', message: `Model failed: ${result.reason.message}` });
    }
  }

  return responses;
}

/**
 * Phase 2: For each model's response, have every OTHER model critique it.
 * Returns a nested structure:
 * {
 *   targetModelKey: {
 *     name, originalResponse,
 *     critiques: { criticModelKey: { name, critiqueText } }
 *   }
 * }
 */
async function gatherCritiques(prompt, initialResponses, onProgress) {
  const { configured } = getConfiguredProviders();
  const modelKeys = Object.keys(initialResponses);
  const allCritiques = {};

  // Build all critique tasks
  const tasks = [];
  for (const targetKey of modelKeys) {
    const target = initialResponses[targetKey];
    allCritiques[targetKey] = {
      name: target.name,
      originalResponse: target.text,
      critiques: {},
    };

    for (const criticKey of modelKeys) {
      if (criticKey === targetKey) continue;
      if (!configured[criticKey]) continue;

      tasks.push({ targetKey, target, criticKey, critic: configured[criticKey] });
    }
  }

  // Execute all critique tasks in parallel
  const results = await Promise.allSettled(
    tasks.map(async ({ targetKey, target, criticKey, critic }) => {
      if (onProgress) {
        onProgress({
          type: 'status',
          model: critic.name,
          phase: 'critique',
          status: 'critiquing',
          target: target.name,
        });
      }

      const critiquePrompt = buildCritiquePrompt(prompt, target.name, target.text);
      const critiqueText = await critic.query(critiquePrompt, buildCritiqueSystemPrompt());

      if (onProgress) {
        onProgress({
          type: 'status',
          model: critic.name,
          phase: 'critique',
          status: 'done',
          target: target.name,
        });
      }

      return { targetKey, criticKey, criticName: critic.name, critiqueText };
    })
  );

  for (const result of results) {
    if (result.status === 'fulfilled') {
      const { targetKey, criticKey, criticName, critiqueText } = result.value;
      allCritiques[targetKey].critiques[criticKey] = {
        name: criticName,
        text: critiqueText,
      };
    } else {
      if (onProgress) onProgress({ type: 'error', message: `Critique failed: ${result.reason.message}` });
    }
  }

  return allCritiques;
}

function buildCritiqueSystemPrompt() {
  return `You are an expert AI response evaluator. Your job is to critically analyze an AI model's response to a user prompt. Be constructive, specific, and thorough. Evaluate accuracy, completeness, clarity, and usefulness. Suggest concrete additions or improvements.`;
}

function buildCritiquePrompt(originalPrompt, modelName, modelResponse) {
  return `A user asked the following prompt to multiple AI models:

--- USER PROMPT ---
${originalPrompt}
--- END PROMPT ---

Below is the response from ${modelName}. Please critique this response. Evaluate its strengths, weaknesses, accuracy, completeness, and clarity. Suggest specific additions or improvements.

--- ${modelName.toUpperCase()}'S RESPONSE ---
${modelResponse}
--- END RESPONSE ---

Provide your critique in a structured format with sections for Strengths, Weaknesses, and Suggested Improvements.`;
}

/**
 * Full orchestration: initial responses -> cross-critiques -> formatted output.
 */
async function runFullCritique(prompt, onProgress) {
  if (onProgress) onProgress({ type: 'phase', phase: 'Gathering initial responses from all AI models...' });
  const initialResponses = await gatherInitialResponses(prompt, onProgress);

  if (Object.keys(initialResponses).length < 2) {
    throw new Error('Need at least 2 working AI providers to perform cross-critique');
  }

  if (onProgress) onProgress({ type: 'phase', phase: 'Each model is now critiquing the others...' });
  const critiques = await gatherCritiques(prompt, initialResponses, onProgress);

  return { prompt, initialResponses, critiques };
}

module.exports = { runFullCritique, gatherInitialResponses, gatherCritiques };
