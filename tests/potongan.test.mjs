import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../assets/js/admin/potongan.js", import.meta.url), "utf8"), ctx);
const P = ctx.window.Potongan;

const daftar = [{ nomor: 1 }, { nomor: "7" }, { nomor: 200 }];
const uang = [
  { rowIndex: 2, namaLengkap: "Ani", noPendaftaran: "SPMB-1", kodeVoucher: 7 }, // sheet membuang nol di depan
  { rowIndex: 3, namaLengkap: "Budi", noPendaftaran: "SPMB-2", kodeVoucher: "-" },
];

test("seri: tiga digit; yang bukan angka = kosong", () => {
  assert.equal(P.seri("7"), "007");
  assert.equal(P.seri(200), "200");
  for (const v of ["", "-", "HEMAT", "0", "7a", undefined]) assert.equal(P.seri(v), "", String(v));
});
test("cekVoucher: tersedia, sudah dipakai, tidak terdaftar", () => {
  assert.equal(P.cekVoucher("1", daftar, uang, 3).ok, true);
  const pakai = P.cekVoucher("007", daftar, uang, 3);
  assert.equal(pakai.ok, false);
  assert.match(pakai.teks, /007 sudah dipakai oleh Ani \(SPMB-1\)/);
  assert.match(P.cekVoucher("250", daftar, uang, 3).teks, /tidak terdaftar/i);
  assert.match(P.cekVoucher("", daftar, uang, 3).teks, /isi nomor/i);
});
test("cekVoucher: nomor milik siswa itu sendiri tetap boleh", () => {
  assert.equal(P.cekVoucher("7", daftar, uang, 2).ok, true);
});
test("jumlahTerpakai: hanya nomor terdaftar, dihitung sekali", () => {
  assert.equal(P.jumlahTerpakai(daftar, [...uang, { kodeVoucher: "007" }, { kodeVoucher: "999" }]), 1);
});

const opsi = { daftar, rows: uang, pembawa: ["Citra · XI RPL · 123"], rowIndex: 3 };
test("susunPerubahan: voucher yang tersedia disimpan tiga digit dan Valid", () => {
  const c = P.susunPerubahan({ jenisPotongan: "Voucher" }, { jenisPotongan: "Voucher", kodeVoucher: "1" }, opsi);
  assert.deepEqual({ ...c }, { jenisPotongan: "Voucher", kodeVoucher: "001", statusVoucher: "Valid", dibawaOleh: "-", jenisPembawa: "-" });
});
test("susunPerubahan: voucher terpakai ditolak", () => {
  assert.throws(() => P.susunPerubahan({ kodeVoucher: "007" }, { jenisPotongan: "Voucher", kodeVoucher: "007" }, opsi), /sudah dipakai oleh Ani/);
});
test("susunPerubahan: kartu bonus wajib memilih nama dari daftar", () => {
  const after = { jenisPotongan: "Kartu bonus", dibawaOleh: "Citra · XI RPL · 123" };
  const c = P.susunPerubahan({ jenisPotongan: "Kartu bonus" }, after, opsi);
  assert.equal(c.dibawaOleh, "Citra · XI RPL · 123");
  assert.equal(c.kodeVoucher, "-");
  assert.equal(c.statusVoucher, "Tidak Ada");
  assert.throws(() => P.susunPerubahan({ dibawaOleh: "Citra" }, { jenisPotongan: "Kartu bonus", dibawaOleh: "Citra" }, opsi), /pilih nama/i);
});
test("susunPerubahan: kartu bonus dibawa siswa (bawaan bila jenis belum diisi)", () => {
  const after = { jenisPotongan: "Kartu bonus", dibawaOleh: "Citra · XI RPL · 123" };
  assert.equal(P.susunPerubahan({ jenisPotongan: "Kartu bonus" }, after, opsi).jenisPembawa, "Siswa");
  assert.throws(() => P.susunPerubahan({ jenisPembawa: "Siswa" }, { ...after, jenisPembawa: "Siswa", dibawaOleh: "Budi Luar" }, opsi), /pilih nama/i);
});
test("susunPerubahan: kartu bonus dibawa alumni atau orang luar cukup ditulis namanya", () => {
  for (const jp of ["Alumni", "Orang luar"]) {
    const c = P.susunPerubahan({ jenisPembawa: jp }, { jenisPotongan: "Kartu bonus", jenisPembawa: jp, dibawaOleh: "  Budi   Santoso " }, opsi);
    assert.equal(c.jenisPembawa, jp);
    assert.equal(c.dibawaOleh, "Budi Santoso");
    assert.equal(c.kodeVoucher, "-");
  }
  assert.throws(() => P.susunPerubahan({ jenisPembawa: "Alumni" }, { jenisPotongan: "Kartu bonus", jenisPembawa: "Alumni", dibawaOleh: " " }, opsi), /tulis nama/i);
  assert.throws(() => P.susunPerubahan({ jenisPembawa: "Alumni" }, { jenisPotongan: "Kartu bonus", jenisPembawa: "Alumni", dibawaOleh: "-" }, opsi), /tulis nama/i);
});
test("susunPerubahan: ganti ke voucher menghapus data pembawa", () => {
  const c = P.susunPerubahan({ jenisPotongan: "Voucher" }, { jenisPotongan: "Voucher", kodeVoucher: "1", jenisPembawa: "Alumni", dibawaOleh: "Budi" }, opsi);
  assert.equal(c.dibawaOleh, "-");
  assert.equal(c.jenisPembawa, "-");
});
test("susunPerubahan: kembali ke Tidak ada membebaskan nomor", () => {
  const c = P.susunPerubahan({ jenisPotongan: "Tidak ada" }, { jenisPotongan: "Tidak ada", kodeVoucher: "007" }, opsi);
  assert.equal(c.kodeVoucher, "-");
});
test("susunPerubahan: ubah pembayaran saja tidak menyentuh data potongan", () => {
  const c = P.susunPerubahan({ statusBiayaDaftar: "Lunas" }, { jenisPotongan: "Tidak ada", kodeVoucher: "007" }, opsi);
  assert.deepEqual({ ...c }, { statusBiayaDaftar: "Lunas" });
});
