# Potongan biaya: voucher dan kartu bonus

## Tujuan
Bendahara mencatat asal potongan biaya siswa baru tanpa salah isi: lewat voucher
bernomor 001–200 atau kartu bonus yang dibawa siswa lama.

## Keputusan panitia
- Hanya bendahara yang mengisi. Formulir pendaftaran online tidak berubah.
- Jenis potongan dipilih lewat dropdown: Tidak ada, Voucher, Kartu bonus.
- Voucher dan kartu bonus sama-sama memotong Rp 100.000 untuk siswa baru.
- Kartu bonus mencatat nama siswa lama yang membawa. Satu siswa lama boleh membawa
  lebih dari satu siswa baru.
- Reward untuk siswa pembawa diurus di luar aplikasi dan tidak ditampilkan.

## Bukan bagian pekerjaan ini
Hitungan reward, jumlah bawaan per siswa, dan perubahan cara akses database.

## Dialog Keuangan
- **Jenis potongan** menentukan isian yang muncul:
  - Voucher: **Nomor seri** (ketik `7` menjadi `007`).
  - Kartu bonus: **Dibawa oleh**, dicari dengan mengetik nama atau NIS.
- **Potongan biaya** terisi Rp 100.000 (Rp 0 untuk Tidak ada) saat jenisnya diganti,
  dan masih bisa diubah untuk pengecualian.
- Isian "Status voucher" dihapus: nomor yang lolos pemeriksaan otomatis `Valid`.

## Voucher hanya sekali pakai
- Begitu nomor diketik, di bawah isian tampil hasil pemeriksaan: tersedia, sudah
  dipakai (dengan nama dan nomor pendaftaran pemakainya), atau tidak terdaftar.
- Nomor terkunci pada siswa yang memakainya. Nomor baru bebas lagi hanya bila
  bendahara mengganti nomor atau jenis potongan siswa tersebut (salah ketik).
- Siswa yang mundur atau ditolak tidak otomatis membebaskan nomornya.

## Pemeriksaan saat menyimpan
- Nomor voucher harus ada di sheet `Kode_Voucher`.
- Nomor yang sudah dipakai siswa lain ditolak, dengan nama pemakainya. Diperiksa
  dari data terbaru, bukan salinan di layar.
- Nama pembawa harus dipilih dari sheet `Siswa`.
- Bila sheet atau kolom belum ada, muncul pesan yang menyebut namanya. Isian
  pembayaran tetap bisa dipakai.

## Tabel dan laporan
- Kolom "Voucher" menjadi "Potongan dari": nomor voucher atau nama pembawa.
- Angka atas "voucher pending" diganti "voucher terpakai: N / jumlah di sheet".
- Saringan "Voucher" menjadi saringan jenis potongan.
- Laporan unduhan memuat jenis potongan, nomor voucher, dan nama pembawa.
- Tombol "Daftar voucher" menampilkan semua nomor: tersedia, atau sudah dipakai
  beserta pemakainya.

## Data di spreadsheet (disiapkan panitia)
| Sheet | Kolom |
|---|---|
| `Siswa` (baru) | `nis`, `nama`, `kelas` |
| `Kode_Voucher` (baru) | `nomor` |
| `Keuangan_Voucher` | tambah `jenisPotongan`, `dibawaOleh` |

Data lama yang sudah punya potongan tetapi belum punya jenis tidak diubah, kecuali
bendahara mengganti jenisnya.

## Pendekatan pencarian nama pembawa
1. **Kotak ketik dengan saran bawaan browser (dipilih).** Ringan dan jalan di HP.
2. Daftar pencarian buatan sendiri: tampilan lebih bisa diatur, kode lebih banyak.
3. Dropdown biasa: terlalu panjang untuk ratusan siswa.

Nama pembawa disimpan sebagai `Nama · Kelas · NIS` agar nama kembar tidak tertukar.
