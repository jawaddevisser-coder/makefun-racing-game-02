[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/jawaddevisser-coder/makefun-racing-game-02/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/jawaddevisser-coder/makefun-racing-game-02/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

# Dune Ridge Grand Prix

Balapan top-down di Sirkuit Ngarai Pasir: trek gurun berbentuk loop dengan straight panjang, gelombang S, dan hairpin sempit di sisi kiri. Lima pembalap, lima putaran, satu trofi. Kalahkan empat rival — Rimba, Seroja, Badai, dan Lumba — dan finis di podium.

Entry untuk kompetisi [best-racing-game-20261202-2000](https://make.fun/c/best-racing-game-20261202-2000) di make.fun.

## Cara main

Buka `game/index.html` di desktop Chrome, atau jalankan `node serve.ts` lalu buka http://localhost:8080.

- **↑ ↓ ← → / WASD** — mengemudi (gas, rem/mundur, belok)
- **Spasi** — drift (handbrake)
- **P** — jeda, **R** — ulang balapan, **M** — bisu
- Klik tombol **MULAI BALAPAN** di layar judul, atau tekan Enter.

## Yang ada di dalam game

- **Trek yang dikenali dari satu screenshot** — seluruh loop terlihat dalam satu frame, lengkap dengan garis start/finish kotak-kotak, curb merah-putih di tikungan, dan garis tengah putus-putus.
- **Lap counter, speed readout, dan posisi** — HUD atas menampilkan putaran (1–3), posisi (1–5), waktu, lap terbaik, dan kecepatan km/jam, plus strip progres semua mobil dalam satu putaran.
- **Garis finis yang bermakna** — lima putaran penuh; finis di podium (1–3) berarti menang, finis 4–5 berarti kalah, lengkap dengan klasemen akhir dan selisih waktu.
- **Cara kalah** — keluar trek melambat di pasir, menabrak pembatas dengan keras membuat mobil spin-out, dan drift yang gagal membuang waktu di tikungan.
- **Lawan AI yang berbeda-beda** — tiap pembalap punya kecepatan puncak dan jalur sendiri, mengerem lebih awal sebelum tikungan tajam, dan rubber-band ringan menjaga rombongan tetap rapat.
- **Start yang terasa seperti start** — lampu 3-2-1, bunyi bip, lalu GO; suara mesin sintetis mengikuti kecepatan (WebAudio, tanpa file).

## Struktur kode

- `main.ts` — titik masuk: menyalin `game/` + `screenshots/` dan menulis `dossier.json`.
- `game/src/track.js` — garis tengah trek (Catmull-Rom), sampling, progres putaran.
- `game/src/physics.js` — fisika mobil: akselerasi, drift, off-track, dinding, spin-out.
- `game/src/drivers.js` — AI pembalap + urutan balapan.
- `game/src/render.js` — gambar gurun, trek, mobil, asap, dan percikan.
- `game/src/hud.js` — HUD, layar judul, lampu start, dan klasemen akhir.
- `game/src/audio.js` — suara sintetis WebAudio.
- `game/src/game.js` — mesin balapan: fase, grid start, partikel, pesan.
- `game/src/shots.js` — setup deterministik untuk screenshot.
- `game/src/main.js` — bootstrap, loop, dan input.

Game ini statis dan offline: tidak ada permintaan jaringan, tidak ada aset luar. Semua file yang dimuat ada di bawah `game/`.

## Lisensi

MIT — lihat [LICENSE](LICENSE).
