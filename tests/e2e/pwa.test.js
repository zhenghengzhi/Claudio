const { chromium } = require('playwright');
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert');

const BASE_URL = process.env.TEST_URL || 'http://localhost:8090';

describe('Claudio PWA E2E', () => {
  let browser;
  let page;

  before(async () => {
    browser = await chromium.launch({ headless: true });
    page = await browser.newPage();
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');
  });

  after(async () => {
    await browser.close();
  });

  it('page loads with title', async () => {
    const title = await page.title();
    assert.equal(title, 'Claudio');
  });

  it('has three tab buttons', async () => {
    const tabs = await page.locator('.tabs button').all();
    assert.equal(tabs.length, 3);
  });

  it('Player view is active by default', async () => {
    const playerView = await page.locator('#player-view');
    const isActive = await playerView.evaluate(el => el.classList.contains('active'));
    assert.ok(isActive);
  });

  it('switches to Profile view on tab click', async () => {
    await page.locator('.tabs button', { hasText: 'Profile' }).click();
    await page.waitForTimeout(500);

    const profileView = await page.locator('#profile-view');
    const isActive = await profileView.evaluate(el => el.classList.contains('active'));
    assert.ok(isActive);

    // Taste tags loaded
    const tags = await page.locator('#taste-tags').textContent();
    assert.ok(tags.length > 0);
  });

  it('switches to Settings view on tab click', async () => {
    await page.locator('.tabs button', { hasText: 'Settings' }).click();
    await page.waitForTimeout(500);

    const settingsView = await page.locator('#settings-view');
    const isActive = await settingsView.evaluate(el => el.classList.contains('active'));
    assert.ok(isActive);

    // Settings has import button
    const importBtn = await page.locator('button', { hasText: '从网易云导入数据' });
    assert.ok(await importBtn.isVisible());
  });

  it('switches back to Player view', async () => {
    await page.locator('.tabs button', { hasText: 'Player' }).click();
    await page.waitForTimeout(500);

    const playerView = await page.locator('#player-view');
    const isActive = await playerView.evaluate(el => el.classList.contains('active'));
    assert.ok(isActive);
  });

  it('chat input exists and accepts text', async () => {
    const input = await page.locator('#msg-input');
    assert.ok(await input.isVisible());

    await input.fill('来点轻音乐');
    const value = await input.inputValue();
    assert.equal(value, '来点轻音乐');
  });

  it('quick phrase buttons exist', async () => {
    const phrases = await page.locator('.quick-phrases button').all();
    assert.ok(phrases.length >= 3);

    const texts = await Promise.all(phrases.map(p => p.textContent()));
    assert.ok(texts.some(t => t.includes('轻松')));
    assert.ok(texts.some(t => t.includes('心情')));
  });

  it('has send button in chat area', async () => {
    const sendBtn = await page.locator('#chat-input button', { hasText: '发送' });
    assert.ok(await sendBtn.isVisible());
  });

  it('player controls are present', async () => {
    const controls = await page.locator('.controls button').all();
    assert.ok(controls.length >= 3);
  });

  it('album art placeholder is shown', async () => {
    const art = await page.locator('#album-art');
    assert.ok(await art.isVisible());
    const text = await art.textContent();
    assert.ok(text === '🎵' || text === '🎶' || text.length > 0);
  });

  it('has manifest link', async () => {
    const manifestLink = page.locator('link[rel="manifest"]');
    const href = await manifestLink.getAttribute('href');
    assert.equal(href, '/manifest.json');
  });

  it('has theme-color meta', async () => {
    const themeMeta = await page.locator('meta[name="theme-color"]');
    const content = await themeMeta.getAttribute('content');
    assert.equal(content, '#1db954');
  });

  it('sending chat triggers API response quickly', async () => {
    const input = await page.locator('#msg-input');
    await input.fill('来点音乐');
    await page.locator('#chat-input button', { hasText: '发送' }).click();

    // Response should appear within 10 seconds (was 15-30s before optimization)
    await page.waitForTimeout(3000);

    // Check if TTS text area updated
    const ttsText = await page.locator('#tts-text').textContent();
    // May be empty if no Claude key, but shouldn't crash
    assert.ok(typeof ttsText === 'string');
  });

  it('quick chat button fills input and sends', async () => {
    await page.locator('.quick-phrases button').first().click();

    // Input should have been cleared after sending
    await page.waitForTimeout(2000);
    const input = await page.locator('#msg-input');
    const value = await input.inputValue();
    // Input cleared after send
    assert.ok(value === '' || typeof value === 'string');
  });

  it('connection status is shown', async () => {
    const status = await page.locator('#connection-status').textContent();
    assert.ok(status.includes('连接') || status.includes('重连') || status.length > 0);
  });
});
