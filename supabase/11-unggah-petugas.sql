-- ============================================================
-- 11-unggah-petugas.sql — petugas verifikasi/superadmin boleh mengunggah
-- berkas atas nama siswa, hanya ke folder petugas/<id-petugas>/.
-- Jalankan sesudah file 01. Aman dijalankan ulang.
-- ============================================================
drop policy if exists "petugas unggah berkas siswa" on storage.objects;
create policy "petugas unggah berkas siswa"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'berkas-spmb'
  and (storage.foldername(name))[1] = 'petugas'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role::text in ('superadmin', 'verifikasi')
  )
);
