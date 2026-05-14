const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const CACHE_DIR = path.join(__dirname, '../../cache/tts');

describe('TTS Module', () => {
  beforeEach(() => {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  });

  afterEach(() => {
    const files = fs.readdirSync(CACHE_DIR);
    files.forEach(f => fs.unlinkSync(path.join(CACHE_DIR, f)));
  });

  it('cache key is stable for same text', () => {
    const h1 = crypto.createHash('md5').update('你好').digest('hex');
    const h2 = crypto.createHash('md5').update('你好').digest('hex');
    assert.equal(h1, h2);
  });

  it('cache key differs for different text', () => {
    const h1 = crypto.createHash('md5').update('你好').digest('hex');
    const h2 = crypto.createHash('md5').update('再见').digest('hex');
    assert.notEqual(h1, h2);
  });

  it('synthesize returns null when cache miss and Fish Audio fails', async () => {
    const origKey = process.env.FISH_AUDIO_API_KEY;
    process.env.FISH_AUDIO_API_KEY = 'invalid_key';

    const tts = require('../../modules/tts');

    // Use unique text to guarantee cache miss
    const result = await tts.synthesize('test-miss-' + Date.now());
    assert.equal(result, null);

    process.env.FISH_AUDIO_API_KEY = origKey;
  });

  it('synthesize returns cached URL when file exists', async () => {
    const hash = crypto.createHash('md5').update('cached-hello').digest('hex');
    const filename = `${hash}.mp3`;
    const filepath = path.join(CACHE_DIR, filename);

    // Pre-populate cache with a fake file
    fs.writeFileSync(filepath, Buffer.from('fake-audio'));

    const tts = require('../../modules/tts');
    const result = await tts.synthesize('cached-hello');

    assert.equal(result, `/cache/tts/${filename}`);
  });
});
