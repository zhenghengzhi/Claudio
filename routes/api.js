const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const context = require('../modules/context');
const claude = require('../modules/claude');
const tts = require('../modules/tts');
const ncm = require('../modules/ncm');
const player = require('../modules/player');

// GET /api/noc — current state
router.get('/noc', (req, res) => {
  res.json(player.getState());
});

// GET /api/taste — current taste profile
router.get('/taste', (req, res) => {
  try {
    const taste = JSON.parse(
      fs.readFileSync(path.join(__dirname, '../user/taste.json'), 'utf-8')
    );
    res.json(taste);
  } catch {
    res.json({ singers: {}, styles: {}, moods: {} });
  }
});

// GET /api/plan/today — today's plan placeholder
router.get('/plan/today', (req, res) => {
  res.json({ plan: null, schedule: [] });
});

// POST /api/chat — user types to DJ
router.post('/chat', async (req, res) => {
  const { text } = req.body;
  if (!text) return res.status(400).json({ error: 'text required' });

  const broadcast = req.app.locals.broadcast;

  try {
    const prompt = await context.buildPrompt(text);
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

    if (result.sequence?.length) {
      const queue = [];
      for (const item of result.sequence) {
        const s = await ncm.searchSong(item);
        if (s) queue.push(s);
      }
      if (queue.length) {
        broadcast({
          type: 'queue',
          songs: queue.map(s => ({ name: s.name, artist: s.artist }))
        });
      }
    }

    res.json(result);
  } catch (err) {
    console.error('Chat error:', err);
    res.status(500).json({ error: 'DJ 暂时掉线了...' });
  }
});

// POST /api/ncm/import — import Netease data
router.post('/ncm/import', async (req, res) => {
  const { uid } = req.body;
  if (!uid) return res.status(400).json({ error: 'uid required' });

  try {
    const data = await ncm.importUserData(uid);

    const taste = { singers: {}, styles: {}, moods: {} };
    const historyLines = [];

    for (const song of data.liked) {
      taste.singers[song.artist] = (taste.singers[song.artist] || 0) + 5;
    }

    for (const r of data.records) {
      if (r.artist) {
        taste.singers[r.artist] = (taste.singers[r.artist] || 0) + Math.min(r.playCount || 1, 5);
      }
      historyLines.push(JSON.stringify({
        timestamp: r.time,
        song: { name: r.name, artist: r.artist },
        action: 'imported',
        source: 'netease'
      }));
    }

    fs.writeFileSync(
      path.join(__dirname, '../user/taste.json'),
      JSON.stringify(taste, null, 2)
    );

    if (historyLines.length) {
      fs.appendFileSync(
        path.join(__dirname, '../user/history.jsonl'),
        historyLines.join('\n') + '\n'
      );
    }

    // Guess routines from record timestamps
    const routines = {
      weekday: { morning: [], afternoon: [], evening: [] },
      weekend: { morning: [], afternoon: [], evening: [] }
    };
    const slotStyles = {};
    for (const r of data.records) {
      if (!r.time) continue;
      const d = new Date(r.time);
      const isWeekend = d.getDay() === 0 || d.getDay() === 6;
      const dayType = isWeekend ? 'weekend' : 'weekday';
      const hour = d.getHours();
      let slot;
      if (hour >= 5 && hour < 12) slot = 'morning';
      else if (hour >= 12 && hour < 18) slot = 'afternoon';
      else slot = 'evening';

      const key = `${dayType}.${slot}`;
      if (!slotStyles[key]) slotStyles[key] = {};
      if (r.artist) {
        slotStyles[key][r.artist] = (slotStyles[key][r.artist] || 0) + 1;
      }
    }

    for (const [key, counts] of Object.entries(slotStyles)) {
      const [dayType, slot] = key.split('.');
      const top = Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(e => e[0]);
      routines[dayType][slot] = top;
    }

    fs.writeFileSync(
      path.join(__dirname, '../user/routines.json'),
      JSON.stringify(routines, null, 2)
    );

    res.json({ imported: data.records.length, ok: true });
  } catch (err) {
    console.error('Import error:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/ncm/login/qr/key — get QR login key
router.post('/ncm/login/qr/key', async (req, res) => {
  const data = await ncm.generateQRKey();
  if (!data) return res.status(502).json({ error: 'NCM API unavailable' });
  res.json(data);
});

// POST /api/ncm/login/qr/create — get QR image
router.post('/ncm/login/qr/create', async (req, res) => {
  const { key } = req.body;
  const data = await ncm.generateQR(key);
  if (!data) return res.status(502).json({ error: 'NCM API unavailable' });
  res.json(data);
});

// POST /api/ncm/login/qr/check — poll QR status
router.post('/ncm/login/qr/check', async (req, res) => {
  const { key } = req.body;
  const data = await ncm.checkQRStatus(key);
  res.json(data || { code: -1 });
});

// POST /api/ncm/login/cellphone — phone login
router.post('/ncm/login/cellphone', async (req, res) => {
  const { phone, password } = req.body;
  const data = await ncm.cellphoneLogin(phone, password);
  if (data?.code === 200) {
    res.json({ ok: true, account: data.account, profile: data.profile });
  } else {
    res.status(401).json({ ok: false, message: data?.message || '登录失败' });
  }
});

// POST /api/signal — learning signal from PWA
router.post('/signal', async (req, res) => {
  const { type, song, style } = req.body;
  await player.handleSignal(type, song, style, req.app.locals.broadcast);
  res.json({ ok: true });
});

// POST /api/trigger — manual scheduler trigger
router.post('/trigger', async (req, res) => {
  const broadcast = req.app.locals.broadcast;

  try {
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

    res.json(result);
  } catch (err) {
    console.error('Trigger error:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
