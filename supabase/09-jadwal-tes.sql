-- ============================================================
-- Jadwal tes yang dicetak di kartu peserta (Superadmin → Pengaturan situs → Jadwal tes)
--
--   jadwal_tes (teks) : mis. "Senin, 12 Januari 2027, 08.00 WIB di SMK Tamansiswa Jetis".
--                       Kosong = kartu peserta dicetak tanpa baris jadwal.
--
-- Jalankan SESUDAH 03 dan 06. Supabase → SQL Editor → New query → Run. Aman diulang.
-- ============================================================

insert into public.pengaturan (kunci, nilai) values ('jadwal_tes', true)
on conflict (kunci) do nothing;
