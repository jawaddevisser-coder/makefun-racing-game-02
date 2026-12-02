// render.js — Semua gambar: gurun, trek, mobil, asap, dan percikan.
//
// Trek digambar sebagai polyline tebal mengikuti sample garis tengah:
// bahu luar, aspal, garis tepi, garis tengah putus-putus, curb merah-putih
// di tikungan tajam, dan garis start/finish kotak-kotak. Mobil digambar
// sebagai bodi membulat dengan nomor — tiap pembalap beda warna dan bentuk
// kap sehingga mudah dibedakan dari satu screenshot.

import { TRACK_HALF, TRACK_WIDTH } from './track.js';

export function makeDecor(seed) {
  // Dekorasi gurun yang deterministik: batu, kaktus, dan semak.
  // Ditempatkan jauh dari trek (dicek terhadap sample terdekat).
  let s = seed;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const decor = [];
  for (let i = 0; i < 46; i++) {
    decor.push({
      x: 30 + rnd() * 1220,
      y: 80 + rnd() * 620,
      r: 3 + rnd() * 9,
      kind: rnd() < 0.4 ? 'cactus' : rnd() < 0.6 ? 'rock' : 'bush',
      shade: 0.75 + rnd() * 0.4,
    });
  }
  return decor;
}

function pathOf(ctx, samples) {
  ctx.beginPath();
  ctx.moveTo(samples[0].x, samples[0].y);
  for (let i = 1; i < samples.length; i++) ctx.lineTo(samples[i].x, samples[i].y);
  ctx.closePath();
}

