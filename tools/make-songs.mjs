// Builds the bundled public-domain songs (tools/songbook.mjs) into songs/*.kar
// and adds them to songs/index.json. Songs you added yourself are kept.
// Run: npm run songs
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { songbook } from './songbook.mjs';
import { buildSong } from './songbuild.mjs';

const SONGS = join(dirname(fileURLToPath(import.meta.url)), '..', 'songs');
const indexPath = join(SONGS, 'index.json');
const index = existsSync(indexPath) ? JSON.parse(readFileSync(indexPath, 'utf8')) : [];

for (const song of songbook) {
  const file = song.id + '.kar';
  writeFileSync(join(SONGS, file), buildSong(song));
  const entry = { id: song.id, title: song.title, artist: song.artist, midi: file };
  const at = index.findIndex(s => s.id === song.id);
  if (at >= 0) index[at] = entry; else index.push(entry);
  console.log('wrote songs/' + file);
}
writeFileSync(indexPath, JSON.stringify(index, null, 2) + '\n');
console.log('updated songs/index.json (' + index.length + ' songs)');
