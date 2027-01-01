// The tunes. Each note is syllable@semitones*beats; a syllable ending in - runs on into the next one. All are out of copyright.
// root is where "do" sits, used to work out harmonies.
const SCALE = { 0: 'Do', 2: 'Re', 4: 'Mi', 5: 'Fa', 7: 'So', 9: 'La', 11: 'Ti', 12: 'Do' };
const song = (name, root, ...lines) => ({ name, root, lines: lines.map(l => l.split(' ').map(w => { const [, text, n, b] = w.match(/^(.*)@(\d+)(?:\*([\d.]+))?$/); return { text: text || SCALE[n], n: +n, beats: +(b || 1) }; })) });
export const SONGS = {
  twinkle: song('Twinkle Twinkle', 0, 'Twin-@0 kle@0 twin-@7 kle@7 lit-@9 tle@9 star@7*2', 'How@5 I@5 won-@4 der@4 what@2 you@2 are@0*2', 'Up@7 a-@7 bove@5 the@5 world@4 so@4 high@2*2', 'Like@7 a@7 dia-@5 mond@5 in@4 the@4 sky@2*2', 'Twin-@0 kle@0 twin-@7 kle@7 lit-@9 tle@9 star@7*2', 'How@5 I@5 won-@4 der@4 what@2 you@2 are@0*2'),
  row: song('Row Your Boat', 0, 'Row@0*1.3 row@0*1.3 row@0 your@2*.8 boat@4*1.7', 'Gent-@4 ly@2*.8 down@4 the@5*.8 stream@7*2', 'Merrily@12*1.4 merrily@7*1.4 merrily@4*1.4 merrily@0*1.4', 'Life@7 is@5*.8 but@4 a@2*.8 dream@0*2', 'Row@0*1.3 row@0*1.3 row@0 your@2*.8 boat@4*1.7', 'Gent-@4 ly@2*.8 down@4 the@5*.8 stream@7*2', 'Merrily@12*1.4 merrily@7*1.4 merrily@4*1.4 merrily@0*1.4', 'Life@7 is@5*.8 but@4 a@2*.8 dream@0*2'),
  mary: song('Mary Had a Little Lamb', 0, 'Ma-@4 ry@2 had@0 a@2 lit-@4 tle@4 lamb@4*2', 'lit-@2 tle@2 lamb@2*2 lit-@4 tle@7 lamb@7*2', 'Ma-@4 ry@2 had@0 a@2 lit-@4 tle@4 lamb@4 its@4', 'fleece@2 was@2 white@4 as@2 snow@0*2'),
  birthday: song('Happy Birthday', 5, 'Hap-@0 py@0*.8 birth-@2 day@0 to@5 you@4*2', 'Hap-@0 py@0*.8 birth-@2 day@0 to@7 you@5*2', 'Hap-@0 py@0*.8 birth-@12 day@9 dear@5 Tes-@4 la@2*2', 'Hap-@10 py@10*.8 birth-@9 day@5 to@7 you@5*2'),
  saints: song('When the Saints', 0, 'Oh@0 when@4 the@5 saints@7*2.5', 'go@0 march-@4 ing@5 in@7*2.5', 'Oh@0 when@4 the@5 saints@7*1.5 go@4*1.5 march-@0*1.5 ing@4*1.5 in@2*2.5', 'I@4 want@4 to@2 be@0*1.5 in@0 that@4*1.5 num-@7 ber@5*2', 'when@4 the@5 saints@7*1.5 go@4*1.5 march-@0*1.5 ing@2*1.5 in@0*2'),
  london: song('London Bridge', 0, 'Lon-@7 don@9*.8 Bridge@7 is@5 fall-@4 ing@5 down@7*2', 'fall-@2 ing@4 down@5*2 fall-@4 ing@5 down@7*2', 'Lon-@7 don@9*.8 Bridge@7 is@5 fall-@4 ing@5 down@7*2', 'My@2*1.5 fair@7*1.5 la-@4 dy@0*2'),
  jingle: song('Jingle Bells', 0, 'Jin-@4 gle@4 bells@4*2 jin-@4 gle@4 bells@4*2', 'jin-@4 gle@7 all@0 the@2 way@4*2', 'Oh@5 what@5 fun@5 it@5 is@5 to@4 ride@4*1.5', 'one@4 horse@2 o-@2 pen@4 sleigh@2*1.5 hey!@7*2', 'Jin-@4 gle@4 bells@4*2 jin-@4 gle@4 bells@4*2', 'jin-@4 gle@7 all@0 the@2 way@4*2', 'Oh@5 what@5 fun@5 it@5 is@5 to@4 ride@4*1.5', 'one@7 horse@7 o-@5 pen@2 sleigh@0*2'),
  ode: song('Ode to Joy', 0, '@4 @4 @5 @7 @7 @5 @4 @2', '@0 @0 @2 @4 @4*1.5 @2 @2*2', '@4 @4 @5 @7 @7 @5 @4 @2', '@0 @0 @2 @4 @2*1.5 @0 @0*2'),
};
export const ENDLESS = 'surprise', NAMES = { ...Object.fromEntries(Object.entries(SONGS).map(([k, s]) => [k, s.name])), [ENDLESS]: 'Surprise notes' }, solfa = n => SCALE[n];
