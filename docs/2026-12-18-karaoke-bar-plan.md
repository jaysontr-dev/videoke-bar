# Karaoke Bar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A shareable-link web karaoke bar: friends join a room, the current singer's mic is heard by all, and a TV screen plays Tagalog MIDI songs with highlighted lyrics.

**Architecture:** Plain ES modules, no build step. Pure logic (room state, lyric parsing, song clock) is unit-tested with Node's built-in test runner. Browser-only parts (PeerJS networking, mic/reverb, MIDI audio, canvas scene) are thin wrappers over those modules. The host holds authoritative room state and broadcasts it; each browser plays the MIDI locally from the host's start timestamp.

**Tech Stack:** HTML, JS ES modules, Canvas 2D, PeerJS (CDN, free public broker), WebAudioFont (CDN, free soundfont player), Web Audio API, `node --test` (zero dependencies).

**Spec:** `docs/2026-12-18-karaoke-bar-design.md`

## Global Constraints

- Free, unlimited tools and hosting only; no paid services.
- No build step; project root is `E:\Development\Games\karaoke-bar`.
- Join by link only: `<site-url>#room=<hostPeerId>`; no accounts.
- Only the current singer's mic is transmitted; all others muted.
- Room size target: 6-8 people.
- No copyrighted songs bundled; only public-domain ("Bahay Kubo", "Sitsiritsit").
- HTTPS hosting required (browser mic access).

## Review Focus

- Guest joins mid-song: music and lyrics start at the correct elapsed position, not from zero.
- Singer disconnects or leaves mid-song: queue advances to the next song; room doesn't hang.
- Singer denies mic permission: they are skipped with a visible message; the song still plays for others.
- Song has no lyrics (plain `.mid`, no side file): TV shows title and "no lyrics"; playback still works.
- Host closes the tab: guests see "room closed" instead of a frozen screen.
- Browser autoplay block: audio only starts after the user clicks Join/Create; no silent failure.

---

### Task 1: Project scaffold and room state

**Files:**
- Create: `package.json` (`"type":"module"`, script `"test":"node --test tests/"`), `src/state.js`, `tests/state.test.js`
- Run `git init` in the project root.

**Interfaces:**
- Produces: `createRoom(): Room`, `reduce(room: Room, action: Action, now: number): Room`.
  - `Room = { users: {id, name, color}[], queue: {songId, requestedBy}[], current: null | {songId, singerId, startedAt}, hostId: string }`
  - Actions: `{type:'join', id, name, color}`, `{type:'leave', id}`, `{type:'enqueue', songId, by}`, `{type:'next'}`, `{type:'skip', by}`.

- [ ] **Step 1: Write failing tests** in `tests/state.test.js`:
  - `enqueue on empty room starts the song immediately with requester as singer and startedAt === now`
  - `enqueue while a song plays appends to the queue; current unchanged`
  - `next pops the queue into current with startedAt === now; empty queue sets current to null`
  - `leave by the current singer advances to next song`
  - `leave by a user with queued songs removes those queue entries`
  - `same song enqueued twice by two users yields two entries`
  - `skip only works for the current singer or the host`
- [ ] **Step 2: Run** `npm test`; Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `reduce` as a pure function (never mutate its input).
- [ ] **Step 4: Run** `npm test`; Expected: all PASS.
- [ ] **Step 5: Commit** `git add . && git commit -m "scaffold and room state"`

### Task 2: Lyric parsing and line lookup

**Files:**
- Create: `src/lyrics.js`, `tests/lyrics.test.js`

**Interfaces:**
- Produces: `parseLrc(text: string): Line[]`, `parsePlain(text: string, durationMs: number): Line[]`, `parseKar(bytes: Uint8Array): Line[]`, `lineAt(lines: Line[], elapsedMs: number): {index: number, current: string, next: string}`
  - `Line = { timeMs: number, text: string }`

- [ ] **Step 1: Write failing tests**:
  - `parseLrc reads "[00:12.50]Hello" as {timeMs:12500,text:"Hello"}`
  - `parseLrc ignores metadata tags like [ti:...] and blank lines`
  - `parsePlain spreads N lines evenly across durationMs`
  - `parseKar extracts lyric meta events (0x05) with tempo-correct ms times from a tiny hand-built MIDI byte array`
  - `lineAt before first line returns index -1 and next = first line`
  - `lineAt after last line returns index = last and next = ""`
  - `parseKar on a MIDI with no lyric events returns []`
