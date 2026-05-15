const { describe, it } = require('node:test');
const assert = require('node:assert');

describe('Claude Module', () => {
  it('ask returns parsed JSON with required fields when API available', async () => {
    const claude = require('../../modules/claude');

    if (!process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY.startsWith('sk-ant-xxx')) {
      console.log('SKIP: ANTHROPIC_API_KEY not set');
      return;
    }

    const result = await claude.ask('推荐一首适合早晨的中文歌，用 JSON 回复。');
    assert.ok(result.say);
    assert.ok(result.reason);
  });

  it('handles API error gracefully without crash', async () => {
    const orig = process.env.ANTHROPIC_API_KEY;
    process.env.ANTHROPIC_API_KEY = 'bad-key';

    // Clear module cache to pick up new key
    delete require.cache[require.resolve('../../modules/claude')];
    const claude = require('../../modules/claude');
    const result = await claude.ask('hello');

    assert.ok(result.say);
    assert.ok(result.say.includes('抱歉') || result.say.includes('暂时'));
    assert.equal(result.play, null);

    process.env.ANTHROPIC_API_KEY = orig;
    delete require.cache[require.resolve('../../modules/claude')];
  });

  it('returns config message when API key is placeholder', async () => {
    const orig = process.env.ANTHROPIC_API_KEY;
    process.env.ANTHROPIC_API_KEY = 'sk-ant-xxx';

    delete require.cache[require.resolve('../../modules/claude')];
    const claude = require('../../modules/claude');
    const result = await claude.ask('hello');

    assert.ok(result.say.includes('尚未配置') || result.say.includes('设置'));
    assert.equal(result.play, null);

    process.env.ANTHROPIC_API_KEY = orig;
    delete require.cache[require.resolve('../../modules/claude')];
  });

  it('returns all expected fields in result object', async () => {
    const orig = process.env.ANTHROPIC_API_KEY;
    process.env.ANTHROPIC_API_KEY = 'sk-ant-xxx';

    delete require.cache[require.resolve('../../modules/claude')];
    const claude = require('../../modules/claude');
    const result = await claude.ask('test');

    assert.ok('say' in result);
    assert.ok('play' in result);
    assert.ok('reason' in result);
    assert.ok('sequence' in result);
    assert.ok(Array.isArray(result.sequence));

    process.env.ANTHROPIC_API_KEY = orig;
    delete require.cache[require.resolve('../../modules/claude')];
  });
});
