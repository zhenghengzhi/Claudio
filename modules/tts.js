const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const fish = require('../services/fish');

const CACHE_DIR = path.join(__dirname, '../cache/tts');

async function synthesize(text) {
  if (typeof text !== 'string' || text.trim().length === 0) {
    return null;
  }

  const hash = crypto.createHash('md5').update(text).digest('hex');
  const filename = `${hash}.mp3`;
  const filepath = path.join(CACHE_DIR, filename);

  // Cache hit
  try {
    await fs.promises.access(filepath);
    return `/cache/tts/${filename}`;
  } catch {
    // Cache miss — call Fish Audio
  }

  await fs.promises.mkdir(CACHE_DIR, { recursive: true });

  try {
    const audioBuffer = await fish.textToSpeech(text);
    await fs.promises.writeFile(filepath, audioBuffer);
    return `/cache/tts/${filename}`;
  } catch (err) {
    console.error('TTS synthesis failed:', err.message);
    return null; // caller handles degrade to browser TTS
  }
}

module.exports = { synthesize };
