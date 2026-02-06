const { google } = require('googleapis');

function getOAuth2Client() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/auth/google/callback'
  );
}

function getAuthUrl() {
  const oauth2Client = getOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: [
      'https://www.googleapis.com/auth/documents',
      'https://www.googleapis.com/auth/drive.file',
    ],
  });
}

async function getTokensFromCode(code) {
  const oauth2Client = getOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);
  return tokens;
}

function isConfigured() {
  return !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

/**
 * Creates a Google Doc with the full critique results.
 * tokens: { access_token, refresh_token }
 * critiqueResult: output from runFullCritique()
 */
async function exportToGoogleDoc(tokens, critiqueResult) {
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials(tokens);

  const docs = google.docs({ version: 'v1', auth: oauth2Client });
  const drive = google.drive({ version: 'v3', auth: oauth2Client });

  // Create the document
  const title = `AI Critique: "${truncate(critiqueResult.prompt, 60)}" - ${new Date().toLocaleDateString()}`;
  const createRes = await docs.documents.create({ requestBody: { title } });
  const docId = createRes.data.documentId;

  // Build the content requests for batchUpdate
  const requests = buildDocumentRequests(critiqueResult);

  if (requests.length > 0) {
    await docs.documents.batchUpdate({
      documentId: docId,
      requestBody: { requests },
    });
  }

  return {
    documentId: docId,
    url: `https://docs.google.com/document/d/${docId}/edit`,
    title,
  };
}

/**
 * Builds Google Docs API batchUpdate requests to format the output.
 */
function buildDocumentRequests(critiqueResult) {
  const requests = [];
  let index = 1; // Google Docs indices start at 1

  // Helper to insert text and advance the index
  function insertText(text) {
    requests.push({
      insertText: { location: { index }, text },
    });
    index += text.length;
  }

  function insertHeading(text, level) {
    const headingMap = {
      1: 'HEADING_1',
      2: 'HEADING_2',
      3: 'HEADING_3',
    };
    const start = index;
    insertText(text + '\n');
    requests.push({
      updateParagraphStyle: {
        range: { startIndex: start, endIndex: start + text.length + 1 },
        paragraphStyle: { namedStyleType: headingMap[level] || 'HEADING_1' },
        fields: 'namedStyleType',
      },
    });
  }

  // Title section
  insertHeading('Multi-AI Critique Report', 1);
  insertText('\n');
  insertHeading('Original Prompt', 2);
  insertText(critiqueResult.prompt + '\n\n');

  // Section for each model's response and the critiques it received
  const modelKeys = Object.keys(critiqueResult.critiques);
  for (const targetKey of modelKeys) {
    const target = critiqueResult.critiques[targetKey];

    insertHeading(`${target.name}'s Response`, 2);
    insertText(target.originalResponse + '\n\n');

    insertHeading(`Critiques of ${target.name}'s Response`, 2);

    const criticKeys = Object.keys(target.critiques);
    for (const criticKey of criticKeys) {
      const critique = target.critiques[criticKey];
      insertHeading(`${critique.name}'s Critique`, 3);
      insertText(critique.text + '\n\n');
    }
  }

  return requests;
}

function truncate(str, len) {
  if (str.length <= len) return str;
  return str.slice(0, len) + '...';
}

module.exports = { getAuthUrl, getTokensFromCode, exportToGoogleDoc, isConfigured };
