yoski
=====

# Multi-AI Critique Service

A web service that sends your prompt to **Claude, ChatGPT, Grok, and Gemini**, captures each response, then has every model critique the other three models' responses. Results can be exported to a Google Doc.

## How it works

1. You enter a prompt in the web UI
2. The prompt is sent to all four AI models in parallel
3. Each model's response is then sent to the other three models for critique
4. Results are displayed in a collapsible UI showing each model's response plus all critiques
5. Optionally export the full report to a Google Doc in your Drive

## Setup

```bash
# Install dependencies
npm install

# Copy and configure environment variables
cp .env.example .env
# Edit .env with your API keys (see below)

# Start the server
npm start
# or for development with auto-reload:
npm run dev
```

Then open http://localhost:3000

## API Keys Required

Add these to your `.env` file:

| Provider | Key variable | Get your key at |
|----------|-------------|-----------------|
| Claude (Anthropic) | `ANTHROPIC_API_KEY` | https://console.anthropic.com/ |
| ChatGPT (OpenAI) | `OPENAI_API_KEY` | https://platform.openai.com/api-keys |
| Grok (xAI) | `XAI_API_KEY` | https://console.x.ai/ |
| Gemini (Google) | `GEMINI_API_KEY` | https://aistudio.google.com/apikey |

The service works with any subset of providers -- configure at least 2 for cross-critique to function.

## Google Docs Export (Optional)

To enable exporting results to Google Docs:

1. Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
2. Create a new project (or select existing)
3. Enable the **Google Docs API** and **Google Drive API**
4. Create OAuth 2.0 credentials (Web application type)
5. Set the authorized redirect URI to `http://localhost:3000/auth/google/callback`
6. Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to your `.env`
7. In the web UI, click "Connect Google Account" to authenticate

## Models Used

- **Claude**: claude-sonnet-4-20250514
- **ChatGPT**: gpt-4o
- **Grok**: grok-3
- **Gemini**: gemini-2.0-flash
