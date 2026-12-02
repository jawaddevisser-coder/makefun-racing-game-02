// main.js — Bootstrap: canvas, loop game, input keyboard + mouse.
//
// Mode interaktif: buka index.html dan mainkan. Mode screenshot:
// ?shot=race|title|corner|finish menjalankan setup deterministik lalu
// menggambar satu frame — itulah yang direkam jadi screenshot.

import { createRace, updateRace, handleClick, drawRace, startCountdown, resetRace } from './game.js';
import { setupShot } from './shots.js';
import * as audio from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '20261202') || 20261202;

const race = createRace(seed);

window.addEventListener('error', (e) => {
  document.title = 'ERR:' + String(e.message).slice(0, 120);
});

const keys = { up: false, down: false, left: false, right: false, space: false };

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'space',
};

window.addEventListener('keydown', (e) => {
  const k = KEYMAP[e.code];
  if (k) {
    keys[k] = true;
    e.preventDefault();
  }
  if (e.code === 'Enter' && race.phase === 'title') startCountdown(race);
  if (e.code === 'KeyR') startCountdown(race);
  if (e.code === 'KeyP' && (race.phase === 'racing' || race.phase === 'paused')) {
    race.phase = race.phase === 'racing' ? 'paused' : 'racing';
  }
  if (e.code === 'KeyM') race.muted = audio.toggleMute();
});

window.addEventListener('keyup', (e) => {
  const k = KEYMAP[e.code];
  if (k) keys[k] = false;
});

canvas.addEventListener('mousedown', (e) => {
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * (canvas.width / r.width);
  const y = (e.clientY - r.top) * (canvas.height / r.height);
  handleClick(race, x, y);
});

function frame(now) {
  const dt = Math.min(1 / 30, (now - frame.last) / 1000 || 1 / 60);
  frame.last = now;
  updateRace(race, keys, dt);
  drawRace(ctx, race);
  requestAnimationFrame(frame);
}

if (shot) {
  // Mode screenshot: setup deterministik, gambar satu frame, berhenti.
  // Tidak ada audio (tanpa gestur) dan tidak ada loop.
  setupShot(race, shot);
  drawRace(ctx, race);
  document.title = 'SHOT-READY:' + shot;
} else {
  resetRace(race);
  frame.last = performance.now();
  requestAnimationFrame(frame);
}
