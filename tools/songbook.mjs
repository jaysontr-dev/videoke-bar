// The bundled public-domain songs. Edit here, then run: npm run songs
//
// Each line is [lyrics, melody].
//   Lyrics: syllables are split on spaces and hyphens ("Jin-gle bells" = 3 syllables).
//   Melody: "NOTE:beats" tokens, e.g. "C5:1 D5:.5". "r:1" is a rest.
//           Join notes with "+" to hold one syllable over several notes, e.g. "G4:1+E4:3".
//   Every syllable needs exactly one melody token (rests don't count).
// meter: beats per bar (4 or 3). All songs are written in C major.
//
// Bahay Kubo and Sitsiritsit were written by ear and may differ from the version you know.

export const songbook = [
  {
    id: 'bahay-kubo', title: 'Bahay Kubo', artist: 'Philippine folk song', bpm: 100, meter: 4, repeat: 2,
    lines: [
      ['Ba-hay ku-bo, ka-hit mun-ti', 'G4:.5 C5:.5 C5:1 C5:1 B4:.5 C5:.5 D5:1 E5:3'],
      ['Ang ha-la-man doon ay sa-ri sa-ri', 'E5:.5 F5:.5 E5:.5 D5:.5 C5:1 B4:1 A4:.5 B4:.5 C5:1 C5:2'],
      ['Sing-ka-mas at ta-long, si-gar-il-yas at ma-ni', 'G4:.5 C5:.5 C5:.5 C5:.5 B4:.5 C5:1.5 D5:.5 E5:.5 D5:.5 C5:.5 B4:.5 C5:.5 D5:1'],
      ['Si-taw, ba-taw, pa-ta-ni', 'E5:1 E5:1 D5:1 D5:1 C5:1 B4:1 C5:2'],
      ["Kun-dol, pa-to-la, u-po't ka-la-ba-sa", 'E5:.5 F5:.5 G5:1 F5:.5 E5:.5 D5:1 E5:.5 D5:.5 C5:.5 B4:.5 C5:2'],
      ['At sa-ka may-ro-on pang la-ba-nos, mus-ta-sa', 'G4:.5 C5:.5 C5:.5 C5:.5 B4:.5 C5:1.5 D5:.5 E5:.5 D5:.5 C5:.5 B4:.5 C5:.5 D5:1'],
      ['Si-bu-yas, ka-ma-tis, ba-wang at lu-ya', 'E5:.5 F5:.5 E5:1 D5:.5 E5:.5 F5:1 E5:.5 D5:.5 C5:.5 B4:.5 C5:2'],
      ['Sa pa-li-gid-li-gid ay pu-no ng lin-ga', 'G4:.5 C5:.5 C5:.5 C5:.5 B4:.5 C5:.5 D5:1 E5:.5 D5:.5 B4:.5 G4:.5 C5:2'],
    ],
  },
  {
    id: 'sitsiritsit', title: 'Sitsiritsit', artist: 'Philippine folk song', bpm: 120, meter: 4, repeat: 2,
    lines: [
      ['Sit-si-rit-sit, a-li-bang-bang', 'C5:.5 C5:.5 C5:.5 E5:.5 G5:1 G5:1 E5:2 C5:2'],
      ['Sa-la-gin-to at sa-la-gu-bang', 'D5:.5 D5:.5 D5:.5 F5:.5 A5:1 G5:1 F5:1 E5:1 D5:2'],
      ['Ang ba-ba-e sa lan-sa-ngan', 'C5:.5 C5:.5 C5:.5 E5:.5 G5:1 G5:1 E5:2 C5:2'],
      ["Kung gu-mi-ri'y pa-rang tan-dang", 'D5:.5 D5:.5 D5:.5 F5:.5 E5:1 D5:1 C5:2 C5:2'],
      ['Ma-ma, ma-ma, na-mam-ang-ka', 'C5:.5 C5:.5 C5:.5 E5:.5 G5:1 G5:1 E5:2 C5:2'],
      ['Pa-sa-ka-yin ya-ring ba-ta', 'D5:.5 D5:.5 D5:.5 F5:.5 A5:1 G5:1 F5:2 D5:2'],
      ['Pag-da-ting sa May-ni-la', 'C5:.5 C5:.5 C5:.5 E5:.5 G5:2 E5:2 C5:2'],
      ['I-pag-pa-lit ng ma-ni-ka', 'D5:.5 D5:.5 D5:.5 F5:.5 E5:1 D5:1 C5:2 C5:2'],
    ],
  },
  {
    id: 'jingle-bells', title: 'Jingle Bells', artist: 'James Lord Pierpont, 1857', bpm: 132, meter: 4, repeat: 2,
    lines: [
      ['Jin-gle bells, jin-gle bells, jin-gle all the way', 'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4'],
      ['Oh what fun it is to ride in a one-horse o-pen sleigh', 'F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 E4:1 D4:1 D4:1 E4:1 D4:2 r:2'],
      ['Jin-gle bells, jin-gle bells, jin-gle all the way', 'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4'],
      ['Oh what fun it is to ride in a one-horse o-pen sleigh', 'F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 G4:1 G4:1 F4:1 D4:1 C4:4'],
    ],
  },
  {
    id: 'silent-night', title: 'Silent Night', artist: 'Franz Xaver Gruber, 1818', bpm: 84, meter: 3, repeat: 2,
    lines: [
      ['Si-lent night, ho-ly night', 'G4:1.5 A4:.5 G4:1+E4:3 G4:1.5 A4:.5 G4:1+E4:3'],
      ['All is calm, all is bright', 'D5:2 D5:1 B4:3 C5:2 C5:1 G4:3'],
      ['Round yon Vir-gin, Mo-ther and Child', 'A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1+E4:3'],
      ['Ho-ly In-fant so ten-der and mild', 'A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3'],
      ['Sleep in hea-ven-ly peace', 'D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3+E5:3'],
      ['Sleep in hea-ven-ly peace', 'C5:1.5 G4:.5 E4:1 G4:1.5+F4:.5 D4:1 C4:6'],
    ],
  },
  {
    id: 'joy-to-the-world', title: 'Joy to the World', artist: 'Isaac Watts, 1719', bpm: 104, meter: 4, repeat: 2,
    lines: [
      ['Joy to the world! The Lord is come', 'C5:2 B4:1.5 A4:.5 G4:3 F4:1 E4:2 D4:2 C4:3 r:1'],
      ['Let earth re-ceive her King', 'G4:1 A4:3 A4:1 B4:3 B4:1 C5:5 r:2'],
      ['Let ev-ery heart pre-pare Him room', 'C5:1 C5:1 B4:1 A4:1 G4:1 G4:1.5 F4:.5 E4:1'],
      ["And heav'n and na-ture sing", 'E4:1 E4:1 E4:1 E4:.5 F4:.5 G4:4'],
      ["And heav'n and na-ture sing", 'D4:1 D4:1 D4:1 D4:.5 E4:.5 F4:4'],
      ['And hea-ven and hea-ven and na-ture sing', 'E4:1 C5:2 A4:1 G4:1.5 F4:.5 E4:1 F4:1 E4:2 D4:2 C4:4'],
    ],
  },
  {
    id: 'deck-the-halls', title: 'Deck the Halls', artist: 'Traditional Welsh carol', bpm: 126, meter: 4, repeat: 2,
    lines: [
      ['Deck the halls with boughs of hol-ly', 'G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1'],
      ['Fa la la la la, la la la la', 'D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:2'],
      ["'Tis the sea-son to be jol-ly", 'G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1'],
      ['Fa la la la la, la la la la', 'D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:2'],
      ['Don we now our gay ap-par-el', 'D4:1.5 E4:.5 F4:1 D4:1 E4:1.5 F4:.5 G4:1 D4:1'],
      ['Fa la la, la la la, la la la', 'E4:.5 F4:.5 G4:1 E4:.5 F4:.5 G4:1 A4:.5+B4:.5 C5:1+B4:1 A4:1+G4:2'],
      ['Troll the an-cient Yule-tide car-ol', 'G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1'],
      ['Fa la la la la, la la la la', 'A4:.5 A4:.5 A4:.5 A4:.5 G4:1.5 F4:.5 E4:1 D4:1 C4:2'],
    ],
  },
  {
    id: 'we-wish-you', title: 'We Wish You a Merry Christmas', artist: 'Traditional English carol', bpm: 150, meter: 3, repeat: 2,
    lines: [
      ['We wish you a mer-ry Christ-mas', 'G4:1 C5:1 C5:.5 D5:.5 C5:.5 B4:.5 A4:1 A4:1'],
      ['We wish you a mer-ry Christ-mas', 'A4:1 D5:1 D5:.5 E5:.5 D5:.5 C5:.5 B4:1 G4:1'],
      ['We wish you a mer-ry Christ-mas', 'G4:1 E5:1 E5:.5 F5:.5 E5:.5 D5:.5 C5:1 A4:1'],
      ['And a hap-py New Year', 'G4:.5 G4:.5 A4:1 D5:1 B4:1 C5:2'],
      ['Good ti-dings we bring to you and your kin', 'G4:1 C5:1 C5:1 C5:1 B4:2 B4:1 C5:1 B4:1 A4:1 G4:2'],
      ['Good ti-dings for Christ-mas and a hap-py New Year', 'D5:1 E5:1 D5:1 C5:1 G5:1 G4:1 G4:.5 G4:.5 A4:1 D5:1 B4:1 C5:3'],
    ],
  },
  {
    id: 'happy-birthday', title: 'Happy Birthday', artist: 'Traditional', bpm: 100, meter: 3, repeat: 2,
    lines: [
      ['Hap-py birth-day to you', 'G4:.75 G4:.25 A4:1 G4:1 C5:1 B4:2'],
      ['Hap-py birth-day to you', 'G4:.75 G4:.25 A4:1 G4:1 D5:1 C5:2'],
      ['Hap-py birth-day dear sing-er', 'G4:.75 G4:.25 G5:1 E5:1 C5:1 B4:1 A4:2'],
      ['Hap-py birth-day to you', 'F5:.75 F5:.25 E5:1 C5:1 D5:1 C5:3'],
    ],
  },
  {
    id: 'twinkle-twinkle', title: 'Twinkle, Twinkle, Little Star', artist: 'Jane Taylor, 1806', bpm: 100, meter: 4, repeat: 2,
    lines: [
      ['Twin-kle, twin-kle, lit-tle star', 'C4:1 C4:1 G4:1 G4:1 A4:1 A4:1 G4:2'],
      ['How I won-der what you are', 'F4:1 F4:1 E4:1 E4:1 D4:1 D4:1 C4:2'],
      ['Up a-bove the world so high', 'G4:1 G4:1 F4:1 F4:1 E4:1 E4:1 D4:2'],
      ['Like a dia-mond in the sky', 'G4:1 G4:1 F4:1 F4:1 E4:1 E4:1 D4:2'],
      ['Twin-kle, twin-kle, lit-tle star', 'C4:1 C4:1 G4:1 G4:1 A4:1 A4:1 G4:2'],
      ['How I won-der what you are', 'F4:1 F4:1 E4:1 E4:1 D4:1 D4:1 C4:2'],
    ],
  },
  {
    id: 'amazing-grace', title: 'Amazing Grace', artist: 'John Newton, 1779', bpm: 80, meter: 3, repeat: 2,
    lines: [
      ['A-ma-zing grace, how sweet the sound', 'G4:1 C5:2 E5:.5+C5:.5 E5:2 D5:1 C5:2 A4:1 G4:3'],
      ['That saved a wretch like me', 'G4:1 C5:2 E5:.5+C5:.5 E5:2 D5:1 G5:5'],
      ['I once was lost, but now am found', 'E5:1 G5:2 E5:.5+C5:.5 E5:2 D5:1 C5:2 A4:1 G4:3'],
      ['Was blind, but now I see', 'G4:1 C5:2 E5:.5+C5:.5 E5:2 D5:1 C5:5'],
    ],
  },
  {
    id: 'oh-susanna', title: 'Oh! Susanna', artist: 'Stephen Foster, 1848', bpm: 132, meter: 4, repeat: 2,
    lines: [
      ['Oh I come from A-la-ba-ma with a ban-jo on my knee', 'C4:.5 D4:.5 E4:1 G4:1 G4:1.5 A4:.5 G4:1 E4:1 C4:1.5 D4:.5 E4:1 E4:1 D4:1 C4:1 D4:3'],
      ["I'm go-in' to Lou-i-si-an-a, my true love for to see", 'C4:.5 D4:.5 E4:1 G4:1 G4:1.5 A4:.5 G4:1 E4:1 C4:1.5 D4:.5 E4:1 E4:1 D4:1 D4:1 C4:3'],
      ["Oh, Su-san-na, oh don't you cry for me", 'F4:2 F4:1 A4:1 A4:2 G4:1 G4:1 E4:1 C4:1 D4:1 D4:3'],
      ['For I come from A-la-ba-ma with a ban-jo on my knee', 'C4:.5 D4:.5 E4:1 G4:1 G4:1.5 A4:.5 G4:1 E4:1 C4:1.5 D4:.5 E4:1 E4:1 D4:1 D4:1 C4:3'],
    ],
  },
  {
    id: 'auld-lang-syne', title: 'Auld Lang Syne', artist: 'Robert Burns, 1788', bpm: 88, meter: 4, repeat: 2,
    lines: [
      ['Should auld ac-quain-tance be for-got', 'G4:1 C5:1.5 C5:.5 C5:1 E5:1 D5:1.5 C5:.5 D5:2'],
      ['And ne-ver brought to mind', 'C5:1 C5:.5 E5:.5 G5:1 G5:1 A5:3'],
      ['Should auld ac-quain-tance be for-got', 'A5:1 G5:1.5 E5:.5 E5:1 C5:1 D5:1.5 C5:.5 D5:2'],
      ['And days of auld lang syne', 'E5:.5+D5:.5 C5:1.5 A4:.5 A4:1 G4:1 C5:3'],
    ],
  },
];
