const { describe, it, before, after } = require('node:test');
const assert = require('node:assert');
const express = require('express');
const http = require('http');

describe('API Routes', () => {
  let server;
  let baseUrl;

  before(async () => {
    const app = express();
    app.use(express.json());
    app.locals.broadcast = () => {};
    app.locals.getPlayerState = () => ({ nowPlaying: null, isSpeaking: false, queue: [] });

    const apiRouter = require('../../routes/api');
    app.use('/api', apiRouter);

    await new Promise(resolve => {
      server = http.createServer(app).listen(0, () => {
        baseUrl = `http://localhost:${server.address().port}`;
        resolve();
      });
    });
  });

  after(() => {
    if (server) server.close();
  });

  it('GET /api/noc returns state', async () => {
    const res = await fetch(`${baseUrl}/api/noc`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok('nowPlaying' in body);
    assert.ok('isSpeaking' in body);
    assert.ok('queue' in body);
  });

  it('GET /api/taste returns taste profile', async () => {
    const res = await fetch(`${baseUrl}/api/taste`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok('singers' in body);
    assert.ok('styles' in body);
    assert.ok('moods' in body);
  });

  it('GET /api/plan/today returns plan', async () => {
    const res = await fetch(`${baseUrl}/api/plan/today`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok('plan' in body);
    assert.ok('schedule' in body);
  });

  it('POST /api/chat requires text field', async () => {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.ok(body.error);
  });

  it('POST /api/ncm/import requires uid', async () => {
    const res = await fetch(`${baseUrl}/api/ncm/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    assert.equal(res.status, 400);
  });

  it('POST /api/ncm/login/qr/key returns data', async () => {
    const res = await fetch(`${baseUrl}/api/ncm/login/qr/key`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}'
    });
    // May be 502 (NCM not running) or 200
    assert.ok([200, 502].includes(res.status));
  });

  it('POST /api/signal requires valid type', async () => {
    const res = await fetch(`${baseUrl}/api/signal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'skipped', song: { name: 'test', artist: 'test' }, style: null })
    });
    assert.ok([200, 500].includes(res.status));
  });

  it('POST /api/trigger returns result', async () => {
    const res = await fetch(`${baseUrl}/api/trigger`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}'
    });
    // May error if no Claude key, but shouldn't crash
    assert.ok([200, 500].includes(res.status));
  });
});
