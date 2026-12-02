// game.js — Mesin balapan: state machine, grid start, lampu start,
// partikel, pesan, dan klasemen. Satu-satunya file yang tahu "fase" game.
//
// Fase: title → countdown → racing → results (paused di tengah racing).
// Pemain menang bila finis di podium (1–3 dari 5); finis 4–5 = kalah.

import { buildTrack, pointAt, LAP_COUNT } from './track.js';
import { createCar, updateCar, collideCars } from './physics.js';
import { aiInput, raceOrder } from './drivers.js';
import { makeDecor, drawBackground, drawTrack, drawSkids, drawParticles, drawCar, drawConfetti } from './render.js';
import { drawHud, drawCountdown, drawGo, drawMessage, drawTitle, drawPaused, drawResults } from './hud.js';
import * as audio from './audio.js';

export const DRIVERS = [
  { name: 'Kijang', color: '#12b5a5', dark: '#0a7d72', number: 7, isPlayer: true, skill: 1.0 },
  { name: 'Rimba', color: '#f07b1d', dark: '#a34d08', number: 3, skill: 0.94 },
  { name: 'Seroja', color: '#d63384', dark: '#96205a', number: 11, skill: 0.90 },
  { name: 'Badai', color: '#2f6fed', dark: '#1c46a8', number: 22, skill: 0.86 },
  { name: 'Lumba', color: '#e8b400', dark: '#a17e00', number: 5, skill: 0.82 },
];

// RNG deterministik (mulberry32) supaya screenshot bisa diulang persis.
export function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRace(seed = 20261202) {
  const track = buildTrack();
  const rng = mulberry32(seed);
  const race = {
    track,
    rng,
    decor: makeDecor(seed),
    cars: [],
    phase: 'title',
    time: 0,
    countdown: 0,
    lastCount: -1,
    goFlash: 0,
    message: '',
    messageTime: 0,
    titleTime: 0,
    order: [],
    particles: [],
    skids: [],
    confetti: [],
    resultsAt: 0,
    resultsShown: false,
    lastLapAnnounced: false,
    muted: false,
  };
  placeOnGrid(race);
  race.order = raceOrder(race.cars);
  race.projectedGap = (car) => {
    const remaining = Math.max(0, track.length * LAP_COUNT + (car.gridGap || 0) - car.progress);
    return remaining / 380;
  };
  return race;
}

function placeOnGrid(race) {
  const track = race.track;
  // Grid: Rimba di depan, Kijang (pemain) di baris tengah — langsung ada
  // yang harus dikejar sejak lampu hijau.
  const gridOrder = [1, 2, 0, 3, 4];
  race.cars = [];
  gridOrder.forEach((driverIdx, row) => {
    const def = DRIVERS[driverIdx];
    const car = createCar(def);
    const gap = 36 + row * 26;
    const lateral = row % 2 === 0 ? -17 : 17;
    const p = pointAt(track, -gap, lateral);
    car.x = p.x;
    car.y = p.y;
    car.angle = p.angle;
    car.distance = track.length - gap;
    car.gridGap = gap;
    car.sampleIndex = 0;
    car.progress = 0;
    car.lapStart = 0;
    race.cars.push(car);
  });
  // cars[0] harus selalu pemain (dipakai HUD & kamera logika).
  race.cars.sort((a, b) => (a.isPlayer ? -1 : b.isPlayer ? 1 : 0));
}

export function resetRace(race) {
  race.particles = [];
  race.skids = [];
  race.confetti = [];
  race.time = 0;
  race.countdown = 0;
  race.goFlash = 0;
  race.message = '';
  race.messageTime = 0;
  race.resultsAt = 0;
  race.resultsShown = false;
  race.lastLapAnnounced = false;
  placeOnGrid(race);
  race.order = raceOrder(race.cars);
}

export function startCountdown(race) {
  resetRace(race);
  race.phase = 'countdown';
  race.countdown = 2.4;
  race.lastCount = 3;
  audio.ensureAudio();
  audio.countdownBeep(false);
}

export function showMessage(race, text, seconds = 1.6) {
  race.message = text;
  race.messageTime = seconds;
}

function spawnSmoke(race, car) {
  const bx = car.x - Math.cos(car.angle) * 14;
  const by = car.y - Math.sin(car.angle) * 14;
  race.particles.push({
    x: bx + (race.rng() - 0.5) * 8,
    y: by + (race.rng() - 0.5) * 8,
    vx: (race.rng() - 0.5) * 20,
    vy: (race.rng() - 0.5) * 20,
    life: 0.5, max: 0.5, r: 4 + race.rng() * 4, color: '#cfc8bd',
  });
}

function spawnDust(race, car) {
  race.particles.push({
    x: car.x + (race.rng() - 0.5) * 20,
    y: car.y + (race.rng() - 0.5) * 20,
    vx: (race.rng() - 0.5) * 30,
    vy: (race.rng() - 0.5) * 30,
    life: 0.6, max: 0.6, r: 6 + race.rng() * 6, color: '#d9b06a',
  });
}

function spawnConfetti(race) {
  const colors = ['#e8b400', '#12b5a5', '#f07b1d', '#d63384', '#2f6fed'];
  for (let i = 0; i < 120; i++) {
    race.confetti.push({
      x: 340 + race.rng() * 600,
      y: 80 + race.rng() * 80,
      vy: 40 + race.rng() * 60,
      rot: race.rng() * Math.PI * 2,
      vr: (race.rng() - 0.5) * 6,
      life: 1, color: colors[i % colors.length],
    });
  }
}

