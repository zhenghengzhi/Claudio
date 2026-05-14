const fetch = require('node-fetch');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const CACHE_DIR = path.join(__dirname, '../cache/music');
const NCM_BASE = process.env.NCM_API_BASE || 'http://localhost:3000';

// Shared cookie jar for logged-in sessions
let cookie = '';

function setCookie(c) { cookie = c; }
function getCookie() { return cookie; }

async function ncmFetch(endpoint, options = {}) {
  const url = `${NCM_BASE}${endpoint}`;
  const headers = { ...options.headers };
  if (cookie) {
    headers.Cookie = cookie;
  }

  try {
    const res = await fetch(url, { ...options, headers, timeout: 10000 });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

async function searchSong(keyword) {
  const data = await ncmFetch(
    `/search?keywords=${encodeURIComponent(keyword)}&limit=1`
  );
  if (!data?.result?.songs?.length) return null;
  const song = data.result.songs[0];
  return {
    id: song.id,
    name: song.name,
    artist: song.artists?.[0]?.name || '未知'
  };
}

async function getSongUrl(id) {
  const data = await ncmFetch(`/song/url?id=${id}`);
  if (!data?.data?.[0]?.url) return null;
  return data.data[0].url;
}

async function downloadAndCache(song) {
  const url = await getSongUrl(song.id);
  if (!url) return null;

  const hash = crypto.createHash('md5').update(String(song.id)).digest('hex');
  const filename = `${hash}.mp3`;
  const filepath = path.join(CACHE_DIR, filename);

  try {
    await fs.promises.access(filepath);
    return `/cache/music/${filename}`;
  } catch {
    // Download
  }

  try {
    const res = await fetch(url, { timeout: 30000 });
    if (!res.ok) return null;
    const buffer = await res.buffer();
    await fs.promises.mkdir(CACHE_DIR, { recursive: true });
    await fs.promises.writeFile(filepath, buffer);
    return `/cache/music/${filename}`;
  } catch {
    return null;
  }
}

module.exports = { searchSong, getSongUrl, downloadAndCache, setCookie, getCookie, ncmFetch };
