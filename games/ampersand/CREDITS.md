# Ampersand: what it uses

- **Word list** (`words.txt`): the public domain ENABLE list, plus British spellings from SCOWL. SCOWL's licence is in `words-licence.txt`.
- **Meanings** (`meanings/`): Princeton WordNet, shortened. Its licence is in `meanings/licence.txt`. A few short words have hand-written meanings.
- **3D drawing** (`vendor/three.js`): three.js, MIT licence, https://github.com/mrdoob/three.js. Bundled with only the parts the game uses.
- **QR codes** (`vendor/qrcode.mjs`): qrcode-generator by Kazuhiko Arase, MIT licence.
- **Fonts**: Young Serif and Figtree, SIL Open Font Licence.
- **Phone link** (`link.js`): free public MQTT relays run by EMQX, HiveMQ and Eclipse Mosquitto. Messages are encrypted with a key made from the game code before they leave the phone or the car.
- **Pictures and textures** (`art/`, `board.webp`): made for this game. The wood, stone and board are generated, and the tiles, stand, bag and Arcade pictures are renders of the game's own 3D models.
