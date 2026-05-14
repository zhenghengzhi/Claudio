const { describe, it } = require('node:test');
const assert = require('node:assert');

describe('Fish Audio Service', () => {
  it('textToSpeech should return a buffer', async () => {
    const fish = require('../../services/fish');

    // Skip if no API key configured
    if (!process.env.FISH_AUDIO_API_KEY || process.env.FISH_AUDIO_API_KEY === 'xxx') {
      console.log('SKIP: FISH_AUDIO_API_KEY not set');
      return;
    }

    const buffer = await fish.textToSpeech('测试文本');
    assert.ok(Buffer.isBuffer(buffer));
    assert.ok(buffer.length > 0);
  });

  it('should throw on network error without crashing process', async () => {
    const fish = require('../../services/fish');
    const orig = process.env.FISH_AUDIO_API_KEY;
    process.env.FISH_AUDIO_API_KEY = 'invalid_key_for_test';
    await assert.rejects(
      () => fish.textToSpeech('test'),
      /Fish Audio/
    );
    process.env.FISH_AUDIO_API_KEY = orig;
  });
});
