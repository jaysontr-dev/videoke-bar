# Videoke Bar

A web karaoke bar you share by link. One person opens a room, sends the invite link, and
friends join from their browser. Whoever picks a song gets the mic: everyone hears their
voice (with a little bar reverb), the music plays in sync on every screen, and the TV
shows the lyrics turning yellow as they're sung. After each song the machine gives a score.

Nothing to install for guests. Everything used is free.

## Run it on your computer

You need Node.js (any recent version).

```
npm start
```

Open the address it prints (usually http://localhost:3000). Click **Open the room**, then
**Copy invite link**. Browsers only allow the microphone on `localhost` or on an
`https://` site, so to invite friends on other computers, publish it (below).

## Put it online (free)

It's a plain static site, so any free static host works. The simplest:

- **GitHub Pages:** push this folder to a GitHub repo, then Settings > Pages > Deploy from
  branch > `main` / root. Your bar is at `https://<you>.github.io/<repo>/`.
- **Cloudflare Pages** or **Netlify:** drag and drop this folder in their dashboard.

Share the link the **Copy invite link** button gives you (it ends in `#room=...`).

## Add your own songs

1. Put `.mid` or `.kar` files in the `songs` folder.
2. Add an entry to `songs/index.json`:

```json
{ "id": "my-song", "title": "My Song", "artist": "Someone", "midi": "my-song.kar" }
```

Lyrics, in order of preference:

- a side file: add `"lyrics": "my-song.lrc"` (timed `[mm:ss.xx]` lines) or
  `"lyrics": "my-song.txt"` (plain lines, spread evenly over the song)
- otherwise the lyrics inside a `.kar` file are used, with word-by-word highlighting
- with neither, the TV shows "No lyrics for this song" and the music still plays

Everyone loads songs from the site, so add songs before you publish, and republish
after adding more. Only add songs you have the right to use.

The bundled songs are all public domain: Christmas carols (Jingle Bells, Silent Night,
Joy to the World, Deck the Halls, We Wish You a Merry Christmas), classics (Happy Birthday,
Twinkle Twinkle, Amazing Grace, Oh! Susanna, Auld Lang Syne) and two Filipino folk songs
(Bahay Kubo, Sitsiritsit). Their melodies and lyrics live in `tools/songbook.mjs` as simple
note lists (for example `C5:1 D5:.5`, with `+` to hold one syllable over two notes). The
Filipino folk tunes were written by ear, so check them. Edit a line and run `npm run songs`
to rebuild; `npm test` checks every line has one note per syllable.

## Good to know

- **Wear headphones.** Otherwise the music from your speakers goes into your mic.
- **Room size:** about 6 to 8 people. Voice goes directly between browsers (peer to peer).
- **Some networks can't connect.** Strict office or school networks may block direct
  connections. There's no paid relay server, so those guests won't get voice.
- **The host keeps the room alive.** If the host closes their tab, the room closes.
- **Mic permission** is only asked for when it's your turn. If you block it, your turn
  is skipped. Allow it from the browser's address bar and pick the song again.
- **Room server:** rooms are matched through the free public PeerJS server. To use your
  own, run a PeerJS server and open the bar with `?server=host:port`.
- **Sounds:** instruments come from WebAudioFont (GPL-3, loaded from a CDN, not copied
  into this project). If they can't load, a simple built-in synth plays instead.

## Develop

```
npm test           # unit tests (no dependencies needed)
npm run songs      # rebuild the bundled songs
```

Code map: `src/state.js` room rules, `src/net.js` host/guest messages, `src/voice.js`
mic and voices, `src/player.js` MIDI playback, `src/lyrics.js` + `src/midi.js` files,
`src/scene.js` the bar drawing, `src/main.js` wiring.
