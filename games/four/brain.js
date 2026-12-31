import { think } from './engine.js';
onmessage = e => postMessage({ id: e.data.id, col: think(e.data.game, e.data.level) });
