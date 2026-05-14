const fetch = require('node-fetch');

const FISH_API_BASE = 'https://api.fish.audio/v1';

async function textToSpeech(text) {
  const apiKey = process.env.FISH_AUDIO_API_KEY;
  if (!apiKey || apiKey === 'xxx') {
    throw new Error('Fish Audio API key not configured');
  }

  let response;
  try {
    response = await fetch(`${FISH_API_BASE}/tts`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        text,
        format: 'mp3',
        speed: 1.0
      })
    });
  } catch (err) {
    throw new Error(`Fish Audio API error: ${err.message}`);
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Fish Audio API error (${response.status}): ${errText}`);
  }

  return response.buffer();
}

module.exports = { textToSpeech };
