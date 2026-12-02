// track.js — Sirkuit Ngarai Pasir: garis tengah trek, sampling, dan progres.
//
// Trek adalah loop tertutup yang didefinisikan oleh titik-titik kontrol.
// Catmull-Rom mengubahnya menjadi garis tengah yang halus, lalu di-sample
// rapat supaya mobil bisa tahu jaraknya dari garis tengah, sudut jalan,
// dan sudah seberapa jauh ia melaju di satu putaran.

export const TRACK_WIDTH = 72;
export const TRACK_HALF = TRACK_WIDTH / 2;
export const LAP_COUNT = 5;

// Titik kontrol loop tertutup (koordinat dunia 1280x720; HUD di 64px atas).
// Bentuknya: straight panjang di atas (garis start/finish), tikungan kanan
// yang lebar, gelombang S di bawah, lalu hairpin sempit di sisi kiri.
export const CONTROL_POINTS = [
  [150, 168], [330, 128], [560, 124], [790, 124], [1010, 140],
  [1150, 192], [1192, 332], [1132, 470], [1010, 560],
  [830, 610], [700, 656], [560, 622], [420, 556],
  [260, 596], [118, 536], [96, 386], [100, 258],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
    (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
    (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
    (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
    (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

// Membangun sample rapat di sepanjang loop. Setiap sample menyimpan posisi,
// sudut jalan, dan jarak kumulatif dari garis start/finish (sample 0).
export function buildTrack() {
  const pts = CONTROL_POINTS;
  const n = pts.length;
  const per = 48;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < per; k++) {
      raw.push(catmullRom(p0, p1, p2, p3, k / per));
    }
  }
  const samples = [];
  let length = 0;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i];
    const b = raw[(i + 1) % raw.length];
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    if (i > 0) {
      const p = raw[i - 1];
      length += Math.hypot(a[0] - p[0], a[1] - p[1]);
    }
    samples.push({ x: a[0], y: a[1], angle, dist: length });
  }
  // Tutup loop: jarak dari sample terakhir kembali ke sample 0.
  const last = raw[raw.length - 1];
  length += Math.hypot(raw[0][0] - last[0], raw[0][1] - last[1]);
  return { samples, count: samples.length, length };
}

// Sample pada jarak tertentu di sepanjang trek (membungkus per putaran).
export function sampleAt(track, distance) {
  const d = ((distance % track.length) + track.length) % track.length;
  const s = track.samples;
  let lo = 0;
  let hi = s.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (s[mid].dist <= d) lo = mid; else hi = mid - 1;
  }
  return s[lo];
}

// Sample terdekat dari sebuah titik, dicari di jendela sekitar petunjuk
// terakhir supaya murah dan tidak melompat ke sisi trek yang lain.
// Mengembalikan { index, lateral, along, dist } — lateral bertanda:
// positif berarti di kanan arah jalan.
export function nearestSample(track, x, y, hintIndex) {
  const s = track.samples;
  const n = s.length;
  const window = 64;
  let best = -1;
  let bestD2 = Infinity;
  for (let k = -window; k <= window; k++) {
    const i = (((hintIndex + k) % n) + n) % n;
    const dx = s[i].x - x;
    const dy = s[i].y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  // Mobil yang terlempar jauh dari trek (misalnya setelah spin atau
  // keluar jalur) tidak lagi ketemu di jendela — pindai seluruh trek
  // supaya petunjuknya terkunci kembali, bukan tersangkut di sample lama.
  if (bestD2 > 60 * 60) {
    return nearestSampleFull(track, x, y);
  }
  return sampleInfo(track, x, y, best, bestD2);
}

// Sama seperti nearestSample, tapi memindai seluruh trek — dipakai saat
// mobil ditempatkan dari nol (misalnya setup screenshot), ketika belum
// ada petunjuk indeks yang benar.
export function nearestSampleFull(track, x, y) {
  const s = track.samples;
  let best = -1;
  let bestD2 = Infinity;
  for (let i = 0; i < s.length; i++) {
    const dx = s[i].x - x;
    const dy = s[i].y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  return sampleInfo(track, x, y, best, bestD2);
}

function sampleInfo(track, x, y, index, d2) {
  const smp = track.samples[index];
  const dx = x - smp.x;
  const dy = y - smp.y;
  const lateral = -Math.sin(smp.angle) * dx + Math.cos(smp.angle) * dy;
  return { index, lateral, along: smp.dist, dist: Math.sqrt(d2) };
}

// Posisi dunia dari jarak sepanjang trek + offset lateral.
export function pointAt(track, distance, lateral) {
  const smp = sampleAt(track, distance);
  const nx = -Math.sin(smp.angle);
  const ny = Math.cos(smp.angle);
  return { x: smp.x + nx * lateral, y: smp.y + ny * lateral, angle: smp.angle };
}

// Kelengkungan jalan di depan: rata-rata perubahan sudut per piksel.
// Dipakai AI untuk mengerem lebih awal sebelum tikungan tajam.
export function curvatureAhead(track, distance, lookAhead) {
  const a0 = sampleAt(track, distance).angle;
  const a1 = sampleAt(track, distance + lookAhead).angle;
  let d = a1 - a0;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d / lookAhead;
}
