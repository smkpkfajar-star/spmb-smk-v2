# Ubah data pendaftar

Tujuan: salah isi bisa dibetulkan tanpa mengedit Google Sheets manual.

- Petugas verifikasi/superadmin: tombol "Ubah data" di Verifikasi Berkas. Semua data diri + NISN. Tercatat di riwayat.
- Siswa: bagian "Data diri" di halaman siswa, hanya selama status Pending. Tanpa NISN.
- Jurusan tidak termasuk (nomor pendaftaran memuat kode jurusan).
- NISN = login siswa: fungsi `ganti_nisn` (SQL 10); password tetap. NISN yang sudah dipakai ditolak.

## Pendekatan
A. NISN hanya oleh petugas (dipilih). B. Siswa boleh ganti NISN sendiri: ditolak, bisa memakai NISN orang lain / lupa login.

Batasan: kunci Sheetson ada di browser, jadi pembatasan siswa hanya di tampilan (kondisi lama).
