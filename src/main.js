import { createGame } from './game.js';
import { loadProgress } from './state/save.js';

const game = createGame({
  container: document.getElementById('app'),
  progress: loadProgress(),
});
game.start();
