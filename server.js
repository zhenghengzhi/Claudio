require('dotenv').config();
const express = require('express');
const { WebSocketServer } = require('ws');
const path = require('path');
const http = require('http');
const apiRouter = require('./routes/api');
const { initScheduler } = require('./modules/scheduler');
const player = require('./modules/player');
const context = require('./modules/context');
const claude = require('./modules/claude');
const tts = require('./modules/tts');
const ncm = require('./modules/ncm');

const app = express();
const port = process.env.PORT || 8080;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/cache/music', express.static(path.join(__dirname, 'cache/music')));
app.use('/cache/tts', express.static(path.join(__dirname, 'cache/tts')));
app.use('/api', apiRouter);

const server = http.createServer(app);

const wss = new WebSocketServer({ server });
const clients = new Set();

wss.on('connection', (ws) => {
  clients.add(ws);
  ws.on('close', () => clients.delete(ws));

  const state = player.getState();
  ws.send(JSON.stringify({
    type: 'state',
    nowPlaying: state.nowPlaying,
    isSpeaking: state.isSpeaking,
    queue: state.queue
  }));
});

app.locals.broadcast = (data) => {
  const msg = JSON.stringify(data);
  for (const client of clients) {
    if (client.readyState === 1) client.send(msg);
  }
};

app.locals.clients = clients;

// Shared trigger logic used by both scheduler and manual trigger
async function triggerRadio() {
  const broadcast = app.locals.broadcast;
  const prompt = await context.buildPrompt();
  const result = await claude.ask(prompt);

  if (result.say) {
    const audioUrl = await tts.synthesize(result.say);
    broadcast({ type: 'say', text: result.say, audioUrl });
  }

  if (result.play) {
    const song = await ncm.searchSong(result.play);
    if (song) {
      const localUrl = await ncm.downloadAndCache(song);
      if (localUrl) {
        player.setNowPlaying(song, null);
        broadcast({
          type: 'play',
          song: { name: song.name, artist: song.artist, url: localUrl },
          reason: result.reason
        });
      }
    }
  }
}

initScheduler({
  onMorningPlan: () => triggerRadio(),
  onMorningRadio: () => triggerRadio(),
  onHourlyCheck: async () => {
    console.log('[Scheduler] Hourly check — running');
    try { await player.retryPendingLikes(); } catch { /* ignore */ }
  }
});

if (require.main === module) {
  server.listen(port, () => {
    console.log(`Claudio server on http://localhost:${port}`);
  });
}

module.exports = server;
