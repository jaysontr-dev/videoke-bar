// Wires the room, voice, player and scene together.
import { createHost, createGuest, peerJsTransport } from './net.js';
import { loadLibrary, loadSong } from './library.js';
import { Player, elapsedMs } from './player.js';
import { Voice, wantsMic } from './voice.js';
import { Scene, machineScore } from './scene.js';

const $ = id => document.getElementById(id);
const COLORS = ['#E0453A', '#FFC65C', '#5CD1FF', '#7BE36F', '#C77DFF', '#FF8FB1', '#F4F1F8', '#2EC4B6'];
const roomFromHash = () => new URLSearchParams(location.hash.slice(1)).get('room');

const app = {
  role: null, // 'host' | 'guest'
  peer: null,
  host: null,
  guest: null,
  myId: null,
  room: null,
  offset: 0,
  songs: [],
  songsById: new Map(),
  ctx: null,
  player: null,
  voice: null,
  loaded: null, // { key, songId, lines, durationMs }
  loadingKey: null,
  pending: null, // { key, durationMs } once the song file is read
  waitingMic: false,
  error: null,
  score: null,
  scoreUntil: 0,
  endTimer: null,
};

window.__videoke = app; // for debugging in the browser console

// ---------- Lobby ----------
const joining = roomFromHash();
let color = COLORS[Math.floor(Math.random() * COLORS.length)];
$('name').value = localStorage.getItem('vk-name') || '';
if (joining) {
  $('lobbyTitle').textContent = 'Join the videoke room';
  $('lobbyText').textContent = 'Pick a name and come in. You can sing once you pick a song.';
  $('go').textContent = 'Join the room';
}
for (const c of COLORS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.style.background = c;
  b.setAttribute('aria-label', 'Shirt color ' + c);
  b.setAttribute('aria-pressed', String(c === color));
  b.onclick = () => {
    color = c;
    for (const x of $('colors').children) x.setAttribute('aria-pressed', String(x === b));
  };
  $('colors').append(b);
}

$('lobbyForm').addEventListener('submit', async e => {
  e.preventDefault();
  const name = $('name').value.trim() || 'Guest';
  localStorage.setItem('vk-name', name);
  $('go').disabled = true;
  $('lobbyError').textContent = '';
  try {
    await start({ name, color });
    $('lobby').hidden = true;
  } catch (err) {
    $('lobbyError').textContent = err.message || String(err);
    $('go').disabled = false;
  }
});

// ---------- Startup ----------
async function start(profile) {
  if (!window.Peer) throw new Error("Couldn't load the connection library. Check your internet and reload.");
  // Audio must start from a click (browser autoplay rules).
  app.ctx = new (window.AudioContext || window.webkitAudioContext)();
  await app.ctx.resume();
  app.player = new Player(app.ctx);

  app.songs = await loadLibrary().catch(() => []);
  app.songsById = new Map(app.songs.map(s => [s.id, s]));
  renderSongbook();

  app.peer = await openPeer();
  app.myId = app.peer.id;
  app.voice = new Voice(app.peer, app.ctx);
  const transport = peerJsTransport(app.peer);

  if (joining) {
    app.role = 'guest';
    app.guest = createGuest(transport, joining, profile);
    await new Promise((resolve, reject) => {
      const fail = setTimeout(() => reject(new Error("Couldn't reach that room. The host may have closed it.")), 15000);
      app.peer.on('error', err => {
        if (err.type === 'peer-unavailable') { clearTimeout(fail); reject(new Error("That room doesn't exist anymore. Ask for a new invite link.")); }
      });
      app.guest.onRoom((room, offset) => {
        clearTimeout(fail);
        app.offset = offset;
        onRoom(room);
        resolve();
      });
    });
    const ping = setInterval(() => app.guest.ping(), 4000);
    window.addEventListener('beforeunload', () => app.guest.leave());
    app.guest.onClosed(reason => {
      clearInterval(ping);
      app.player.stop();
      app.voice.setSinging(false);
      app.room = null;
      app.loaded = null;
      status(reason + ' Reload the page to start your own room.');
      renderPanel();
    });
  } else {
    app.role = 'host';
    app.host = createHost(transport, profile);
    app.host.onRoom(onRoom);
    onRoom(app.host.room);
    history.replaceState(null, '', '#room=' + app.myId);
    $('invite').hidden = false;
    status('Your room is open. Copy the invite link and send it to your friends.');
    window.addEventListener('beforeunload', () => app.host.close());
    setInterval(() => app.host.checkAlive(15000), 5000);
  }
  $('invite').hidden = false;
}

