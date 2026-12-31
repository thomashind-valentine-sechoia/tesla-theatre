# Porkies: what it uses

- **3D drawing** (`vendor/three.js`): three.js, MIT licence, https://github.com/mrdoob/three.js. The same cut-down copy that Word Squirt uses.
- **Lettering** (`art/caprasimo.woff2`): Caprasimo, SIL Open Font Licence. Figtree comes from Verba's folder.
- **Phone link and QR codes**: shared with Verba, in `../verba/link.js` and `../verba/vendor/qrcode.mjs`.
- **Questions** (`deck.js`): written for this game. Each one names the page its true answer was checked against, in `from`. To add one, copy a line and give it a new short id.
- **Everything else**: the pigs, pies, shop and sounds were made for this game. `art/models.bin` is built by `tools/bake.mjs`.
