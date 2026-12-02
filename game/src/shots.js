// shots.js — Setup deterministik untuk screenshot.
//
// ?shot=race|title|corner|finish menempatkan mobil-mobil pada momen
// tertentu lalu menjalankan beberapa langkah simulasi tetap, sehingga
// screenshot adalah render nyata dari kode game yang sama — bukan gambar
// tempelan. Semua acak memakai race.rng yang di-seed, jadi hasil render
// bisa diulang byte-per-byte gambarnya.

import { pointAt, nearestSampleFull, LAP_COUNT } from './track.js';
import { aiInput, raceOrder } from './drivers.js';
import { updateRace } from './game.js';

const STEP = 1 / 60;

function placeCar(car, track, progress, lateral, speed) {
  const along = track.length - (car.gridGap || 0) + progress;
  const p = pointAt(track, along, lateral);
  car.x = p.x;
  car.y = p.y;
  car.angle = p.angle;
  car.vx = Math.cos(p.angle) * speed;
  car.vy = Math.sin(p.angle) * speed;
  car.speed = speed;
  car.distance = along;
  car.progress = progress;
  const near = nearestSampleFull(track, car.x, car.y);
  car.sampleIndex = near.index;
  car.lateral = near.lateral;
}

// Menjalankan N langkah simulasi. Bila autopilot, pemain juga dikemudikan
// AI (jalur balap) — dipakai screenshot supaya mobil tetap di trek dalam
// kecepatan penuh. handbrakeSteps: beberapa langkah awal dengan handbrake
// supaya drift terlihat di tikungan.
function settle(race, steps, autopilot, handbrakeSteps = 0, keys) {
  for (let i = 0; i < steps; i++) {
    if (autopilot) {
      const input = aiInput(race.cars[0], race.track, race, STEP, race.rng);
      // Sedikit handbrake di awal supaya drift terlihat di tikungan.
      if (i < handbrakeSteps) input.handbrake = true;
      updateRace(race, {
        up: input.throttle > 0,
        down: input.brake,
        left: input.steer < -0.05,
        right: input.steer > 0.05,
        space: input.handbrake,
      }, STEP);
    } else {
      updateRace(race, keys, STEP);
    }
  }
}

export function setupShot(race, name) {
  const track = race.track;
  const L = track.length;
  const [player, rimba, seroja, badai, lumba] = race.cars;

  if (name === 'title') {
    race.titleTime = 1.2;
    return;
  }

  if (name === 'race') {
    // Putaran 2, straight panjang atas: rombongan rapat dalam kecepatan
    // penuh, garis finis kotak-kotak terlihat di belakang mereka.
    race.phase = 'racing';
    race.time = 65.3;
    placeCar(rimba, track, 1.08 * L, -12, 500);
    placeCar(seroja, track, 1.07 * L, 14, 495);
    placeCar(player, track, 1.06 * L, -4, 505);
    placeCar(badai, track, 1.05 * L, 10, 490);
    placeCar(lumba, track, 1.04 * L, -16, 485);
    for (const c of race.cars) c.lapStart = 20.0;
    race.order = raceOrder(race.cars);
    settle(race, 20, true, 0);
    return;
  }

  if (name === 'corner') {
    // Putaran 3, hairpin kiri: pemain menyalip dari dalam sambil drift.
    race.phase = 'racing';
    race.time = 128.7;
    placeCar(rimba, track, 2.79 * L, 8, 330);
    placeCar(player, track, 2.77 * L, -18, 395);
    placeCar(seroja, track, 2.75 * L, 12, 350);
    placeCar(badai, track, 2.71 * L, -10, 340);
    placeCar(lumba, track, 2.66 * L, 16, 320);
    for (const c of race.cars) c.lapStart = 88.0;
    race.order = raceOrder(race.cars);
    settle(race, 45, true, 12);
    return;
  }

  if (name === 'finish') {
    // Layar hasil: pemain juara 1, konfeti jatuh, klasemen lengkap.
    race.phase = 'racing';
    race.time = 142.5;
    placeCar(player, track, LAP_COUNT * L + 60, 0, 0);
    player.finished = true;
    player.finishTime = 142.5;
    placeCar(rimba, track, LAP_COUNT * L + 20, 10, 0);
    rimba.finished = true;
    rimba.finishTime = 144.1;
    placeCar(seroja, track, (LAP_COUNT - 0.02) * L, -12, 120);
    seroja.finished = true;
    seroja.finishTime = 146.8;
    placeCar(badai, track, (LAP_COUNT - 0.07) * L, 8, 300);
    placeCar(lumba, track, (LAP_COUNT - 0.12) * L, -8, 290);
    for (const c of race.cars) { c.lapStart = 100.0; c.lap = LAP_COUNT; }
    player.bestLap = 45.32;
    rimba.bestLap = 46.10;
    seroja.bestLap = 46.55;
    race.order = raceOrder(race.cars);
    race.phase = 'results';
    race.resultsShown = true;
    const colors = ['#e8b400', '#12b5a5', '#f07b1d', '#d63384', '#2f6fed'];
    for (let i = 0; i < 90; i++) {
      race.confetti.push({
        x: 340 + race.rng() * 600,
        y: 90 + race.rng() * 220,
        vy: 40 + race.rng() * 60,
        rot: race.rng() * Math.PI * 2,
        vr: (race.rng() - 0.5) * 6,
        life: 0.9, color: colors[i % colors.length],
      });
    }
    return;
  }
}
