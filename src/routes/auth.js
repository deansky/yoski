const express = require('express');
const router = express.Router();
const googledocs = require('../services/googledocs');

// Initiate Google OAuth flow
router.get('/google', (req, res) => {
  if (!googledocs.isConfigured()) {
    return res.status(500).json({ error: 'Google OAuth not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env' });
  }
  const url = googledocs.getAuthUrl();
  res.redirect(url);
});

// Google OAuth callback
router.get('/google/callback', async (req, res) => {
  const { code } = req.query;
  if (!code) {
    return res.status(400).send('Missing authorization code');
  }

  try {
    const tokens = await googledocs.getTokensFromCode(code);
    req.session.googleTokens = tokens;
    res.redirect('/?google_auth=success');
  } catch (err) {
    console.error('Google OAuth error:', err.message);
    res.redirect('/?google_auth=error&message=' + encodeURIComponent(err.message));
  }
});

// Check Google auth status
router.get('/google/status', (req, res) => {
  res.json({
    configured: googledocs.isConfigured(),
    authenticated: !!req.session.googleTokens,
  });
});

// Disconnect Google
router.post('/google/disconnect', (req, res) => {
  delete req.session.googleTokens;
  res.json({ ok: true });
});

module.exports = router;
