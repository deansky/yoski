const express = require('express');
const router = express.Router();
const { runFullCritique } = require('../services/critique');
const { getConfiguredProviders } = require('../providers');
const googledocs = require('../services/googledocs');

// Check which providers are configured
router.get('/status', (req, res) => {
  const { configured, missing } = getConfiguredProviders();
  res.json({
    configuredProviders: Object.values(configured).map(p => p.name),
    missingProviders: missing,
    googleDocs: {
      configured: googledocs.isConfigured(),
      authenticated: !!req.session.googleTokens,
    },
  });
});

// Run the full critique pipeline
router.post('/critique', async (req, res) => {
  const { prompt } = req.body;
  if (!prompt || !prompt.trim()) {
    return res.status(400).json({ error: 'Prompt is required' });
  }

  try {
    const progressLog = [];
    const result = await runFullCritique(prompt.trim(), (event) => {
      progressLog.push(event);
    });

    res.json({ ok: true, result, progressLog });
  } catch (err) {
    console.error('Critique pipeline error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Export critique results to Google Docs
router.post('/export-to-gdoc', async (req, res) => {
  if (!req.session.googleTokens) {
    return res.status(401).json({
      error: 'Not authenticated with Google. Please connect your Google account first.',
      authUrl: googledocs.isConfigured() ? '/auth/google' : null,
    });
  }

  const { result } = req.body;
  if (!result) {
    return res.status(400).json({ error: 'No critique result provided' });
  }

  try {
    const doc = await googledocs.exportToGoogleDoc(req.session.googleTokens, result);
    res.json({ ok: true, doc });
  } catch (err) {
    console.error('Google Docs export error:', err);
    // If token expired, prompt re-auth
    if (err.message?.includes('invalid_grant') || err.code === 401) {
      delete req.session.googleTokens;
      return res.status(401).json({
        error: 'Google authentication expired. Please reconnect.',
        authUrl: '/auth/google',
      });
    }
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
