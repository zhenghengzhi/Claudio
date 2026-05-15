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

// ── Auth ──

async function generateQRKey() {
  const data = await ncmFetch(`/login/qr/key?timestamp=${Date.now()}`);
  if (!data?.data?.unikey) return null;
  return data.data;
}

async function generateQR(key) {
  const data = await ncmFetch(
    `/login/qr/create?key=${key}&qrimg=true&timestamp=${Date.now()}`
  );
  if (!data?.data) return null;
  return data.data;
}

async function checkQRStatus(key) {
  return ncmFetch(`/login/qr/check?key=${key}&timestamp=${Date.now()}`);
}

async function cellphoneLogin(phone, password) {
  const data = await ncmFetch(
    `/login/cellphone?phone=${phone}&password=${password}`
  );
  if (data?.code === 200) {
    // Cookie is persisted by ncmFetch if the API sets it
  }
  return data;
}

// ── Data Import ──

async function importUserData(uid) {
  const results = { records: [], liked: [], playlists: [] };

  try {
    const [recordRes, likedRes, playlistRes] = await Promise.all([
      ncmFetch(`/user/record?uid=${uid}&type=0`),
      ncmFetch(`/likelist?uid=${uid}`),
      ncmFetch(`/user/playlist?uid=${uid}`)
    ]);

    if (recordRes?.weekData) {
      results.records = recordRes.weekData.map(r => ({
        name: r.song?.name,
        artist: r.song?.ar?.[0]?.name,
        time: new Date(r.playTime).toISOString(),
        playCount: r.playCount
      }));
    }

    if (likedRes?.ids) {
      const ids = likedRes.ids.slice(0, 50);
      const detail = await ncmFetch(`/song/detail?ids=${ids.join(',')}`);
      if (detail?.songs) {
        results.liked = detail.songs.map(s => ({
          id: s.id,
          name: s.name,
          artist: s.ar?.[0]?.name
        }));
      }
    }

    if (playlistRes?.playlist) {
      results.playlists = playlistRes.playlist.map(p => ({
        id: p.id,
        name: p.name,
        trackCount: p.trackCount
      }));
    }
  } catch {
    // Partial results are OK
  }

  return results;
}

// ── Like Sync ──

async function likeSong(songId, like = true) {
  const data = await ncmFetch(
    `/like?id=${songId}&like=${like}&timestamp=${Date.now()}`
  );
  return data;
}

module.exports = {
  searchSong, getSongUrl, downloadAndCache,
  setCookie, getCookie, ncmFetch,
  generateQRKey, generateQR, checkQRStatus, cellphoneLogin,
  importUserData, likeSong
};
