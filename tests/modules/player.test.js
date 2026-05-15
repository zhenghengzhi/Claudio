const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const TASTE_PATH = path.join(__dirname, '../../user/taste.json');
const HISTORY_PATH = path.join(__dirname, '../../user/history.jsonl');

describe('Player Module', () => {
  beforeEach(() => {
    fs.writeFileSync(TASTE_PATH, JSON.stringify({ singers: {}, styles: {}, moods: {} }));
    fs.writeFileSync(HISTORY_PATH, '');
  });

  it('updateTaste increments singer weight', () => {
    const player = require('../../modules/player');

    player.updateTaste('周杰伦', '流行', 3, '开心');

    const taste = JSON.parse(fs.readFileSync(TASTE_PATH, 'utf-8'));
    assert.equal(taste.singers['周杰伦'], 3);
    assert.equal(taste.styles['流行'], 3);
    assert.equal(taste.moods['开心'], 3);
  });

  it('recordPlay writes to history.jsonl', () => {
    const player = require('../../modules/player');

    player.recordPlay({ name: '晴天', artist: '周杰伦' }, 'skipped');

    const lines = fs.readFileSync(HISTORY_PATH, 'utf-8').trim().split('\n');
    const last = JSON.parse(lines[lines.length - 1]);
    assert.equal(last.song.name, '晴天');
    assert.equal(last.action, 'skipped');
    assert.ok(last.timestamp);
  });

  it('getState returns initial state', () => {
    const player = require('../../modules/player');

    const state = player.getState();
    assert.equal(state.nowPlaying, null);
    assert.equal(state.isSpeaking, false);
    assert.ok(Array.isArray(state.queue));
  });

  it('setNowPlaying updates current song', () => {
    const player = require('../../modules/player');

    player.setNowPlaying({ name: '晴天', artist: '周杰伦' }, '流行');

    const state = player.getState();
    assert.equal(state.nowPlaying.name, '晴天');
  });

  it('updateTaste clamps weight between 0 and 100', () => {
    const player = require('../../modules/player');

    player.updateTaste('test', 'test', 200);
    let taste = JSON.parse(fs.readFileSync(TASTE_PATH, 'utf-8'));
    assert.ok(taste.singers['test'] <= 100);

    player.updateTaste('test', 'test', -200);
    taste = JSON.parse(fs.readFileSync(TASTE_PATH, 'utf-8'));
    assert.ok(taste.singers['test'] >= 0);
  });

  describe('Learning signals', () => {
    it('completed: +1 singer and style, records play', () => {
      const player = require('../../modules/player');

      player.handleSignal('completed', { name: '晴天', artist: '周杰伦', id: '001' }, '流行');

      const taste = JSON.parse(fs.readFileSync(TASTE_PATH, 'utf-8'));
      assert.equal(taste.singers['周杰伦'], 1);
      assert.equal(taste.styles['流行'], 1);

      const lines = fs.readFileSync(HISTORY_PATH, 'utf-8').trim().split('\n');
      const last = JSON.parse(lines[lines.length - 1]);
      assert.equal(last.action, 'completed');
    });

    it('skipped: -1 style only (clamped to 0), records play', () => {
      const player = require('../../modules/player');

      // Seed a positive weight so decrement is visible
      player.updateTaste(null, '流行', 3);
      player.handleSignal('skipped', { name: '晴天', artist: '周杰伦' }, '流行');

      const taste = JSON.parse(fs.readFileSync(TASTE_PATH, 'utf-8'));
      // Singer should NOT be decremented on skip
      assert.equal(taste.singers['周杰伦'] || 0, 0);
      assert.equal(taste.styles['流行'], 2); // 3 - 1

      const lines = fs.readFileSync(HISTORY_PATH, 'utf-8').trim().split('\n');
      const last = JSON.parse(lines[lines.length - 1]);
      assert.equal(last.action, 'skipped');
    });

    it('user_love: +5 singer and style', () => {
      const player = require('../../modules/player');

      player.handleSignal('user_love', { name: '晴天', artist: '周杰伦', id: '001' }, '流行');

      const taste = JSON.parse(fs.readFileSync(TASTE_PATH, 'utf-8'));
      assert.equal(taste.singers['周杰伦'], 5);
      assert.equal(taste.styles['流行'], 5);
    });

    it('user_hate: -2 style only', () => {
      const player = require('../../modules/player');

      // Seed weight so decrement is visible
      player.updateTaste(null, '流行', 3);
      player.handleSignal('user_hate', { name: '晴天', artist: '周杰伦' }, '流行');

      const taste = JSON.parse(fs.readFileSync(TASTE_PATH, 'utf-8'));
      assert.equal(taste.styles['流行'], 1); // 3 - 2
      assert.equal(taste.singers['周杰伦'] || 0, 0);
    });

    it('recommendation_accepted: +1 singer and style', () => {
      const player = require('../../modules/player');

      player.handleSignal('recommendation_accepted', { name: '晴天', artist: '周杰伦' }, '流行');

      const taste = JSON.parse(fs.readFileSync(TASTE_PATH, 'utf-8'));
      assert.equal(taste.singers['周杰伦'], 1);
      assert.equal(taste.styles['流行'], 1);
    });

    it('recommendation_skipped: -1 style only', () => {
      const player = require('../../modules/player');

      // Seed weight so decrement is visible
      player.updateTaste(null, '流行', 3);
      player.handleSignal('recommendation_skipped', { name: '晴天', artist: '周杰伦' }, '流行');

      const taste = JSON.parse(fs.readFileSync(TASTE_PATH, 'utf-8'));
      assert.equal(taste.styles['流行'], 2); // 3 - 1
      assert.equal(taste.singers['周杰伦'] || 0, 0);
    });
  });
});