function finishRace(race) {
  race.phase = 'results';
  race.resultsShown = true;
  const player = race.cars[0];
  const pos = race.order.indexOf(player) + 1;
  if (pos <= 3) {
    spawnConfetti(race);
    audio.winFanfare();
  } else {
    audio.loseSound();
  }
}

export function playerInput(keys) {
  return {
    steer: (keys.left ? -1 : 0) + (keys.right ? 1 : 0),
    throttle: keys.up ? 1 : 0,
    brake: !!keys.down,
    handbrake: !!keys.space,
  };
}

export function updateRace(race, keys, dt) {
  race.titleTime += dt;
  if (race.goFlash > 0) race.goFlash -= dt;
  if (race.messageTime > 0) race.messageTime -= dt;

  if (race.phase === 'countdown') {
    race.countdown -= dt;
    const count = Math.ceil(race.countdown / 0.8);
    if (count !== race.lastCount && count > 0) {
      race.lastCount = count;
      audio.countdownBeep(false);
    }
    if (race.countdown <= 0) {
      race.phase = 'racing';
      race.goFlash = 1.1;
      race.time = 0;
      for (const c of race.cars) c.lapStart = 0;
      audio.countdownBeep(true);
    }
    return;
  }

  if (race.phase !== 'racing') {
    // Confetti tetap jatuh di layar hasil.
    for (const c of race.confetti) {
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      c.life -= dt * 0.25;
    }
    race.confetti = race.confetti.filter((c) => c.life > 0 && c.y < 720);
    return;
  }

  race.time += dt;
  const player = race.cars[0];

  // Pemain.
  const pEvents = updateCar(player, playerInput(keys), race.track, dt, race.time);
  if (pEvents.smoke) spawnSmoke(race, player);
  if (pEvents.dust) spawnDust(race, player);
  if (pEvents.scraped) audio.crashSound();
  if (pEvents.spun) showMessage(race, 'SPIN! Tahan arah…', 1.4);
  if (player.drifting) {
    const bx = player.x - Math.cos(player.angle) * 14;
    const by = player.y - Math.sin(player.angle) * 14;
    race.skids.push({ x1: bx, y1: by - 7, x2: bx, y2: by + 7, life: 1 });
    if (race.skids.length > 500) race.skids.splice(0, race.skids.length - 500);
  }

  // AI.
  for (let i = 1; i < race.cars.length; i++) {
    const car = race.cars[i];
    const input = aiInput(car, race.track, race, dt, race.rng);
    const ev = updateCar(car, input, race.track, dt, race.time);
    if (ev.smoke) spawnSmoke(race, car);
    if (ev.dust) spawnDust(race, car);
  }

  collideCars(race.cars);
  race.order = raceOrder(race.cars);

  // Suara mesin mengikuti kecepatan pemain.
  audio.engineSound(Math.min(1, Math.abs(player.speed) / 545), player.drifting);

  // Putaran terakhir.
  if (player.lap === LAP_COUNT && !race.lastLapAnnounced) {
    race.lastLapAnnounced = true;
    showMessage(race, 'PUTARAN TERAKHIR!', 2);
  }

  // Partikel & jejak ban.
  for (const p of race.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  race.particles = race.particles.filter((p) => p.life > 0);
  for (const k of race.skids) k.life -= dt * 0.04;
  race.skids = race.skids.filter((k) => k.life > 0.05);

  // Hasil: saat pemain finis, beri 1,5 detik lalu tampilkan klasemen.
  if (player.finished && race.resultsAt === 0) {
    race.resultsAt = race.time + 1.5;
    showMessage(race, player.finishTime ? 'FINIS!' : '', 1.5);
  }
  if (race.resultsAt > 0 && race.time >= race.resultsAt) {
    race.order = raceOrder(race.cars);
    finishRace(race);
  }
  if (race.cars.every((c) => c.finished) && race.phase === 'racing') {
    race.order = raceOrder(race.cars);
    finishRace(race);
  }
}

// Klik mouse: tombol mulai di judul, klik di mana saja di hasil = ulang.
export function handleClick(race, x, y) {
  audio.ensureAudio();
  if (race.phase === 'title') {
    if (x >= 490 && x <= 790 && y >= 460 && y <= 516) startCountdown(race);
  } else if (race.phase === 'results') {
    startCountdown(race);
  }
}

export function drawRace(ctx, race) {
  drawBackground(ctx, race.decor, race.track);
  drawTrack(ctx, race.track);
  drawSkids(ctx, race.skids);
  drawParticles(ctx, race.particles);
  // Mobil belakang digambar dulu supaya pemimpin terlihat di atas.
  const drawOrder = [...race.order].reverse();
  for (const car of drawOrder) drawCar(ctx, car);
  drawConfetti(ctx, race.confetti);

  if (race.phase === 'title') {
    drawTitle(ctx, race);
  } else {
    drawHud(ctx, race);
    drawCountdown(ctx, race);
    drawGo(ctx, race);
    drawMessage(ctx, race);
    if (race.phase === 'paused') drawPaused(ctx);
    if (race.phase === 'results') drawResults(ctx, race);
  }
}
