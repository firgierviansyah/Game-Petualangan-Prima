# Petualangan Prima 3D

Game petualangan 3D untuk siswa SMP dengan tema **Teori Bilangan**: bilangan prima, faktorisasi prima, dan kelipatan/saringan (Eratosthenes).
Stack: **Vite + React + TypeScript + Three.js 0.160** (Three.js dipakai langsung tanpa wrapper, supaya minim konflik versi).

## Cara menjalankan di VS Code
1. Pasang **Node.js 18+** (cek: `node -v`).
2. Buka folder proyek di VS Code (`File > Open Folder`), lalu buka terminal (`Ctrl+``).
3. Jalankan:
   ```bash
   npm install
   npm run dev
   ```
4. Browser terbuka otomatis di `http://localhost:5173`. Gunakan Chrome/Edge/Firefox terbaru dengan WebGL aktif.

Perintah lain: `npm run build` (build produksi), `npm run preview`, `npm run typecheck` (cek tipe TypeScript).

## Alur permainan
Lobby (nama + karakter) → Peta tahap → Tahap → Hasil (bintang) → tahap berikutnya / ulangi / peta / lobby.
Nama, karakter, koin, bintang, rekor, dan status suara tersimpan di `localStorage` (kunci `petualangan-prima-3d.v1`).
Untuk mengulang dari nol, hapus kunci itu lewat DevTools > Application > Local Storage.

| Wilayah | Tahap | Tantangan |
|---|---|---|
| Lembah Lompatan Prima | 1–3 | Lompati pijakan bernomor. Prima aman, komposit retak. Ada pijakan bergerak dan checkpoint. |
| Benteng Faktorisasi | 4–7 | Bagi segel (12, 60, 210, 360) dengan bola faktor prima sambil menghindari drone. |
| Menara Saringan | 8–10 | Tiap gelombang punya bilangan kunci. Redam kelipatannya, jangan salah sentuh yang bukan. |
| Mode Tantangan Acak | terbuka setelah tahap 3 selesai | Ronde acak tanpa akhir, kesulitan naik, skor dan rekor tersimpan. |

Bintang: Lompat = jumlah jatuh (≤1 jatuh 3★, ≤4 jatuh 2★). Segel dan Saringan = sisa nyawa (nyawa segel 4, nyawa menara 5).

## Kontrol
- **WASD / Panah**: jalan · **Spasi**: lompat · **E / klik / tombol E**: aksi · **Seret mouse/sentuh**: putar kamera · **R / tombol 📷**: reset kamera · **Esc / P**: jeda
- Layar sentuh: joystick kiri, tombol Aksi dan Lompat di kanan.
- Tombol **❓ Bantuan** menjeda game, menampilkan panduan dan konsep singkat, serta tombol **Beri aku petunjuk**.
- **Ganti Karakter / Lobby** tersedia di menu jeda, bantuan, hasil, dan peta.

## Karakter
Penjelajah (seimbang), Pelompat (lompat tinggi), Penjaga Cahaya (jangkauan aksi 1,45×), Pelari Bayangan (lari 1,25× lebih cepat).

## Struktur kode
```
src/
  App.tsx            alur layar, progres, mode bertahan
  stages.ts          data 10 tahap, wilayah, generator ronde acak
  storage.ts audio.ts mathx.ts types.ts
  components/        Lobby, StageMap, Game (HUD + overlay), Joystick
  engine/
    Engine.ts        renderer, kamera, input, fisika pemain, loop
    character.ts     4 karakter low-poly + animasi
    world.ts Particles.ts lobbyScene.ts
    modes/run.ts seal.ts sieve.ts   tiga jenis tantangan
```
Menambah tahap: tambahkan objek baru di `STAGES` (`src/stages.ts`) dengan `mode` `run`, `seal`, atau `sieve` beserta parameternya.

## Pemecahan masalah
- Layar hitam / error WebGL: aktifkan akselerasi perangkat keras di browser.
- Tidak ada suara: klik sekali di halaman dulu (aturan browser) dan cek tombol 🔊.
- HP lambat: kecilkan jendela browser atau kurangi `mapSize` bayangan di `Engine.ts`.
