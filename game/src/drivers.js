// drivers.js — Pembalap AI: mengikuti racing line, mengerem sebelum
// tikungan, dan menjaga rombongan tetap rapat (rubber-band ringan).
//
// Setiap AI punya kecepatan puncak dan offset lateral sendiri, jadi kelima
// mobil terasa berbeda. Target kecepatannya turun saat tikungan tajam
// terlihat di depan — yang mengerem lebih awal keluar tikungan lebih cepat.

import { pointAt, curvatureAhead } from './track.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

// Masukan kemudi/gas untuk satu AI pada langkah ini.
export function aiInput(car, track, race, dt, rng) {
  // Offset lateral berubah perlahan: kadang memotong ke dalam tikungan,
  // kadang melebar — tiap pembalap punya jalurnya sendiri.
  car.aiOffsetTimer -= dt;
  if (car.aiOffsetTimer <= 0) {
    car.aiOffsetTimer = 2.5 + rng() * 3.5;
    car.aiOffset = (rng() * 2 - 1) * 16;
  }

  // Lihat ke depan sejauh kecepatan: makin cepat, makin jauh pandangannya.
  // Terlalu jauh membuat mobil memotong tikungan (mengejar titik di
  // seberang tikungan), jadi lookahead dijaga pendek.
  const speed = Math.max(60, car.speed);
  const look = 55 + speed * 0.4;
  const target = pointAt(track, car.distance + look, car.aiOffset);

  const desired = Math.atan2(target.y - car.y, target.x - car.x);
  const diff = angleDiff(desired, car.angle);
  // Koreksi kembali ke garis balap: bila mobil terlempar ke luar atau
  // ke dalam, setir menariknya kembali ke garis tengah.
  const rejoin = clamp(-car.lateral * 0.015, -0.35, 0.35);
  const steer = clamp(diff * 2.4 + rejoin, -1, 1);

  // Kecepatan target dari tikungan di depan: lihat sejauh waktu pengereman
  // (makin cepat makin jauh), supaya mengerem lebih awal sebelum tikungan
  // tajam — yang keluar tikungan lebih cepat.
  const brakeLook = car.distance + 60 + speed * 0.35;
  const curve = Math.abs(curvatureAhead(track, brakeLook, 160));
  let targetSpeed = 545 * car.skill;
  if (curve > 0.0016) targetSpeed = 280;
  else if (curve > 0.0011) targetSpeed = 370;
  else if (curve > 0.0006) targetSpeed = 450;

  // Rubber-band: yang tertinggal sedikit lebih cepat, yang di depan
  // sedikit lebih pelan — rombongan tetap rapat sepanjang balapan.
  const player = race.cars[0];
  if (player && !car.isPlayer) {
    const gap = (player.progress - car.progress) / track.length;
    targetSpeed *= 1 + clamp(gap * 0.45, -0.07, 0.09);
  }

  const fwd = Math.abs(car.speed);
  let throttle = 0;
  let brake = false;
  if (fwd < targetSpeed) throttle = 1;
  else if (fwd > targetSpeed + 25) brake = true;

  // Saat spin, AI tidak melawan setir.
  if (car.spin > 0) return { steer: 0, throttle: 0, brake: false, handbrake: false };

  // Handbrake ringan di tikungan sangat tajam saat berkecepatan tinggi:
  // AI ikut nge-drift seperti pemain.
  const handbrake = curve > 0.0016 && fwd > 330 && Math.abs(steer) > 0.6;
  return { steer, throttle, brake, handbrake };
}

// Urutan balapan: yang sudah finis duluan diurutkan waktu finis,
// sisanya menurut progres putaran.
export function raceOrder(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}
