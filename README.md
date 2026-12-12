# Legends of Eldoria: The Forgotten Prophecy

Game RPG teks bergaya Dungeons & Dragons berbahasa Indonesia. Pemain membuat
karakter, menjelajahi tujuh wilayah Eldoria, menyelesaikan quest bercabang,
dan bertarung dalam combat turn-based dengan sistem dadu d20 yang dilempar di
server.

## Fitur

- **Pembuatan karakter**: 7 ras (Manusia, Elf, Dark Elf, Dwarf, Orc,
  Halfling, Dragonborn), 8 kelas (Warrior, Mage, Rogue, Paladin, Ranger,
  Cleric, Bard, Warlock), 6 latar belakang, distribusi atribut point-buy
  27 poin untuk STR, DEX, CON, INT, WIS, CHA.
- **Sistem D&D**: ability check, saving throw, attack roll, damage roll,
  inisiatif, Armor Class, proficiency bonus, advantage/disadvantage,
  critical hit, slot sihir, kondisi, istirahat singkat dan panjang,
  death saving throw. DC dari 5 (sangat mudah) sampai 30 (legendaris).
- **Level 1–20** dengan XP dari quest, combat, eksplorasi, penemuan, dan
  interaksi sosial; skill tree per kelas.
- **Combat turn-based**: serangan, sihir, item, dodge, dash, disengage,
  help, hide, interact; musuh dengan pola serangan berbeda; boss berfase.
- **Open world**: 7 wilayah (Valoria, Sylvandor, Drakmor, Ashkar, Noctis,
  Abyss, Celestia) dan 22 lokasi, peta dunia interaktif, dungeon, rahasia.
- **Quest**: 30 quest utama bercabang dengan 3 akhir cerita, plus quest
  sampingan, rahasia, bounty, guild, pendamping, dan legendaris.
- **NPC**: 15 NPC dengan kepribadian, motivasi, dialog dinamis delapan
  pendekatan (bicara, bertanya, mengancam, bernegosiasi, berbohong,
  membujuk, menawarkan bantuan, menyerang), dan reputasi.
- **Item dan ekonomi**: rarity Common sampai Mythic, inventory, equipment,
  gold, toko, crafting pandai besi dan alkimia.
- **Single player** ditemani NPC pendamping Lyra, dan **multiplayer**
  dengan kode room sampai 6 pemain: party, chat, quest dan dunia bersama,
  validasi giliran di server.
- **Dungeon Master** berupa mesin aturan di server yang menafsirkan
  tindakan bebas berbahasa Indonesia, memvalidasi aturan, melempar dadu,
  dan menyampaikan hasil sebagai narasi. Memori campaign tersimpan di
  database dan autosave berjalan di server.

Campaign dimulai di desa Ashenfall yang diserang makhluk misterius, dengan
simbol kuno di gerbang desa dan tujuh segel yang mulai melemah.

## Teknologi

- Frontend: React + TypeScript, desain dark fantasy medieval
  (hitam kecokelatan, charcoal, antique gold, warm ivory, dark crimson),
  mobile-first, animasi menghormati `prefers-reduced-motion`.
- Backend: server actions TypeScript dengan validasi penuh di server;
  dadu, HP, gold, dan reward tidak pernah dipercaya dari frontend.
- Database: SQLite dengan Drizzle ORM; skema di `server/src/schema.ts`,
  migrasi di `drizzle/`.

Game ini dibangun dan berjalan di runtime web artifact Muse: akun pemain
terikat identitas platform, jadi tidak ada login terpisah dan tidak ada API
key yang perlu dikonfigurasi.

## Catatan snapshot

Repo ini adalah snapshot source teks dari game yang berjalan. Yang tidak
ikut ter-push:

- Aset gambar biner (ilustrasi hero Ashenfall dan ikon) karena snapshot
  hanya membawa file teks UTF-8.
- `app.db` dan file turunannya karena berisi data pemain.
- Output build, cache, dan file harness internal.

Lihat `DATA-PLAN.md` untuk rencana data dan arsitektur permainan.
