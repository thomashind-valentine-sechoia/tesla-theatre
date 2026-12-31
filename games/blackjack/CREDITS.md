# Blackjack: what it uses

- **Court cards**: Adrian Kennard's playing cards (https://www.me.uk/cards/), dedicated to the public domain under CC0, taken from the npm package `@letele/playing-cards`. The rest of each card, the back and the chips were drawn for this game. `tools/cards.mjs` builds `art/cards.webp`.
- **Card numerals** (`tools/index-font.woff2`): Domine, SIL Open Font Licence.
- **3D drawing, fonts, wood texture, QR codes and phone link**: shared with Verba, in `../verba/`.
- **Everything else**: the table, the dealer and every sound were made for this game.

`cards.js` (flat, for phones) and `cards3d.js` (for the car) can be used by other card games.
