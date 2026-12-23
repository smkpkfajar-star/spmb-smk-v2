-- ============================================================
-- 10-ganti-nisn.sql — petugas mengganti NISN = mengganti akun login siswa
-- (password tetap). Jalankan sesudah file 01. Aman dijalankan ulang.
-- ============================================================
create or replace function public.ganti_nisn(p_lama text, p_baru text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- NISN 10 angka; nol di depan bisa hilang di spreadsheet
  v_lama text := lpad(coalesce(p_lama, ''), 10, '0') || '@siswa.spmb.local';
  v_baru text := p_baru || '@siswa.spmb.local';
  v_id uuid;
begin
  if not exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role::text in ('superadmin', 'verifikasi')
  ) then
    raise exception 'Hanya superadmin atau petugas verifikasi yang boleh mengganti NISN';
  end if;
  if coalesce(p_baru, '') !~ '^[0-9]{10}$' then
    raise exception 'NISN baru harus 10 angka';
  end if;
  if exists (select 1 from auth.users where email = v_baru) then
    raise exception 'NISN % sudah dipakai akun lain', p_baru;
  end if;
  update auth.users set email = v_baru, updated_at = now()
   where email = v_lama returning id into v_id;
  if v_id is null then
    raise exception 'Akun siswa dengan NISN lama tidak ditemukan';
  end if;
  update auth.identities
     set identity_data = jsonb_set(identity_data, '{email}', to_jsonb(v_baru)), updated_at = now()
   where user_id = v_id and provider = 'email';
end;
$$;

revoke all on function public.ganti_nisn(text, text) from public, anon;
grant execute on function public.ganti_nisn(text, text) to authenticated;