- [ ] **Step 2: Run**; Expected: FAIL.
- [ ] **Step 3: Implement.** Read the SMF header and track chunks by hand (division ticks, tempo meta 0x51, lyric meta 0x05; ignore KAR `@` header events); convert ticks to ms through the tempo map.
- [ ] **Step 4: Run**; Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "lyrics parsing"`

### Task 3: Song library and public-domain songs

**Files:**
- Create: `songs/index.json`, `tools/make-songs.mjs` (writes `songs/bahay-kubo.mid`, `songs/sitsiritsit.mid` plus matching `.lrc`), `src/library.js`, `tests/library.test.js`
- Document in `README.md`: how to drop in your own `.mid`/`.kar` and add an entry to `songs/index.json`.

**Interfaces:**
- Produces: `loadLibrary(fetchFn: (url)=>Promise<Response>): Promise<Song[]>`, `loadSong(song: Song, fetchFn): Promise<{midi: ArrayBuffer, lines: Line[], durationMs: number}>`
  - `Song = { id, title, artist, midi: string, lyrics?: string }` (`lyrics` is an `.lrc` or `.txt` path)
- Consumes: `parseLrc`, `parsePlain`, `parseKar` from Task 2.

- [ ] **Step 1: Write failing tests** with a fake `fetchFn`:
  - `loadLibrary returns the songs listed in index.json`
  - `loadSong prefers .lrc side file, then plain .txt, then embedded .kar lyrics`
  - `loadSong returns lines [] when no lyrics exist anywhere`
  - `loadSong rejects with a message naming the song when the midi file 404s`
- [ ] **Step 2: Run**; Expected: FAIL.
- [ ] **Step 3: Implement.** In `make-songs.mjs`, hand-write the two folk melodies as note arrays and emit a minimal SMF file; the user should listen and correct any wrong notes.
- [ ] **Step 4: Run** `npm test` and `node tools/make-songs.mjs`; Expected: tests PASS, two `.mid` files exist.
- [ ] **Step 5: Commit** `git add . && git commit -m "song library"`

### Task 4: Networking (host/guest rooms)

**Files:**
- Create: `src/net.js`, `tests/net.test.js`

**Interfaces:**
- Consumes: `reduce`, `createRoom` from Task 1.
- Produces: `createHost(transport, profile): Host`, `createGuest(transport, hostId, profile): Guest`, and `peerJsTransport(Peer): Transport` for the browser.
  - `Transport = { id: string, listen(onConn), connect(id): Conn, on...}`, where `Conn = { send(msg), onMessage(cb), onClose(cb), peer: string }`.
  - `Host`: `.room` getter, `.onRoom(cb)`, `.dispatch(action)`, `.close()`.
  - `Guest`: `.onRoom(cb)`, `.onClosed(cb)`, `.send(action)`.
  - Messages: guests send actions (host validates `by` = the connection's peer id); host broadcasts `{type:'room', room, now}` to all on every change.

- [ ] **Step 1: Write failing tests** with an in-memory fake transport:
  - `guest join appears in host room and is broadcast to all guests`
  - `guest cannot enqueue as another user (by is overwritten with the real peer id)`
  - `guest disconnect dispatches leave on the host`
  - `host close notifies guests via onClosed`
  - `guest joining mid-song receives current.startedAt unchanged`
- [ ] **Step 2: Run**; Expected: FAIL.
- [ ] **Step 3: Implement** the host/guest logic against the `Transport` interface; the PeerJS adapter wraps `new Peer()`, `peer.on('connection')` and `peer.connect(id)`. Skip tests for the adapter; it is covered by the manual test in Task 8.
- [ ] **Step 4: Run**; Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "room networking"`

### Task 5: Voice (singer mic broadcast)

**Files:**
- Create: `src/voice.js`, `tests/voice.test.js`

**Interfaces:**
- Produces: `wantsMic(room: Room, myId: string): boolean` (pure; true only if `room.current?.singerId === myId`), and the browser class `Voice(peer: PeerJS Peer)` with `.start()` (asks for mic; returns `'ok'|'denied'`), `.setSinging(on: boolean)`, `.callPeers(ids: string[])`, `.onRemoteStream(cb)`.
  - Audio graph on the receive side: `MediaStream -> ConvolverNode (generated impulse, ~1.2s, wet 0.25) + dry -> destination`.

