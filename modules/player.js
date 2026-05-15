const fs = require('fs');
const path = require('path');
const ncm = require('./ncm');

const TASTE_PATH = path.join(__dirname, '../user/taste.json');
const HISTORY_PATH = path.join(__dirname, '../user/history.jsonl');

// ── State ──
let state = {
  nowPlaying: null,
  isSpeaking: false,
  queue: [],
  currentSongStyle: null
};

function getState() { return { ...state }; }

function setNowPlaying(song, style = null) {
  state.nowPlaying = song;
  state.currentSongStyle = style;
}

// ── Taste update ──

function updateTaste(singer, style, delta, mood = null) {
  const taste = JSON.parse(fs.readFileSync(TASTE_PATH, 'utf-8') || '{}');

  taste.singers = taste.singers || {};
  taste.styles = taste.styles || {};
  taste.moods = taste.moods || {};

  if (singer) taste.singers[singer] = (taste.singers[singer] || 0) + delta;
  if (style) taste.styles[style] = (taste.styles[style] || 0) + delta;
  if (mood) taste.moods[mood] = (taste.moods[mood] || 0) + delta;

  // Clamp to [0, 100]
  for (const key of ['singers', 'styles', 'moods']) {
    for (const k in taste[key]) {
      taste[key][k] = Math.max(0, Math.min(100, taste[key][k]));
    }
  }

  fs.writeFileSync(TASTE_PATH, JSON.stringify(taste, null, 2));
}

// ── History ──

function recordPlay(song, action) {
  const entry = JSON.stringify({
    timestamp: new Date().toISOString(),
    song: { name: song.name, artist: song.artist },
    action,
    source: 'claudio'
  }) + '\n';
  fs.appendFileSync(HISTORY_PATH, entry);
}

// ── Learning signals ──

const pendingLikes = [];

async function handleSignal(type, song, style = null, broadcast = () => {}) {
  switch (type) {
    case 'completed':
      updateTaste(song.artist, style, 1);
      recordPlay(song, 'completed');
      if (song.id) {
        const ok = await ncm.likeSong(song.id, true);
        if (!ok) {
          pendingLikes.push({ songId: song.id, timestamp: Date.now() });
        }
      }
      break;

    case 'skipped':
      updateTaste(null, style, -1);
      recordPlay(song, 'skipped');
      state.nowPlaying = null;
      broadcast({
        type: 'queue',
        songs: state.queue.map(s => ({ name: s.name, artist: s.artist }))
      });
      break;

    case 'user_love':
      updateTaste(song.artist, style, 5);
      recordPlay(song, 'loved');
      if (song.id) await ncm.likeSong(song.id, true);
      break;

    case 'user_hate':
      updateTaste(null, style, -2);
      recordPlay(song, 'hated');
      break;

    case 'recommendation_accepted':
      updateTaste(song.artist, style, 1);
      break;

    case 'recommendation_skipped':
      updateTaste(null, style, -1);
      break;
  }
}

// ── Pending like retry ──

async function retryPendingLikes() {
  while (pendingLikes.length > 0) {
    const item = pendingLikes[0];
    const ok = await ncm.likeSong(item.songId, true);
    if (ok) {
      pendingLikes.shift();
    } else {
      break;
    }
  }
}

module.exports = {
  getState, setNowPlaying,
  updateTaste, recordPlay,
  handleSignal, retryPendingLikes
};
