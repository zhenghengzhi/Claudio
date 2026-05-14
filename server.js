require('dotenv').config();
const express = require('express');
const { WebSocketServer } = require('ws');
const path = require('path');
const http = require('http');

const app = express();
const port = process.env.PORT || 8080;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/cache/music', express.static(path.join(__dirname, 'cache/music')));
app.use('/cache/tts', express.static(path.join(__dirname, 'cache/tts')));

// API routes placeholder
app.get('/api/noc', (req, res) => {
  res.json({ nowPlaying: null, isSpeaking: false, queue: [] });
});
app.get('/api/taste', (req, res) => {
  res.json({ singers: {}, styles: {}, moods: {} });
});
app.get('/api/plan/today', (req, res) => {
  res.json({ plan: null, schedule: [] });
});

const server = http.createServer(app);

const wss = new WebSocketServer({ server });
const clients = new Set();

wss.on('connection', (ws) => {
  clients.add(ws);
  ws.on('close', () => clients.delete(ws));

  ws.send(JSON.stringify({
    type: 'state',
    nowPlaying: null,
    isSpeaking: false,
    queue: []
  }));
});

app.locals.broadcast = (data) => {
  const msg = JSON.stringify(data);
  for (const client of clients) {
    if (client.readyState === 1) client.send(msg);
  }
};

app.locals.clients = clients;

if (require.main === module) {
  server.listen(port, () => {
    console.log(`Claudio server on http://localhost:${port}`);
  });
}

module.exports = server;
