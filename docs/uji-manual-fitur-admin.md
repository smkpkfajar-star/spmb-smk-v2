# Uji manual fitur admin tahap 1–6

Tes otomatis (`npm test`) hanya menguji aturan hitungan. Tampilan dan sambungan ke Google Sheets /
Supabase belum pernah dijalankan di browser, jadi semua langkah di bawah perlu dicoba sekali.

## Persiapan (sekali)
- [ ] Buka situs dengan akun **superadmin**. Siapkan juga akun `verifikasi`, `keuangan`, `tes_fisik`.
- [ ] Gunakan **data tes** (nama diawali "TES"), jangan data pendaftar asli. Siapkan minimal 5 baris
      dengan campuran status: ada yang berkas belum diunggah, sudah diunggah, lunas, belum bayar,
      lulus tes, Diterima, Ditolak; minimal 2 baris punya nomor WA orang tua, 1 baris tanpa nomor.
- [ ] Sheet `Keuangan_Voucher`: tambahkan kolom **`tglBayar`** (judul persis).
- [ ] Supabase SQL Editor: jalankan `supabase/09-jadwal-tes.sql`.
- [ ] Buka konsol browser (F12 → Console) dan pantau: **tidak boleh ada error merah** saat mencoba.
- [ ] Ulangi bagian tampilan di layar **HP** (atau mode responsif F12) untuk tahap 2.

---

## Tahap 1 — Dashboard "Perlu ditindak"
Login tiap peran lalu buka Dashboard.

| Peran | Yang harus tampil | Cek |
|---|---|---|
| verifikasi | Berkas menunggu diperiksa, Belum mengunggah berkas, Lengkap siap ditetapkan Diterima | [ ] |
| keuangan | Belum membayar biaya daftar, Lengkap siap ditetapkan Diterima | [ ] |
| tes_fisik | Siap dites fisik (berkas beres, belum dites) | [ ] |
| superadmin | Semua jenis di atas | [ ] |
| jaga_loket | Tidak ada bagian "Perlu ditindak" | [ ] |

- [ ] Angka cocok dengan hitungan manual dari sheet (hitung 1 jenis sampai yakin).
- [ ] Siswa **Ditolak / Mengundurkan Diri / Diterima** tidak ikut terhitung.
- [ ] Klik kartu → pindah ke modul yang benar.
- [ ] Ubah satu status di modul, kembali ke Dashboard → angka ikut berubah.
- [ ] Jenis yang jumlahnya 0 tidak ditampilkan.

## Tahap 2 — Aksi massal (modul Verifikasi dan Keuangan)
**Pilih baris**
- [ ] Kotak centang muncul di tiap baris (tabel laptop) dan di kartu (HP).
- [ ] Centang 2 baris → bar "2 dipilih" muncul dengan tombol aksi.
- [ ] "Pilih semua N hasil" memilih semua hasil filter/pencarian (bukan hanya halaman ini).
- [ ] Ganti halaman / filter → pilihan tidak hilang tanpa sebab; "Batal pilih" mengosongkan.
- [ ] Modul **Tes Fisik** hanya punya aksi cetak; modul **Loket/Superadmin** tanpa kotak centang.

**Kirim WhatsApp (Verifikasi)**
- [ ] Dialog menampilkan isi pesan yang bisa diedit dan daftar orang tua.
- [ ] Siswa tanpa nomor WA tertulis "Tanpa nomor WA (dilewati)".
- [ ] Tekan **Kirim** → tab WhatsApp terbuka dengan pesan berisi nama & nomor yang benar.
- [ ] Setelah Kirim: tombol jadi "Terkirim ✓" dan kolom tanggal follow-up di sheet terisi.
- [ ] Baris "Catatan: …" hanya ada bila siswa punya catatan.

**Ubah status (Verifikasi)**
- [ ] Pilihan status **tidak** memuat "Diterima".
- [ ] Pilih satu status → Terapkan → konfirmasi → progres → pesan "Selesai: N diubah".
- [ ] Sheet `Verifikasi_Berkas` benar-benar berubah; siswa "Mengundurkan Diri" dilewati.
- [ ] Tanpa memilih status apa pun → muncul pesan "Pilih minimal satu status".

**Ingatkan bayar (Keuangan)**
- [ ] Hanya siswa belum lunas yang masuk antrean; bila semua lunas muncul pemberitahuan.

**Riwayat** (Superadmin → Riwayat aktivitas)
- [ ] Tiap aksi massal tercatat ("Massal: …") dengan jumlah pendaftar.

## Tahap 3 — Cetak dokumen
Untuk tiap cetakan, pakai **pratinjau cetak** (kertas A4, tanpa header/footer browser).

