// hud.js — Antarmuka: bar atas (putaran, posisi, waktu, kecepatan),
// strip progres balapan, lampu start, layar judul, jeda, dan hasil.
//
// HUD sengaja digambar di atas trek, bukan menutupinya: bar atas setinggi
// 64px, trek mulai di bawahnya, jadi jalan selalu terlihat penuh.

import { LAP_COUNT } from './track.js';

export function fmtTime(t) {
  if (!t || !isFinite(t)) return '--:--.--';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(16, 18, 24, 0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function drawHud(ctx, race) {
  const player = race.cars[0];
  const order = race.order;
  const pos = order.indexOf(player) + 1;

  // Bar atas.
  ctx.fillStyle = 'rgba(14, 16, 22, 0.92)';
  ctx.fillRect(0, 0, 1280, 64);
  ctx.fillStyle = '#e8b400';
  ctx.fillRect(0, 64, 1280, 3);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  // Putaran.
  ctx.fillStyle = '#8b93a3';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.fillText('PUTARAN', 20, 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText(`${Math.min(player.lap, LAP_COUNT)}/${LAP_COUNT}`, 20, 46);

  // Posisi.
  ctx.fillStyle = '#8b93a3';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.fillText('POSISI', 150, 20);
  ctx.fillStyle = pos <= 3 ? '#7dff9b' : '#ffffff';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText(`${pos}/${race.cars.length}`, 150, 46);

  // Waktu balapan + lap terbaik.
  ctx.fillStyle = '#8b93a3';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.fillText('WAKTU', 280, 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText(fmtTime(race.time), 280, 46);
  ctx.fillStyle = '#8b93a3';
  ctx.font = '11px Arial, sans-serif';
  ctx.fillText(`Lap terbaik ${fmtTime(player.bestLap)}`, 430, 46);

  // Strip progres: semua mobil sebagai titik di sepanjang satu putaran.
  const bx = 640;
  const bw = 300;
  ctx.fillStyle = '#8b93a3';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.fillText('PROGRES PUTARAN', bx, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(bx, 30, bw, 5);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(bx + ((player.distance % race.track.length) / race.track.length) * bw - 1, 26, 2, 13);
  for (const c of race.cars) {
    const fx = bx + ((c.distance % race.track.length) / race.track.length) * bw;
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(fx, 32, c.isPlayer ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Kecepatan besar di kanan.
  const kmh = Math.round(Math.abs(player.speed) * 0.42);
  ctx.textAlign = 'right';
  ctx.fillStyle = player.offTrack ? '#ffb13e' : '#ffffff';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText(`${kmh}`, 1210, 36);
  ctx.fillStyle = '#8b93a3';
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.fillText('km/jam', 1260, 36);
  ctx.textAlign = 'left';
  if (player.offTrack) {
    ctx.fillStyle = '#ffb13e';
    ctx.font = 'bold 11px Arial, sans-serif';
    ctx.fillText('OFF-TRACK!', 1120, 56);
  }
}

// Lampu start: tiga merah lalu hijau saat GO.
export function drawCountdown(ctx, race) {
  if (race.phase !== 'countdown') return;
  const step = Math.floor(race.countdown / 0.8);
  const cx = 640;
  const cy = 300;
  panel(ctx, cx - 150, cy - 60, 300, 120);
  for (let i = 0; i < 3; i++) {
    const lit = step === 2 - i;
    ctx.fillStyle = lit ? '#ff2e2e' : 'rgba(255, 46, 46, 0.25)';
    ctx.beginPath();
    ctx.arc(cx - 70 + i * 70, cy - 10, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(step >= 0 ? ['3', '2', '1'][Math.max(0, 2 - step)] || 'SIAP…' : '', cx, cy + 38);
  ctx.textAlign = 'left';
}

export function drawGo(ctx, race) {
  if (race.goFlash <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, race.goFlash);
  ctx.fillStyle = '#7dff9b';
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GO!', 640, 300);
  ctx.restore();
  ctx.textAlign = 'left';
}

export function drawMessage(ctx, race) {
  if (!race.message || race.messageTime <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, race.messageTime);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 5;
  ctx.strokeText(race.message, 640, 150);
  ctx.fillText(race.message, 640, 150);
  ctx.restore();
  ctx.textAlign = 'left';
}

export function drawTitle(ctx, race) {
  // Panel judul di tengah; trek dan mobil di grid tetap terlihat.
  ctx.fillStyle = 'rgba(10, 12, 18, 0.45)';
  ctx.fillRect(0, 64, 1280, 656);

  panel(ctx, 290, 150, 700, 400);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8b400';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText('SIRKUIT NGARAI PASIR  •  5 PUTARAN  •  5 PEMBALAP', 640, 195);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px Arial, sans-serif';
  ctx.fillText('DUNE RIDGE', 640, 255);
  ctx.fillStyle = '#12b5a5';
  ctx.font = 'bold 58px Arial, sans-serif';
  ctx.fillText('GRAND PRIX', 640, 315);

  ctx.fillStyle = '#c8ccd6';
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText('Balapan top-down di ngarai pasir. Kalahkan empat rival,', 640, 365);
  ctx.fillText('jaga kecepatan di tikungan, dan finis di podium.', 640, 388);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText('↑ ↓ ← → / WASD  mengemudi      SPASI  drift      P  jeda      R  ulang', 640, 430);

  // Tombol mulai.
  const pulse = 0.75 + Math.sin(race.titleTime * 4) * 0.25;
  ctx.fillStyle = `rgba(232, 180, 0, ${pulse})`;
  ctx.beginPath();
  ctx.roundRect(490, 460, 300, 56, 10);
  ctx.fill();
  ctx.fillStyle = '#181410';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText('▶  MULAI BALAPAN', 640, 489);
  ctx.textAlign = 'left';
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10, 12, 18, 0.6)';
  ctx.fillRect(0, 64, 1280, 656);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('JEDA  —  tekan P untuk lanjut', 640, 360);
  ctx.textAlign = 'left';
}

export function drawResults(ctx, race) {
  const player = race.cars[0];
  const pos = race.order.indexOf(player) + 1;
  const won = pos <= 3;
  ctx.fillStyle = 'rgba(10, 12, 18, 0.55)';
  ctx.fillRect(0, 64, 1280, 656);

  panel(ctx, 340, 110, 600, 470);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#7dff9b' : '#ff6b5e';
  ctx.font = 'bold 46px Arial, sans-serif';
  ctx.fillText(won ? 'MENANG — PODIUM!' : 'KALAH — DI LUAR PODIUM', 640, 165);
  ctx.fillStyle = '#c8ccd6';
  ctx.font = '17px Arial, sans-serif';
  ctx.fillText(
    won ? `Kamu finis di posisi ${pos} dari 5. Trofi ngarai jadi milikmu!`
        : `Kamu finis di posisi ${pos} dari 5. Coba lagi — rem lebih awal di hairpin!`,
    640, 200,
  );

  // Klasemen akhir.
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillStyle = '#8b93a3';
  ctx.fillText('KLASEMEN AKHIR', 390, 240);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(390, 252, 500, 2);
  let y = 285;
  race.order.forEach((c, i) => {
    const gap = c.finished ? fmtTime(c.finishTime) : `+${(race.projectedGap(c)).toFixed(1)} dtk`;
    ctx.fillStyle = c.isPlayer ? '#e8b400' : '#ffffff';
    ctx.font = 'bold 19px Arial, sans-serif';
    ctx.fillText(`${i + 1}.`, 390, y);
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(440, y - 6, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.isPlayer ? '#e8b400' : '#ffffff';
    ctx.font = '19px Arial, sans-serif';
    ctx.fillText(`${c.name}  #${c.number}`, 460, y);
    ctx.textAlign = 'right';
    ctx.fillText(c.finished ? gap : gap, 890, y);
    ctx.textAlign = 'left';
    y += 34;
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#8b93a3';
  ctx.font = '15px Arial, sans-serif';
  ctx.fillText('Waktu balapanmu: ' + fmtTime(player.finishTime || race.time), 640, 480);
  ctx.fillStyle = '#e8b400';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText('Tekan R atau klik untuk balapan lagi', 640, 520);
  ctx.textAlign = 'left';
}
