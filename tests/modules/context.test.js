const { describe, it } = require('node:test');
const assert = require('node:assert');

describe('Context Module', () => {
  it('buildPrompt returns a string containing all 5 parts', async () => {
    const context = require('../../modules/context');
    const prompt = await context.buildPrompt('来点轻音乐');

    // Part 1: system prompt
    assert.ok(prompt.includes('Claudio'));
    // Part 2: taste
    assert.ok(prompt.includes('用户品味'));
    // Part 3: time context
    assert.ok(prompt.includes('当前时间'));
    // Part 4: user input
    assert.ok(prompt.includes('来点轻音乐'));
    // Part 5: output instruction
    assert.ok(prompt.includes('say'));
    assert.ok(prompt.includes('play'));
    assert.ok(prompt.includes('reason'));
  });

  it('buildPrompt works without user input', async () => {
    const context = require('../../modules/context');
    const prompt = await context.buildPrompt();
    assert.ok(prompt.length > 0);
  });

  it('buildPrompt includes routine context', async () => {
    const context = require('../../modules/context');
    const prompt = await context.buildPrompt('推荐一首歌');
    assert.ok(prompt.includes('时段'));
  });

  it('buildPrompt includes time of day and weekday', async () => {
    const context = require('../../modules/context');
    const prompt = await context.buildPrompt('test');

    assert.ok(prompt.includes('星期'));
    // Should contain one of the time periods
    const periods = ['早晨', '上午', '午后', '下午', '晚上', '深夜'];
    const hasPeriod = periods.some(p => prompt.includes(p));
    assert.ok(hasPeriod);
  });

  it('buildPrompt includes output format JSON structure', async () => {
    const context = require('../../modules/context');
    const prompt = await context.buildPrompt('hi');

    assert.ok(prompt.includes('sequence'));
    assert.ok(prompt.includes('输出格式'));
  });
});