function openPeer() {
  return new Promise((resolve, reject) => {
    // Optional own PeerServer: ?server=host:port (defaults to the free public PeerJS server).
    const custom = new URLSearchParams(location.search).get('server');
    let opts = { debug: 0 };
    if (custom) {
      const [host, port] = custom.split(':');
      opts = { ...opts, host, port: Number(port) || (location.protocol === 'https:' ? 443 : 80), path: '/', secure: location.protocol === 'https:' };
    }
    const peer = new window.Peer(opts);
    const t = setTimeout(() => reject(new Error("Couldn't connect to the room server. Check your internet and try again.")), 15000);
    peer.on('open', () => { clearTimeout(t); resolve(peer); });
    peer.on('error', err => {
      if (err.type === 'peer-unavailable') return; // handled by the join flow
      clearTimeout(t);
      reject(new Error('Connection problem: ' + (err.message || err.type)));
    });
    peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
  });
}

// ---------- Room updates ----------
function onRoom(room) {
  const prev = app.room;
  app.room = room;

  // Show the machine score when a turn ends.
  const was = prev?.current;
  if (was && (!room.current || room.current.startedAt !== was.startedAt)) {
    const singer = prev.users.find(u => u.id === was.singerId);
    app.score = { value: machineScore(was.singerId, was.startedAt), name: singer ? singer.name : 'Singer' };
    app.scoreUntil = performance.now() + 4500;
  }

  app.voice.sync(room.users.map(u => u.id));
  syncTurn();
  renderPanel();

  if (app.role === 'host') scheduleEnd();
}

async function syncTurn() {
  const cur = app.room?.current;
  const mine = wantsMic(app.room, app.myId);
  app.voice.setSinging(mine);

  if (!cur) {
    app.player.stop();
    app.loaded = null;
    app.error = null;
    app.waitingMic = false;
    app.loadingKey = null; // a song still loading must not start playing after its turn ended
    return;
  }
  const key = cur.songId + '@' + cur.startedAt;
  if (app.loaded?.key === key || app.loadingKey === key) return;

  app.player.stop();
  app.loaded = null;
  app.error = null;
  app.waitingMic = false;
  app.loadingKey = key;
  app.pending = null;
  const stale = () => app.loadingKey !== key; // the turn changed while we were waiting

  try {
    const song = app.songsById.get(cur.songId);
    if (!song) throw new Error("This song isn't in your songbook");
    const data = await loadSong(song);
    if (stale()) return;
    app.pending = { key, durationMs: data.durationMs };
    if (app.role === 'host') scheduleEnd(); // the room moves on even if nobody here can play it

    if (mine) {
      app.waitingMic = true;
      renderPanel();
      const r = await app.voice.ensureMic();
      app.waitingMic = false;
      if (stale()) return;
      if (r === 'denied') {
        status("Your mic is blocked, so we skipped your turn. Allow the microphone (the icon in the address bar), then pick a song again.");
        sendAction({ type: 'skip', startedAt: cur.startedAt });
        return;
      }
      app.voice.setSinging(wantsMic(app.room, app.myId));
      renderPanel();
    }

    const prepared = await app.player.prepare(data.midi);
    if (stale()) return;
    app.player.use(prepared);
    app.loaded = { key, songId: cur.songId, lines: data.lines, durationMs: data.durationMs };
    app.player.playFrom(elapsedMs(cur.startedAt, Date.now(), app.offset));
  } catch (err) {
    if (stale()) return;
    app.error = err.message;
    status(err.message);
    if (app.role === 'host') scheduleEnd();
  } finally {
    if (app.loadingKey === key) app.loadingKey = null;
  }
}

/** Host only: move to the next song when the current one finishes. */
function scheduleEnd() {
  clearTimeout(app.endTimer);
  const cur = app.room?.current;
  if (!cur) return;
  const key = cur.songId + '@' + cur.startedAt;
  const dur = app.loaded?.key === key ? app.loaded.durationMs : app.pending?.key === key ? app.pending.durationMs : null;
  // If the host can't load the song, don't hang the room: give it 10 seconds, then move on.
  const remaining = dur != null ? dur + 1500 - (Date.now() - cur.startedAt) : app.error ? 10000 : null;
  if (remaining == null) return;
  const startedAt = cur.startedAt;
  app.endTimer = setTimeout(() => {
    if (app.room?.current?.startedAt === startedAt) app.host.dispatch({ type: 'next' });
  }, Math.max(0, remaining));
}

