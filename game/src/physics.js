// physics.js — Fisika mobil arcade: akselerasi, drift, off-track, dinding.
//
// Model kecepatan vektor: mobil punya arah hadap (angle) dan vektor
// kecepatan (vx, vy). Kecepatan diurai jadi komponen maju dan lateral;
// cengkeraman (grip) mengikis komponen lateral. Saat membelok keras dalam
// kecepatan tinggi, grip turun — mobil nge-drift, meninggalkan jejak ban
// dan asap, persis yang membuat tikungan terasa.

import { TRACK_HALF, LAP_COUNT, nearestSample } from './track.js';

export const PLAYER_TOP_SPEED = 545;
export const PLAYER_ACCEL = 470;
export const PLAYER_BRAKE = 820;
export const REVERSE_TOP = 165;

export function createCar(def) {
  return {
    name: def.name,
    color: def.color,
    dark: def.dark,
    number: def.number,
    isPlayer: !!def.isPlayer,
    skill: def.skill || 0.85,
    x: 0, y: 0, angle: 0,
    vx: 0, vy: 0,
    speed: 0,
    steer: 0,
    throttle: 0,
    brake: false,
    handbrake: false,
    drifting: false,
    offTrack: false,
    spin: 0,          // detik tersisa spin-out
    spark: 0,         // detik tersisa percikan tabrakan
    sampleIndex: 0,
    lateral: 0,
    progress: 0,      // jarak total sepanjang trek (px), naik terus
    lap: 1,
    finished: false,
    finishTime: 0,
    bestLap: 0,
    lapStart: 0,
    checkpoints: 0,   // kuarter trek yang sudah dilewati di putaran ini
    aiOffset: 0,      // offset lateral target AI (berganti perlahan)
    aiOffsetTimer: 0,
    distance: 0,      // jarak sepanjang trek dalam putaran ini
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Satu langkah fisika. input: { steer (-1..1), throttle (0..1),
// brake (bool), handbrake (bool) }. Mengembalikan event untuk efek:
// { scraped, spun, driftSmoke, dust }.
export function updateCar(car, input, track, dt, raceTime) {
  const events = { scraped: false, spun: false, smoke: false, dust: false };
  if (car.finished) {
    // Mobil yang sudah finis melambat sendiri sampai berhenti.
    car.throttle = 0;
    input = { steer: 0, throttle: 0, brake: true, handbrake: false };
  }

  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const rx = -fy;
  const ry = fx;

  let vFwd = car.vx * fx + car.vy * fy;
  let vLat = car.vx * rx + car.vy * ry;

  // --- Spin-out: setir terkunci, mobil berputar di tempat. ---
  if (car.spin > 0) {
    car.spin -= dt;
    car.angle += 7.5 * dt;
    vFwd *= Math.max(0, 1 - 3.5 * dt);
    vLat *= Math.max(0, 1 - 3.5 * dt);
    car.vx = fx * vFwd + rx * vLat;
    car.vy = fy * vFwd + ry * vLat;
    car.x += car.vx * dt;
    car.y += car.vy * dt;
    car.speed = Math.hypot(car.vx, car.vy);
    events.smoke = true;
    return events;
  }

  // --- Kemudi: makin cepat makin kecil efeknya, nol saat diam. ---
  const steerAuthority = clamp(Math.abs(vFwd) / 130, 0, 1) * (1 - Math.abs(vFwd) / 1500);
  const steerRate = 2.9 * steerAuthority;
  const dir = vFwd >= 0 ? 1 : -1;
  car.angle += input.steer * steerRate * dir * dt;
  car.steer = input.steer;

  // Recompute axes after steering.
  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  const nrx = -nfy;
  const nry = nfx;
  vFwd = car.vx * nfx + car.vy * nfy;
  vLat = car.vx * nrx + car.vy * nry;

  // --- Mesin dan rem. ---
  const top = car.isPlayer ? PLAYER_TOP_SPEED : PLAYER_TOP_SPEED * car.skill;
  if (input.throttle > 0 && vFwd < top) {
    vFwd += PLAYER_ACCEL * input.throttle * dt * (1 - Math.max(0, vFwd) / (top * 1.25));
  }
  if (input.brake) {
    if (vFwd > 12) vFwd -= PLAYER_BRAKE * dt;
    else vFwd -= PLAYER_ACCEL * 0.55 * dt; // mundur
    if (vFwd < -REVERSE_TOP) vFwd = -REVERSE_TOP;
  }
  if (input.throttle <= 0 && !input.brake) {
    vFwd -= vFwd * 0.25 * dt; // hambatan gelinding
  }

  // --- Drift: belok keras + kecepatan tinggi = grip hilang. ---
  const wantDrift = Math.abs(input.steer) > 0.55 && Math.abs(vFwd) > 300;
  car.drifting = wantDrift || input.handbrake;
  const grip = car.drifting ? 1.9 : 7.5;
  vLat *= Math.exp(-grip * dt);
  if (car.drifting) {
    vFwd *= Math.max(0, 1 - 0.12 * dt);
    events.smoke = Math.abs(vLat) > 60;
  }

  car.vx = nfx * vFwd + nrx * vLat;
  car.vy = nfy * vFwd + nry * vLat;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  // --- Posisi di trek: off-track, dinding, dan progres putaran. ---
  const near = nearestSample(track, car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  car.lateral = near.lateral;
  car.offTrack = Math.abs(near.lateral) > TRACK_HALF;

  if (car.offTrack) {
    // Pasir dan rumput: mobil melambat keras dan mengepul debu.
    const drag = 1 - Math.min(0.85, 2.4 * dt);
    car.vx *= drag;
    car.vy *= drag;
    if (car.speed > 140) events.dust = true;
  }

  const wallLimit = TRACK_HALF + 9;
  if (Math.abs(near.lateral) > wallLimit) {
    // Menabrak pembatas: dorong kembali ke dalam, buang kecepatan.
    const over = Math.abs(near.lateral) - wallLimit;
    const sign = Math.sign(near.lateral);
    const impact = Math.abs(vLat);
    car.x -= nrx * sign * over;
    car.y -= nry * sign * over;
    const outward = car.vx * nrx * sign + car.vy * nry * sign;
    if (outward > 0) {
      car.vx -= nrx * sign * outward * 1.6;
      car.vy -= nry * sign * outward * 1.6;
    }
    // Gesekan dinding: kehilangan sedikit kecepatan, tapi mobil tetap
    // bisa meluncur di sepanjang pembatas dan kembali ke trek — bukan
    // tertahan merangkak di luar.
    car.vx *= 0.94;
    car.vy *= 0.94;
    car.spark = 0.35;
    events.scraped = true;
    if (impact > 260 && car.spin <= 0) {
      // Hantaman keras = spin-out: kehilangan ~1,2 detik.
      car.spin = 1.2;
      events.spun = true;
    }
  }
  if (car.spark > 0) car.spark -= dt;

  // --- Progres putaran: hanya maju yang dihitung. ---
  // distance tumbuh tanpa batas (melewati beberapa putaran), jadi delta
  // dihitung terhadap posisinya di dalam putaran ini (modulo panjang
  // trek) — kalau tidak, begitu distance melewati 2x panjang trek,
  // selisihnya tak pernah lagi masuk jendela dan progres membeku.
  const prevAlong = ((car.distance % track.length) + track.length) % track.length;
  let delta = near.along - prevAlong;
  const half = track.length / 2;
  if (delta > half) delta -= track.length;
  if (delta < -half) delta += track.length;
  if (delta > 0 && delta < 60) {
    car.distance += delta;
    car.progress += delta;
  } else if (delta < 0 && delta > -60) {
    car.distance += delta;
    car.progress += delta;
  }

  // Checkpoint kuarter trek: cegah potong jalan untuk menghitung putaran.
  const quarter = Math.floor((car.distance / track.length) * 4);
  if (quarter === (car.checkpoints + 1) % 4 || quarter === car.checkpoints) {
    if (quarter === (car.checkpoints + 1) % 4) car.checkpoints = quarter;
  }

  // Garis finis terlewati setelah LAP_COUNT putaran penuh dari garis start
  // (mobil mulai di belakang garis sejauh gridGap).
  const gridGap = car.gridGap || 0;
  if (!car.finished && car.progress >= track.length * LAP_COUNT + gridGap) {
    car.finished = true;
    car.finishTime = raceTime;
  }
  const raced = Math.max(0, car.progress - gridGap);
  const newLap = Math.min(LAP_COUNT, Math.floor(raced / track.length) + 1);
  if (newLap !== car.lap) {
    if (car.lapStart > 0) {
      const lapTime = raceTime - car.lapStart;
      if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
    }
    car.lapStart = raceTime;
    car.lap = newLap;
  }
  return events;
}

// Tabrakan antar mobil: lingkaran yang saling dorong + tukar kecepatan.
export function collideCars(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 27;
      if (d > 0.01 && d < min) {
        const nx = dx / d;
        const ny = dy / d;
        const push = (min - d) / 2;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          const imp = -rel * 0.45;
          a.vx -= nx * imp;
          a.vy -= ny * imp;
          b.vx += nx * imp;
          b.vy += ny * imp;
        }
      }
    }
  }
}
