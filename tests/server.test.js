const { describe, it, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');

describe('Server', () => {
  let serverUrl;

  before(async () => {
    process.env.PORT = 0;
    const app = require('../server');
    await new Promise(resolve => {
      const s = app.listen(0, () => {
        serverUrl = `http://localhost:${s.address().port}`;
        resolve();
      });
    });
  });

  it('should respond on /api/noc', async () => {
    const res = await fetch(`${serverUrl}/api/noc`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok('nowPlaying' in body);
  });

  it('should serve PWA static files', async () => {
    const res = await fetch(`${serverUrl}/`);
    assert.equal(res.status, 200);
  });

  it('should accept WebSocket connections', async () => {
    const WebSocket = require('ws');
    const ws = new WebSocket(serverUrl.replace('http', 'ws') + '/stream');
    await new Promise((resolve, reject) => {
      ws.on('open', resolve);
      ws.on('error', reject);
      setTimeout(() => reject(new Error('timeout')), 3000);
    });
    ws.close();
  });
});