export function drawBackground(ctx, decor, track) {
  // Pasir gurun dengan gradasi hangat.
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, '#e8c07c');
  g.addColorStop(0.55, '#dfb268');
  g.addColorStop(1, '#cf9a4e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 720);

  // Bintik pasir.
  ctx.fillStyle = 'rgba(120, 80, 30, 0.10)';
  for (let i = 0; i < decor.length; i++) {
    const d = decor[i];
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bebatuan ngarai di tepi luar kanvas.
  ctx.fillStyle = '#b06a3b';
  const rocks = [[40, 700, 90], [1240, 690, 80], [60, 90, 60], [1220, 95, 70], [640, 705, 110]];
  for (const [x, y, r] of rocks) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#96522c';
  for (const [x, y, r] of rocks) {
    ctx.beginPath();
    ctx.arc(x - r * 0.25, y - r * 0.2, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dekorasi yang tidak menabrak trek.
  for (const d of decor) {
    let near = false;
    for (let i = 0; i < track.samples.length; i += 6) {
      const smp = track.samples[i];
      const dx = smp.x - d.x;
      const dy = smp.y - d.y;
      if (dx * dx + dy * dy < (TRACK_HALF + 26) * (TRACK_HALF + 26)) { near = true; break; }
    }
    if (near) continue;
    ctx.save();
    ctx.translate(d.x, d.y);
    if (d.kind === 'cactus') {
      ctx.fillStyle = `rgba(46, 125, 60, ${d.shade})`;
      ctx.fillRect(-3, -16, 6, 20);
      ctx.fillRect(-11, -8, 8, 5);
      ctx.fillRect(3, -12, 8, 5);
    } else if (d.kind === 'rock') {
      ctx.fillStyle = `rgba(140, 90, 50, ${d.shade})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, d.r, d.r * 0.65, 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(110, 130, 50, ${d.shade})`;
      ctx.beginPath();
      ctx.arc(0, 0, d.r * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function drawTrack(ctx, track) {
  const s = track.samples;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Bahu jalan (kerikil terang).
  pathOf(ctx, s);
  ctx.strokeStyle = '#cbb98f';
  ctx.lineWidth = TRACK_HALF * 2 + 16;
  ctx.stroke();

  // Aspal.
  pathOf(ctx, s);
  ctx.strokeStyle = '#33373e';
  ctx.lineWidth = TRACK_HALF * 2;
  ctx.stroke();

  // Garis tepi putih.
  pathOf(ctx, s);
  ctx.strokeStyle = '#f2ead8';
  ctx.lineWidth = 3;
  ctx.setLineDash([]);
  // Dua garis tepi: gambar ulang dengan offset via dua stroke berbeda.
  ctx.save();
  ctx.strokeStyle = 'rgba(242, 234, 216, 0.9)';
  ctx.lineWidth = TRACK_HALF * 2 - 8;
  ctx.strokeStyle = '#33373e';
  ctx.lineWidth = TRACK_HALF * 2 - 12;
  ctx.stroke();
  ctx.restore();

  // Garis tengah putus-putus.
  pathOf(ctx, s);
  ctx.strokeStyle = 'rgba(242, 234, 216, 0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([16, 22]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Curb merah-putih di tikungan tajam (kelengkungan tinggi).
  for (let i = 0; i < s.length; i += 4) {
    const a = s[i];
    const b = s[(i + 8) % s.length];
    const turn = Math.abs(Math.atan2(Math.sin(b.angle - a.angle), Math.cos(b.angle - a.angle)));
    if (turn < 0.16) continue;
    const nx = -Math.sin(a.angle);
    const ny = Math.cos(a.angle);
    const seg = Math.floor(i / 4) % 2 === 0;
    ctx.fillStyle = seg ? '#d23c2e' : '#f5f0e6';
    ctx.save();
    ctx.translate(a.x + nx * (TRACK_HALF + 5), a.y + ny * (TRACK_HALF + 5));
    ctx.rotate(a.angle);
    ctx.fillRect(-4, -5, 8, 10);
    ctx.restore();
  }

  // Garis start/finish kotak-kotak (di sample 0, melintang penuh).
  const f = s[0];
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.angle + Math.PI / 2);
  for (let r = -2; r < 2; r++) {
    for (let c = 0; c < 8; c++) {
      const x = -TRACK_HALF + c * (TRACK_WIDTH / 8);
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f5f5';
      ctx.fillRect(x, r * 7, TRACK_WIDTH / 8, 7);
    }
  }
  ctx.restore();
}

export function drawSkids(ctx, skids) {
  ctx.strokeStyle = 'rgba(20, 18, 16, 0.55)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const k of skids) {
    ctx.globalAlpha = Math.max(0, k.life);
    ctx.beginPath();
    ctx.moveTo(k.x1, k.y1);
    ctx.lineTo(k.x2, k.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (1 + (1 - p.life / p.max) * 1.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Mobil: bayangan, bodi membulat dengan kap dan hidung, kaca depan,
// roda, dan nomor. Siluet tiap mobil sedikit berbeda lewat warna dan
// bentuk kap (player: garis sirip di atap).
export function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);

  // Bayangan.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(2, 3, 17, 10, car.angle, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(car.angle);

  // Roda.
  ctx.fillStyle = '#151515';
  ctx.fillRect(-11, -11, 9, 4);
  ctx.fillRect(-11, 7, 9, 4);
  ctx.fillRect(6, -11, 9, 4);
  ctx.fillRect(6, 7, 9, 4);

  // Bodi.
  ctx.fillStyle = car.color;
  ctx.beginPath();
  ctx.roundRect(-16, -9, 32, 18, 6);
  ctx.fill();
  ctx.fillStyle = car.dark;
  ctx.beginPath();
  ctx.roundRect(6, -8, 9, 16, 3);
  ctx.fill();

  // Kap dan kaca.
  ctx.fillStyle = 'rgba(20, 30, 45, 0.85)';
  ctx.beginPath();
  ctx.roundRect(-4, -6, 9, 12, 3);
  ctx.fill();
  if (car.isPlayer) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(-14, -1.2, 10, 2.4);
  }

  // Nomor di atap.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number), -8, 0.5);

  // Percikan tabrakan.
  if (car.spark > 0) {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + car.spark * 20;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
      ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 20);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawConfetti(ctx, confetti) {
  for (const c of confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.globalAlpha = Math.max(0, c.life);
    ctx.fillRect(-3, -2, 6, 4);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
