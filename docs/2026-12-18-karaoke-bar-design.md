# Karaoke Bar - Design

## Intent
A web karaoke bar the user shares by link. Friends join a room, one person sings into their real mic and everyone hears them, and a big in-game screen plays Tagalog MIDI songs with highlighted lyrics. For game nights with friends or co-workers.

## Goals
- Join by link only: no install, no account.
- Live voice from the current singer to everyone, bar-mic feel (light reverb).
- Synced MIDI playback and lyrics on a TV screen in a cozy 2D bar.
- Song queue anyone can add to; songs come from a library folder.
- 100% free, unlimited tools and hosting.

## Non-goals
- No bundled copyrighted songs. Ship public-domain only (Bahay Kubo, Sitsiritsit); user adds their own .mid/.kar files.
- No accounts, no scoring, no recording, no text chat (v1).
- No big-room scale; target 6-8 people per room.

## Anti-goals
- Echo or feedback from open mics.
- Needing a paid service or a server the user must run.

## Constraints
- Free tools only (user preference).
- Browsers need HTTPS for mic access; the hosting must be HTTPS.
- Peer-to-peer voice with free STUN only will fail for a few strict networks (no TURN). Accepted for v1.

## Approaches considered
1. **Browser, peer-to-peer WebRTC via the free PeerJS broker + static hosting (chosen).** No server to run, free, link-shareable. Trade-off: no TURN relay, so a few networks can't connect; room dies if the host leaves.
2. Browser with own signaling/relay server (Node + WebSocket). Sturdier, but needs free hosting that stays awake; more to maintain.
3. Godot desktop. Matches Focus Guild, but everyone must install and voice is harder.

User chose: web, with a shareable invite link.

## Design (my calls, open to change)
- **Stack:** plain HTML/JS with Canvas 2D (no build step), PeerJS for rooms and voice, a free soundfont MIDI player (e.g. WebAudioFont or Tone.js-based) for songs, Web Audio for the mic reverb.
- **Rooms:** creator is the host; room link = site URL + `#room=<hostPeerId>`. Guests connect to the host; voice is a mesh between peers.
- **Host-authoritative state:** the host holds the queue, current singer and song clock, and broadcasts them. Each browser plays the MIDI locally, started at the host's timestamp so all stay in sync.
- **Mic rule:** only the current singer's mic is transmitted; others are muted, which avoids echo. The singer hears the music, not their own voice back.
- **Songs:** `songs/index.json` lists title, artist, `.mid`/`.kar` path and optional `.lrc`/`.txt` lyrics. Lyrics come from `.kar` lyric events, else the side file, else the screen shows the title only.
- **Screen:** TV on the back wall shows the current line, next line, progress, and the queue. Avatars sit at tables with name and color; the singer stands on stage.
- **Hosting:** GitHub Pages, Cloudflare Pages or Netlify free tier (static).
- **Location:** `E:\Development\Games\karaoke-bar`.

## Left to the builder
Pixel/visual style of the bar, exact soundfont choice, reconnect behavior, and the exact avatar set. Make small choices and note them.
