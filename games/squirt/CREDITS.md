# Word Squirt: what it uses

- **3D drawing** (`vendor/three.js`): three.js, MIT licence, https://github.com/mrdoob/three.js. Bundled with only the parts the game uses.
- **Lettering** (`art/lilita.woff2`): Lilita One by Juan Montoreano, SIL Open Font Licence. Figtree comes from Verba's folder.
- **Phone link and QR codes**: shared with Verba, in `../verba/link.js` and `../verba/vendor/qrcode.mjs`.
- **Everything else**: the animals, scenery, sounds and word lists were made for this game. `art/models.bin` is built by `tools/bake.mjs`.
