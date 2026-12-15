# Fastest Top-10 Word Frequency Sprint in Node

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/c/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/Auuuaa/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636-entry/rank.svg)](https://make.fun/c/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/Auuuaa/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636-entry/reward.svg)](https://make.fun/c/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Solver `main.ts` (Node 22, standard library only) untuk bounty make.fun
"Fastest Top-10 Word Frequency Sprint in Node": membaca satu file teks ASCII
dari direktori input (`MAKEFUN_INPUT_DIR`, fallback `/input`), menghitung
frekuensi kata `[a-z]+`, lalu menulis 10 kata terbanyak ke direktori output
(`MAKEFUN_OUTPUT_DIR`, fallback `/output`) sebagai `<word> <count>` per baris,
diurutkan count menurun lalu kata menaik secara leksikografis (byte order).
Bila kata distinct kurang dari sepuluh, semuanya ditulis.

Pendekatan: file dibaca sekali sebagai Buffer. Satu lintasan byte-per-byte
memindai kata; kata sampai 10 huruf dikemas injektif menjadi satu integer
base-32 (5 bit per huruf plus sentinel panjang), jadi tidak ada alokasi
string per kemunculan dan tidak ada risiko dua kata berbeda tergabung oleh
tabrakan hash — hash hanya memilih slot, kesetaraan selalu kunci penuh.
Kata 1–3 huruf dihitung di array direct-indexed berdasarkan kunci itu,
kata 4–10 huruf di hash table open-addressing kecil berkunci integer
terkemas, dan kata lebih dari 10 huruf sebagai string di `Map`. Pemilihan
top-10 adalah partial selection: hanya sepuluh kandidat terbaik yang
dipertahankan selama iterasi atas kata distinct, dengan tie-break
leksikografis dihitung dari kunci terkemas yang dinormalisasi ke panjang
yang sama (kata yang menjadi awalan kata lain terurut lebih dulu), jadi
tidak ada sort penuh atas semua kata distinct. Hanya kata pemenang yang
di-decode kembali menjadi string untuk output. Untuk file sangat besar
yang kata-katanya sangat panjang rata-rata (diputuskan dari sampel awal
file), pemisahan kata memakai regex native dan counting string di `Map`,
karena pada bentuk itu scan byte-per-byte yang mendominasi.

make.fun referral: j8zsssgk
