# Chess: what it uses

- **Rules**: standard chess. `engine.js` holds the rules and `ai.js` is the computer opponent, which runs in the background on the car itself.
- **Pieces**: made for this game. `shapes.js` has the outlines and `tools/bake.mjs` sculpts the tops into `art/tops.bin`.
- **From Verba** (`../verba/`): the three.js build, wood and stone textures, studio lighting, sounds, fonts and panel styles. **From Draughts** (`../draughts/`): the board picture. Moving those folders means updating the paths here.
