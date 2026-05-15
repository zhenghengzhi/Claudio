// ── WebSocket ──
let ws;
let currentSong = null;
const audioEl = new Audio();

function connectWS() {
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(`${protocol}//${location.host}/stream`);

  ws.onopen = () => {
    document.getElementById('connection-status').innerHTML = '● 已连接';
    document.getElementById('connection-status').style.color = '#1db954';
  };

  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    handleMessage(data);
  };

  ws.onclose = () => {
    document.getElementById('connection-status').innerHTML = '● 重连中...';
    document.getElementById('connection-status').style.color = '#f55';
    setTimeout(connectWS, 3000);
  };

  ws.onerror = () => {
    document.getElementById('connection-status').style.color = '#f55';
  };
}

function handleMessage(data) {
  switch (data.type) {
    case 'state':
      if (data.nowPlaying) {
        currentSong = data.nowPlaying;
        document.getElementById('song-name').textContent =
          `${data.nowPlaying.name} — ${data.nowPlaying.artist}`;
      }
      break;

    case 'play':
      currentSong = data.song;
      document.getElementById('song-name').textContent =
        `${data.song.name} — ${data.song.artist}`;
      document.getElementById('song-reason').textContent = data.reason || '';
      document.getElementById('album-art').textContent = '🎶';
      document.getElementById('play-btn').textContent = '⏸';

      audioEl.src = data.song.url;
      audioEl.play().catch(() => {});

      audioEl.onended = () => {
        document.getElementById('play-btn').textContent = '▶';
        sendSignal('completed');
      };

      audioEl.ontimeupdate = () => {
        if (audioEl.duration) {
          const pct = (audioEl.currentTime / audioEl.duration) * 100;
          document.getElementById('progress-bar').style.width = pct + '%';
        }
      };
      break;

    case 'say':
      document.getElementById('tts-text').textContent = data.text;

      if (data.audioUrl) {
        const ttsAudio = new Audio(data.audioUrl);
        ttsAudio.play().catch(() => {
          degradeTTS(data.text);
        });
      } else {
        degradeTTS(data.text);
      }
      break;

    case 'queue':
      // Queue display — reserved for future
      break;
  }
}

function degradeTTS(text) {
  if ('speechSynthesis' in window) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN';
    u.rate = 0.9;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }
}

// ── Chat ──

async function sendChat() {
  const input = document.getElementById('msg-input');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';

  try {
    await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
  } catch (e) {
    document.getElementById('tts-text').textContent = '发送失败：' + e.message;
  }
}

function quickChat(phrase) {
  document.getElementById('msg-input').value = phrase;
  sendChat();
}

// ── Signals ──

async function sendSignal(type) {
  if (!currentSong) return;

  try {
    await fetch('/api/signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, song: currentSong, style: null })
    });
  } catch (e) {
    console.error('Signal error:', e);
  }
}

async function sendLike() {
  if (!currentSong) return;

  try {
    await fetch('/api/signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'user_love', song: currentSong, style: null })
    });
    document.getElementById('album-art').textContent = '❤️';
    setTimeout(() => {
      if (document.getElementById('album-art').textContent === '❤️') {
        document.getElementById('album-art').textContent = '🎶';
      }
    }, 1500);
  } catch (e) {
    console.error('Like error:', e);
  }
}

// ── Player controls ──

function togglePlay() {
  if (audioEl.paused) {
    audioEl.play().catch(() => {});
    document.getElementById('play-btn').textContent = '⏸';
  } else {
    audioEl.pause();
    document.getElementById('play-btn').textContent = '▶';
  }
}

// ── View switching ──

function switchView(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.tabs button').forEach(b => b.classList.remove('active'));

  document.getElementById(`${view}-view`).classList.add('active');
  event.target.classList.add('active');

  if (view === 'profile') loadProfile();
}

async function loadProfile() {
  try {
    const res = await fetch('/api/taste');
    const taste = await res.json();

    let tags = '';
    const singers = Object.entries(taste.singers || {})
      .sort((a, b) => b[1] - a[1]).slice(0, 10);
    for (const [name, w] of singers) {
      tags += `<span class="tag">${name} ⭐${w}</span>`;
    }
    const styles = Object.entries(taste.styles || {})
      .sort((a, b) => b[1] - a[1]).slice(0, 5);
    for (const [name, w] of styles) {
      tags += `<span class="tag" style="background:#0a2a1a">${name} ${w}</span>`;
    }
    document.getElementById('taste-tags').innerHTML =
      tags || '暂无数据，导入网易云数据或听歌积累';

    // Recent history
    const histRes = await fetch('/api/taste');
    // history is served via the taste endpoint for now — simplified
    document.getElementById('history-list').innerHTML =
      '<div class="history-item"><span>导入数据后显示播放历史</span></div>';
  } catch (e) {
    console.error('Profile error:', e);
  }
}

// ── NCM Import ──

async function startNCMImport() {
  const status = document.getElementById('import-status');
  status.textContent = '正在连接网易云...';

  try {
    const keyRes = await fetch('/api/ncm/login/qr/key', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}'
    });
    const keyData = await keyRes.json();

    if (!keyData.unikey) {
      status.textContent = '无法连接网易云 API，请确认服务已启动';
      return;
    }

    const qrRes = await fetch('/api/ncm/login/qr/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: keyData.unikey })
    });
    const qrData = await qrRes.json();

    if (qrData.qrimg) {
      status.innerHTML = `<p>请用网易云 App 扫码登录：</p><img src="${qrData.qrimg}" style="width:200px;height:200px">`;
    }

    let scanned = false;
    for (let i = 0; i < 60; i++) {
      await new Promise(r => setTimeout(r, 2000));
      const checkRes = await fetch('/api/ncm/login/qr/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: keyData.unikey })
      });
      const checkData = await checkRes.json();

      if (checkData.code === 803) {
        scanned = true;
        status.textContent = '已授权，正在导入数据...';

        const uid = prompt('请输入你的网易云用户 ID（在网易云 App "我的" 页面可找到）：');
        if (uid) {
          const importRes = await fetch('/api/ncm/import', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ uid })
          });
          const importData = await importRes.json();
          if (importData.ok) {
            status.textContent = `导入成功！已拉取 ${importData.imported} 条播放记录`;
          } else {
            status.textContent = '导入失败：' + (importData.error || '未知错误');
          }
        }
        break;
      } else if (checkData.code === 800) {
        status.textContent = '二维码已过期，请重试';
        break;
      }
    }
    if (!scanned) {
      status.textContent = '等待超时，请重试';
    }
  } catch (e) {
    status.textContent = '导入出错：' + e.message;
  }
}

// ── Init ──
connectWS();
