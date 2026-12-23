// Draws up vehicle sounds on a thread of its own, so the game never stutters for them.
import { bake } from './stock.js';
onmessage = e => { const d = bake(e.data); postMessage([e.data, d], [d.buffer]); };