function sendAction(action) {
  if (app.role === 'host') app.host.dispatch(action);
  else if (app.guest) app.guest.send(action);
}

// ---------- Panel ----------
function status(text) { $('status').textContent = text; }

function renderSongbook() {
  const q = $('search').value.trim().toLowerCase();
  const list = $('songs');
  list.textContent = '';
  const shown = app.songs.filter(s => !q || (s.title + ' ' + s.artist).toLowerCase().includes(q));
  if (!app.songs.length) list.innerHTML = '<li class="empty">No songs found. Add some to the songs folder.</li>';
  else if (!shown.length) list.innerHTML = '<li class="empty">No song matches that search.</li>';
  for (const s of shown) {
    const li = document.createElement('li');
    const info = document.createElement('div');
    info.textContent = s.title;
    const small = document.createElement('small');
    small.textContent = s.artist;
    info.append(small);
    const b = document.createElement('button');
    b.className = 'btn';
    b.textContent = 'Sing';
    b.disabled = !app.room;
    b.onclick = () => {
      sendAction({ type: 'enqueue', songId: s.id });
      status(`Added ${s.title} to the queue.`);
    };
    li.append(info, b);
    list.append(li);
  }
}
$('search').addEventListener('input', renderSongbook);

function renderPanel() {
  renderSongbook();
  const room = app.room;
  const q = $('queue');
  q.textContent = '';
  const name = id => room?.users.find(u => u.id === id)?.name || '?';
  const title = id => app.songsById.get(id)?.title || id;
  if (room?.current) {
    const li = document.createElement('li');
    li.className = 'now';
    li.textContent = `Now: ${title(room.current.songId)}`;
    const small = document.createElement('small');
    small.textContent = name(room.current.singerId);
    li.append(small);
    q.append(li);
  }
  for (const item of room?.queue || []) {
    const li = document.createElement('li');
    li.textContent = title(item.songId);
    const small = document.createElement('small');
    small.textContent = name(item.requestedBy);
    li.append(small);
    q.append(li);
  }
  if (!q.children.length) q.innerHTML = '<li class="empty">Nobody is up yet. Pick a song to start.</li>';

  const mine = wantsMic(room, app.myId);
  $('micBox').hidden = !(mine || (app.role === 'host' && room?.current));
  $('micText').textContent = mine
    ? (app.waitingMic ? 'Allow the microphone to start singing.' : "You're up. Sing!")
    : `${name(room?.current?.singerId)} is singing.`;
  $('skip').textContent = mine ? 'End my turn' : 'Skip this song';
}

$('skip').onclick = () => app.room?.current && sendAction({ type: 'skip', startedAt: app.room.current.startedAt });
$('invite').onclick = async () => {
  const link = location.origin + location.pathname + location.search + '#room=' + (app.role === 'host' ? app.myId : joining);
  try {
    await navigator.clipboard.writeText(link);
    status('Invite link copied. Paste it to your friends.');
  } catch {
    prompt('Copy this invite link:', link);
  }
};
$('musicVol').oninput = e => app.player && app.player.setVolume(Number(e.target.value));
$('voiceVol').oninput = e => app.voice && (app.voice.out.gain.value = Number(e.target.value));

// ---------- Render loop ----------
const scene = new Scene($('scene'));
addEventListener('resize', () => scene.resize());
document.fonts?.ready.then(() => scene.resize());

function frame(t) {
  const room = app.room;
  const cur = room?.current;
  const loaded = cur && app.loaded && app.loaded.key === cur.songId + '@' + cur.startedAt ? app.loaded : null;
  if (app.score && performance.now() > app.scoreUntil) app.score = null;

  const levels = new Map();
  if (cur && app.voice) {
    levels.set(cur.singerId, cur.singerId === app.myId ? app.voice.level() : app.voice.remoteLevel(cur.singerId));
  }
  if (wantsMic(room, app.myId)) $('micMeter').style.width = Math.round((levels.get(app.myId) || 0) * 100) + '%';

  scene.render({
    room,
    songsById: app.songsById,
    posMs: loaded ? app.player.positionMs() : 0,
    lines: loaded ? loaded.lines : [],
    durationMs: loaded ? loaded.durationMs : 0,
    myId: app.myId,
    levels,
    score: app.score && !loaded ? app.score : app.score && (loaded && app.player.positionMs() < 3000) ? app.score : null,
    loading: !!cur && !loaded && !app.error,
    loadingText: app.waitingMic ? 'Allow your microphone to start' : 'Loading the song…',
    error: app.error,
    t,
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