- [ ] **Step 1: Write failing test**: `wantsMic is true only for the singer, false for guests and when current is null`.
- [ ] **Step 2: Run**; Expected: FAIL.
- [ ] **Step 3: Implement** `wantsMic`, then `Voice`: call every peer once at join with a muted-by-default track (`track.enabled=false`); `setSinging` flips `enabled` so no renegotiation is needed. Use echoCancellation, noiseSuppression and autoGainControl constraints. On `denied`, the caller dispatches `skip` and shows a message.
- [ ] **Step 4: Run**; Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "voice"`

### Task 6: MIDI player with synced start

**Files:**
- Create: `src/player.js`, `tests/player.test.js`

**Interfaces:**
- Produces: `elapsedMs(startedAt: number, now: number, clockOffset: number): number` (pure, clamped at 0), `Player(audioCtx)` with `.load(midiBuffer): Promise<void>`, `.playFrom(elapsedMs: number)`, `.stop()`.
- Consumes: the host's `now` field in `room` broadcasts; the guest computes `clockOffset = hostNow - localNow` on receipt.

- [ ] **Step 1: Write failing tests**:
  - `elapsedMs returns now - startedAt adjusted by clockOffset`
  - `elapsedMs never returns a negative value`
- [ ] **Step 2: Run**; Expected: FAIL.
- [ ] **Step 3: Implement** `elapsedMs`, then `Player` on WebAudioFont (`WebAudioFontPlayer` + a free General MIDI instrument set loaded from CDN); schedule notes from `playFrom(elapsed)` onward so late joiners seek rather than restart.
- [ ] **Step 4: Run**; Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "midi player"`

### Task 7: Bar scene and TV screen

**Files:**
- Create: `src/scene.js`, `style.css`, `index.html`

**Interfaces:**
- Consumes: `Room`, `lineAt` and `Song` from earlier tasks.
- Produces: `Scene(canvas)` with `.render({room, songs, elapsedMs, lines, myId})`, and DOM helpers in `index.html`: name field, Create/Join button, queue panel with a song picker, a Skip button, a "copy invite link" button, and a status line for messages such as "mic denied" and "room closed".

- [ ] **Step 1: Implement** a 2D bar: back wall with a TV (current line large, next line dim, a progress bar, "Up next: ..." underneath), a small stage, round tables with avatar circles (name + color); the singer stands on stage with a mic icon.
- [ ] **Step 2: Verify visually**: open `index.html` through `npx serve` with a fake room object in the console; check 1, 4 and 8 avatars don't overlap and long lyrics lines wrap inside the TV.
- [ ] **Step 3: Commit** `git add . && git commit -m "bar scene"`

### Task 8: Wire up, manual two-browser test, publish

**Files:**
- Create: `src/main.js`; Modify: `README.md`

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Implement `main.js`.** Create flow: new `Peer()`, `createHost`, show the link `location.origin + location.pathname + '#room=' + peer.id`. Join flow (hash present): `createGuest`. In both: resume `AudioContext` on the button click; on every `room` change, run `wantsMic` → `voice.setSinging`, load the current song if changed, and `player.playFrom(elapsedMs(...))`; when the current song's duration passes, the host dispatches `next`.
- [ ] **Step 2: Manual test** (two browsers, or one plus an incognito window; `npx serve`, open via `localhost`): create a room, join from the second window, queue "Bahay Kubo" from the second window. Expected: second window's mic prompt appears; music plays on both; lyrics highlight together; speaking in the singer window is audible in the other; the non-singer's mic is silent; closing the host window shows "room closed".
- [ ] **Step 3: Review Focus checks**: join a third window mid-song (starts at the right position), deny mic (skipped with message), add an `.mid` with no lyrics (title only).
- [ ] **Step 4: Publish** the folder to GitHub Pages (or Cloudflare Pages / Netlify free tier); open the HTTPS URL on two devices on different networks; if they can't connect, note it as the known no-TURN limitation in the README.
- [ ] **Step 5: Commit** `git commit -am "wire up and publish"`