- [ ] **Kartu peserta** (Verifikasi): 2 kolom, tiap kartu utuh (tidak terpotong antar halaman), ada logo,
      nomor pendaftaran besar, nama, NISN, pilihan 1 & 2.
- [ ] **Daftar hadir** (Tes Fisik): nomor urut benar, kolom tanda tangan cukup lebar, jumlah peserta di bawah.
- [ ] **Rekap kas** (Keuangan): hanya yang Lunas; subtotal Tunai/Transfer dan total cocok dengan hitungan
      kalkulator; total potongan benar; ada baris tanda tangan bendahara.
- [ ] Nama berisi karakter aneh (`<`, `&`, tanda kutip) tercetak apa adanya, tidak merusak halaman.
- [ ] Dialog cetak terbuka tanpa tab/popup baru dan tidak diblokir browser.

## Tahap 4 — Umumkan hasil seleksi (Verifikasi)
Siapkan: 2 siswa Diterima, 1 Ditolak, 1 Pending (semua punya nomor WA tes milik Anda sendiri).

- [ ] Centang keempatnya → **Umumkan hasil (WA)**.
- [ ] Ada **dua** kotak pesan: Diterima dan Ditolak; Pending dilewati dan jumlahnya disebut.
- [ ] Setiap orang tua mendapat template sesuai statusnya.
- [ ] Matikan saklar *Hasil seleksi diumumkan* (Superadmin → Pengaturan situs) → buka dialog lagi →
      muncul **peringatan merah/kuning** bahwa hasil belum diumumkan. Nyalakan lagi → peringatan hilang.
- [ ] Teks template sudah Anda baca dan sesuai kebijakan sekolah (edit bila perlu di kotak pesan).

## Tahap 5 — Grafik tren dan cadangan
- [ ] Dashboard: grafik "Pendaftar per hari" tampil; tombol **14 hari / 30 hari** berfungsi.
- [ ] Arahkan kursor ke batang → tooltip "tanggal: N pendaftar"; hari kosong tetap ada (batang nol).
- [ ] Jumlah pada grafik cocok dengan jumlah pendaftar per tanggal di sheet `Data_Pendaftar`
      (periksa terutama pendaftar sekitar pukul 23.00–01.00; harus masuk hari menurut WIB).
- [ ] Superadmin → Unduh data → **Cadangkan semua (1 file Excel)**: berkas `Cadangan-SPMB-….xlsx`
      terunduh dengan **4 sheet**, jumlah baris sama dengan sheet aslinya.
- [ ] Setelah mencadangkan, kartu kuning "Data belum pernah dicadangkan" di Dashboard superadmin hilang.
      (Untuk menguji muncul lagi: hapus kunci `spmb-admin-cadangan-terakhir` di DevTools → Application → Local Storage.)

## Tahap 6 — Tanggal bayar, rekap per tanggal, jadwal tes
**Tanggal bayar** (Keuangan)
- [ ] Ubah siswa belum lunas → **Lunas** → simpan → sheet kolom `tglBayar` terisi `dd-mm-yyyy` hari ini.
- [ ] **PENTING:** pastikan simpan status Lunas **tidak error** (kalau error, kolom `tglBayar` belum ada/ditolak
      Sheetson → hentikan dan kabari).
- [ ] Ubah lagi ke Belum Bayar → `tglBayar` jadi `-`.
- [ ] Ekspor Excel/PDF memuat kolom "Tanggal bayar".

**Rekap kas per tanggal**
- [ ] Centang beberapa siswa → Cetak rekap kas → dialog tanggal menampilkan "N lunas pada tanggal itu".
- [ ] "Cetak untuk tanggal itu" → hanya pembayaran tanggal itu; judul cetakan menyebut tanggalnya.
- [ ] Tanggal tanpa pembayaran → pesan "Tidak ada pembayaran lunas pada tanggal itu".
- [ ] Pembayaran lama tanpa tanggal terhitung dalam keterangan, dan ikut tercetak lewat
      "Cetak semua yang terpilih".

**Jadwal tes**
- [ ] Superadmin → Pengaturan situs → kotak **Jadwal tes** ada (jika tidak ada: SQL 09 belum dijalankan).
- [ ] Isi jadwal → Simpan → pesan berhasil; muat ulang halaman → isi tetap.
- [ ] Cetak kartu peserta → baris **Jadwal tes** muncul. Kosongkan jadwal → cetak lagi → baris hilang.

---

## Kalau ada yang gagal
Catat: tahap & fitur, peran akun, apa yang dilakukan, apa yang terjadi vs yang diharapkan, dan salin
pesan error merah dari konsol (F12). Kirim ke saya; jangan sertakan password atau data pendaftar asli.
