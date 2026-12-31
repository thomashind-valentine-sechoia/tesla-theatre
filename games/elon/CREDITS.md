# Where's Elon: what it uses

- **3D drawing** (`vendor/three.js`): three.js, MIT licence, https://github.com/mrdoob/three.js. Bundled with only the parts the game uses.
- **Lettering** (`art/bagel.woff2`): Bagel Fat One by Kyungwon Kim and JAMO, SIL Open Font Licence. Figtree comes from Verba's folder.
- **Everything else**: the people, props, scenes, jokes and sounds were made for this game. Elon is an original cartoon toy, not a likeness from a photo.

The pictures in `art/`, and `card.webp`, are drawn by the game itself. Run `tools/bake.mjs` to redo them.
Each scene is one file in `scenes/`, built from `props.js` and `people.js`. To add another, list it in `scenes.js` and bake its picture.
