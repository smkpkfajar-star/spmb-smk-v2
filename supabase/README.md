# Skrip database (Supabase)

Semua skrip dijalankan lewat **Supabase → SQL Editor → New query → tempel → Run**.

| File | Kapan dijalankan |
|---|---|
| `01-admin-setup.sql` | Sekali, saat menyiapkan proyek. Membuat peran petugas & aturan akses. Aman dijalankan ulang. |
| `02-nomor-pendaftaran.sql` | Sesudah file 01, dan **setiap kali file ini diperbarui**. Penomoran berkode jurusan (SPMB-2026-DKV-001, SPMB-2026-RPL-001, …; urut per jurusan, maks. 999) + pengaman nomor dobel (formulir melewati nomor yang sudah ada di sheet; tombol "Beri nomor baru" di Dashboard). Aman dijalankan ulang. |
| `03-pengaturan.sql` | Sesudah file 01 & 02. Tabel **pengaturan** untuk saklar di panel Superadmin → *Pengaturan situs*: **Pendaftaran SPMB dibuka/ditutup** dan **Pop-up promo nyala/mati**. Saat SPMB ditutup, database menolak nomor pendaftaran baru. Aman dijalankan ulang. |
| `04-riwayat.sql` | Sesudah file 01 (jalankan ulang bila versi lama sudah pernah dijalankan). Tabel **riwayat** untuk *Superadmin → Riwayat aktivitas* (tampil langsung/realtime): catatan siapa melakukan apa di panel admin. Petugas hanya bisa menambah (nama/peran/waktu diisi server), hanya superadmin yang bisa membaca, tidak ada yang bisa mengubah/menghapus. Aman dijalankan ulang. |
| `09-jadwal-tes.sql` | Sesudah file 03 & 06. Menambah baris **jadwal_tes** untuk kotak *Superadmin → Pengaturan situs → Jadwal tes*; isinya dicetak di kartu peserta. Aman dijalankan ulang. |
| `10-ganti-nisn.sql` | Sesudah file 01. Membolehkan petugas verifikasi/superadmin mengganti NISN siswa (login ikut berganti, password tetap) lewat *Verifikasi Berkas → Ubah data*. Aman dijalankan ulang. |
| `11-unggah-petugas.sql` | Sesudah file 01. Membolehkan petugas verifikasi/superadmin mengunggah berkas atas nama siswa (*Verifikasi Berkas → Unggah berkas*). Aman dijalankan ulang. |
| `perawatan/hapus-data-tes.sql` | Hanya **sebelum pendaftaran resmi dibuka**: menghapus akun tes dan mengembalikan nomor tiap jurusan ke 001. **Hapus dulu semua baris TES di keempat sheet Google.** Dikunci: bila sudah ada pendaftar asli, penghitung nomor tidak akan dikembalikan. |

> Jangan jalankan `perawatan/hapus-data-tes.sql` setelah pendaftaran resmi dibuka —
> penghitung nomor akan kembali ke awal.

Cek sisa kuota tiap jurusan:

```sql
select jurusan, berikut as terpakai, 999 - berikut as sisa
from public.penghitung_nomor order by jurusan;
-- (sisa = 999 - terpakai)
```

## Bila ada nomor pendaftaran dobel

Dashboard admin menampilkan kotak merah **"Nomor pendaftaran dobel"**. Pendaftar yang
daftar lebih dulu tetap memegang nomornya; tekan **Beri nomor baru** pada pendaftar
yang belakangan (superadmin/verifikasi). Nomor baru otomatis diganti di keempat sheet,
lalu WhatsApp terbuka dengan pesan siap kirim ke orang tua/siswa.

## Kolom tambahan di Google Sheets

Sheet `Keuangan_Voucher`: tambahkan kolom **`tglBayar`** (judul persis, huruf besar-kecil sama).
Terisi otomatis (format `dd-mm-yyyy`) saat bendahara menyimpan status **Lunas**; dipakai untuk
*Cetak rekap kas* per tanggal. Tanpa kolom ini rekap per tanggal tidak berfungsi, dan pembayaran
lama yang tidak punya tanggal hanya bisa dicetak lewat "Cetak semua yang terpilih".
