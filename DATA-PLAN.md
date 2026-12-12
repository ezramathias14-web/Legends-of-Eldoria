# Data Plan

## Context provenance
- `Semua teks, dialog, menu, tutorial, quest, notifikasi, dan deskripsi permainan wajib menggunakan Bahasa Indonesia.` (permintaan verbatim; seluruh UI dan narasi berbahasa Indonesia)
- `Jadi... kau akhirnya terbangun. Aku tidak tahu siapa dirimu sebenarnya. Namun, tujuh segel telah melemah.` (permintaan verbatim; dialog pembuka pria berjubah di Ashenfall dipakai persis)
- Arahan tambahan pemilik: riset di `~/workspace/research_notes/deep-research-next-tailwind-shadcn-motio-20261207-1243/` (pola komponen UI + transisi halus), `deep-research-supabase-prisma-20261207-1301/` (kepemilikan ditegakkan di kode server tiap action karena RLS tidak otomatis pada ORM), `deep-research-mindustry-phaser-examples-20261207-1325/` (progression loop, ekonomi sumber daya, state konsisten), `deep-research-phaser-threejs-20261207-1253/` (prinsip feedback visual: animasi dadu/transisi combat, bukan canvas penuh). Dipakai sebagai pola, bukan disalin mentah.
- Pola game pemilik sebelumnya: SIDEQUEST (XP/level server-enforced, XP sekali), Rental Empire & Hotel Nusantara Tycoon (ekonomi masuk akal), NOIR Studio (UI premium gelap aksen terbatas), JAKTRANS & SOMEWHERE (kejujuran data: label jujur, tanpa fitur fiktif seolah nyata).
- Catatan platform dari pemilik: runtime web artifact (React + SQLite/Drizzle, akun terikat identitas platform), bukan Next.js/Supabase; tidak ada login/register terpisah, tidak ada API key. DM adalah mesin aturan di server; jangan mengklaim AI percakapan langsung. Multiplayer room code, shared state di database, pembaruan berkala (polling), validasi giliran di server mencegah dua tindakan mengubah world state bersamaan.

## Tested sources
Tidak ada sumber eksternal runtime. Seluruh konten dunia (7 wilayah, NPC, monster, item, 30+ quest) adalah konten orisinal yang ditulis di katalog server (`server/src/catalog.ts`) dan di-seed sebagai data statis kode, bukan baris database karangan tentang pengguna. Identitas pemain dari `ctx.viewer` SDK (local userId / peer museId) — diverifikasi dari `node_modules/@hatch/space-sdk/dist/server-contract.d.ts`.

## Image slots
- Hero landing + latar Ashenfall: 1 ilustrasi dark fantasy yang digenerate build-time dengan `media.generate_image` ke `client/src/assets/`, gaya lukisan (bukan foto), tanpa teks/logo. Dunia fiktif orisinal sehingga tidak ada foto nyata yang relevan; wilayah lain memakai ornamen simbol teks dan warna khas, bukan gambar karangan per wilayah.

## Long-term data behavior
- **Refresh policy**: Tidak ada data eksternal; tidak ada jadwal refresh. Multiplayer memakai polling berkala + invalidasi query setelah mutasi.
- **Growth**: Campaign, karakter, event, memori, pesan party, dan lemparan dadu tumbuh per tindakan pemain; event dibaca terbatas (terbaru) agar ringan.
- **Ordering**: Event dan pesan kronologis; initiative combat menurun.
- **Time semantics**: Timestamp penyimpanan adalah instants; ditampilkan relatif/lokal seperlunya.

## Rejected approaches
- **Tried**: Next.js + Supabase + login/register sesuai teks master prompt.
  **Why rejected**: Runtime artifact adalah React + SQLite/Drizzle dengan identitas platform; arahan tambahan pemilik menegaskan kejujuran platform ini di dalam game.
- **Tried**: DM berbasis model percakapan (ctx.inference) untuk narasi bebas.
  **Why rejected**: Arahan pemilik eksplisit: DM mesin aturan server, dadu server, narasi template kaya kontekstual, tanpa klaim AI percakapan langsung. Ini juga menjamin dadu/statistik tidak dikarang.

## Redesign & polish (2026-12-12)
- Arahan pemilik: premium dark fantasy, NO AI SLOP — pertahankan identitas hitam-keemasan, tingkatkan ke kualitas studio indie premium. Implementasi klien saja (`client/src/App.tsx`, `client/src/theme.css`); logika, actions, dan skema tidak berubah.
- Sistem desain: sudut tegas (radius 3px), garis rambut brass, ornamen belah ketupat/pip segel, emas hanya untuk elemen penting, satu set ikon SVG garis konsisten (emoji dihapus seluruhnya dari UI), Cinzel + Spectral.
- Landing: hero sinematik layar penuh (ilustrasi Ashenfall yang sama: bulan, tujuh menara, desa, siluet berjubah) dengan kabut melayang, bara api, zoom lambat; judul editorial rata kiri; tiga menu utama bernomor Romawi dengan hierarki berbeda; tujuh wilayah sebagai daftar kronik editorial; statistik dihitung dari katalog nyata.
- Pembuat karakter: ritual tujuh tahap (Identitas, Ras, Kelas, Latar Belakang, Atribut, Perlengkapan, Peneguhan) dengan rel langkah lengket dan pip poin atribut.
- Gameplay: narasi Dungeon Master sebagai pusat (drop cap, gaya per jenis event), spanduk lokasi (ilustrasi hanya untuk Ashenfall; wilayah lain pola belah ketupat berwarna wilayah — tanpa gambar karangan), lembar karakter tabel ramping, jurnal quest, peta, tas/toko/crafting, party/chat, combat berbingkai crimson, overlay d20 SVG. Animasi selektif; `prefers-reduced-motion` dan pengaturan Kurangi Animasi mematikan kabut/bara/zoom/dadu.
