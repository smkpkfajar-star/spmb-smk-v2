import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../assets/js/umum/sheetson.js", import.meta.url), "utf8"), ctx);
vm.runInContext(readFileSync(new URL("../assets/js/admin/ui.js", import.meta.url), "utf8"), ctx);
const { filterRows, changedFields, toCsv, badgeTone } = ctx.window.AdminUI;

const rows = [
  { noPendaftaran: "SPMB-111111", namaLengkap: "Budi Santoso", nisn: 99990011, statusPendaftaran: "Pending" },
  { noPendaftaran: "SPMB-222222", namaLengkap: "Siti Aminah", nisn: "0012345678", statusPendaftaran: "Diterima" },
];
const names = (r) => [...r.map((x) => x.namaLengkap)];

test("filterRows: cari nama tanpa beda huruf besar/kecil", () => {
  assert.deepEqual(names(filterRows(rows, "budi", {})), ["Budi Santoso"]);
});
test("filterRows: cari nomor pendaftaran sebagian", () => {
  assert.deepEqual(names(filterRows(rows, "222", {})), ["Siti Aminah"]);
});
test("filterRows: NISN ber-nol cocok dengan yang tersimpan sebagai angka", () => {
  assert.deepEqual(names(filterRows(rows, "0099990011", {})), ["Budi Santoso"]);
  assert.deepEqual(names(filterRows(rows, "12345678", {})), ["Siti Aminah"]);
});
test("filterRows: filter status persis, kosong = semua", () => {
  assert.deepEqual(names(filterRows(rows, "", { statusPendaftaran: "Diterima" })), ["Siti Aminah"]);
  assert.equal(filterRows(rows, "", { statusPendaftaran: "" }).length, 2);
});

test("changedFields hanya kolom yang berubah", () => {
  const before = { statusBerkas: "Sudah Unggah", catatanAdmin: "-", tinggiBadan: 160 };
  const after = { statusBerkas: "Berkas Terverifikasi", catatanAdmin: "-", tinggiBadan: "160" };
  assert.deepEqual({ ...changedFields(before, after) }, { statusBerkas: "Berkas Terverifikasi" });
});

test("toCsv: BOM, kutip, koma, baris baru", () => {
  const csv = toCsv([{ a: 'Kata "x"', b: "1,2\nbaris" }], [
    { key: "a", label: "Kolom A" },
    { key: "b", label: "Kolom B" },
  ]);
  assert.equal(csv, '﻿Kolom A,Kolom B\r\n"Kata ""x""","1,2\nbaris"\r\n');
});

test("badgeTone mengenali status", () => {
  assert.equal(badgeTone("Diterima"), "ok");
  assert.equal(badgeTone("Lunas"), "ok");
  assert.equal(badgeTone("Ditolak"), "bad");
  assert.equal(badgeTone("Gagal Unggah"), "bad");
  assert.equal(badgeTone("Pending"), "wait");
  assert.equal(badgeTone("Belum Bayar"), "wait");
  assert.equal(badgeTone("Tidak Ada"), "wait");
  assert.equal(badgeTone("Tidak Lulus"), "bad");
});

test("paginate: 25 per halaman, halaman dibatasi", () => {
  const { paginate } = ctx.window.AdminUI;
  const rows = Array.from({ length: 60 }, (_, i) => ({ i }));
  const p1 = paginate(rows, 1, 25);
  assert.equal(p1.pages, 3);
  assert.equal(p1.items.length, 25);
  assert.equal(p1.items[0].i, 0);
  const p3 = paginate(rows, 3, 25);
  assert.equal(p3.items.length, 10);
  assert.equal(p3.items[0].i, 50);
  assert.equal(paginate(rows, 9, 25).page, 3);
  assert.equal(paginate(rows, 0, 25).page, 1);
  assert.equal(paginate([], 1, 25).pages, 1);
});

test("sortRows: teks & angka, naik/turun, tidak mengubah aslinya", () => {
  const { sortRows } = ctx.window.AdminUI;
  const rows = [{ n: "budi", t: 160 }, { n: "Ani", t: 9 }, { n: "citra", t: "" }];
  assert.deepEqual([...sortRows(rows, "n", "asc").map((r) => r.n)], ["Ani", "budi", "citra"]);
  assert.deepEqual([...sortRows(rows, "t", "desc").map((r) => r.t)], [160, 9, ""]);
  assert.equal(rows[0].n, "budi");
});

test("tabTitle menambahkan jumlah pendaftar baru", () => {
  const { tabTitle } = ctx.window.AdminUI;
  assert.equal(tabTitle("Verifikasi — Admin SPMB", 0), "Verifikasi — Admin SPMB");
  assert.equal(tabTitle("Verifikasi — Admin SPMB", 3), "(3) Verifikasi — Admin SPMB");
  assert.equal(tabTitle("(2) Verifikasi — Admin SPMB", 5), "(5) Verifikasi — Admin SPMB");
});

test("hitungDiterima: hanya status Diterima, jurusan dari Data_Pendaftar lewat NISN", () => {
  const { hitungDiterima } = ctx.window.AdminUI;
  const daftar = [
    { nisn: "0012345678", noPendaftaran: "A1", jurusan1: "RPL" },
    { nisn: "22", noPendaftaran: "A2", jurusan1: "dkv" },
    { nisn: "33", noPendaftaran: "A3", jurusan1: "TKR" },
    { nisn: "44", noPendaftaran: "A4", jurusan1: "XYZ" },
  ];
  const verif = [
    { nisn: "12345678", noPendaftaran: "A1", statusPendaftaran: "Diterima" }, // nol di depan hilang di sheet
    { nisn: "22", noPendaftaran: "A2", statusPendaftaran: " diterima " },
    { nisn: "33", noPendaftaran: "A3", statusPendaftaran: "Diverifikasi" },
    { nisn: "44", noPendaftaran: "A4", statusPendaftaran: "Diterima" }, // jurusan tak dikenal diabaikan
    { nisn: "55", noPendaftaran: "A5", statusPendaftaran: "Ditolak" },
  ];
  assert.deepEqual({ ...hitungDiterima(verif, daftar) }, { DKV: 1, RPL: 1, TITL: 0, TKR: 0, TSM: 0 });
});

test("hitungDiterima: tanpa daftar memakai kolom _jurusan; data kosong aman", () => {
  const { hitungDiterima } = ctx.window.AdminUI;
  const hasil = hitungDiterima([{ noPendaftaran: "B1", statusPendaftaran: "Diterima", _jurusan: "TSM" }, { noPendaftaran: "B2", statusPendaftaran: "Diterima", _jurusan: "TSM" }], null);
  assert.deepEqual({ ...hasil }, { DKV: 0, RPL: 0, TITL: 0, TKR: 0, TSM: 2 });
  assert.deepEqual({ ...hitungDiterima(null, null) }, { DKV: 0, RPL: 0, TITL: 0, TKR: 0, TSM: 0 });
});

test("badgeTone: Mengundurkan Diri berwarna info (bukan merah/hijau)", () => {
  assert.equal(badgeTone("Mengundurkan Diri"), "info");
  assert.equal(badgeTone("Ditolak"), "bad");
});

test("angkaRupiah: titik ribuan dan 'Rp' diterima sebagai nominal penuh", () => {
  const { angkaRupiah } = ctx.window.AdminUI;
  assert.equal(angkaRupiah("250000"), 250000);
  assert.equal(angkaRupiah("250.000"), 250000);
  assert.equal(angkaRupiah("1.500.000"), 1500000);
  assert.equal(angkaRupiah(" Rp 250.000 "), 250000);
  assert.equal(angkaRupiah("0"), 0);
});
test("angkaRupiah: tulisan yang meragukan ditolak (null), bukan ditebak", () => {
  const { angkaRupiah } = ctx.window.AdminUI;
  for (const t of ["250,000", "250.00", "2.50000", "-5000", "250rb", "Rp"]) assert.equal(angkaRupiah(t), null, t);
});

test("ketikRupiah: angka yang diketik langsung berbentuk Rp", () => {
  const { ketikRupiah } = ctx.window.AdminUI;
  assert.equal(ketikRupiah("2"), "Rp 2");
  assert.equal(ketikRupiah("Rp 2.0000"), "Rp 20.000");
  assert.equal(ketikRupiah("250000"), "Rp 250.000");
  assert.equal(ketikRupiah("Rp 02"), "Rp 2");
  assert.equal(ketikRupiah("Rp "), "");
  assert.equal(ketikRupiah("abc"), "");
  assert.equal(ketikRupiah("250.000,00"), "Rp 250.000"); // sen yang ditempel tidak ikut jadi nominal
});
test("nilaiRupiah: angka atau teks dari sheet; yang tak terbaca = 0", () => {
  const { nilaiRupiah } = ctx.window.AdminUI;
  assert.equal(nilaiRupiah(2000000), 2000000);
  assert.equal(nilaiRupiah("2.000.000"), 2000000);
  for (const v of ["-", "", undefined, null, "lunas", -5]) assert.equal(nilaiRupiah(v), 0, String(v));
});
test("peringatanBelumLunas: hanya saat Terdaftar padahal belum lunas", () => {
  const { peringatanBelumLunas } = ctx.window.AdminUI;
  assert.match(peringatanBelumLunas("Terdaftar", {}, { statusBiayaDaftar: "Belum Bayar" }).teks, /belum lunas/i);
  assert.equal(peringatanBelumLunas("Terdaftar", {}, { statusBiayaDaftar: "Lunas" }), null);
  assert.equal(peringatanBelumLunas("Belum Terdaftar", {}, { statusBiayaDaftar: "Belum Bayar" }), null);
});

test("nisnTampil: dari baris sendiri atau dari Data_Pendaftar, nol di depan dikembalikan", () => {
  const { nisnTampil } = ctx.window.AdminUI;
  assert.equal(nisnTampil({ nisn: "0098765432" }), "0098765432");
  assert.equal(nisnTampil({ nisn: 98765432 }), "0098765432");
  assert.equal(nisnTampil({ _nisn: "0012345678" }), "0012345678");
  assert.equal(nisnTampil({ nisn: "-", _nisn: "0012345678" }), "0012345678");
  assert.equal(nisnTampil({}), "-");
});

test("peringatanKuota: hanya saat jurusan penuh atau terlampaui", () => {
  const daftar = [{ nisn: "1", jurusan1: "RPL" }, { nisn: "2", jurusan1: "RPL" }, { nisn: "3", jurusan1: "DKV" }];
  const verif = daftar.map((r) => ({ nisn: r.nisn, statusPendaftaran: "Diterima" }));
  const p = (kuota, j = "RPL") => ctx.window.AdminUI.peringatanKuota(j, kuota, verif, daftar);
  assert.equal(p(3), "");
  assert.equal(p(null), "");
  assert.match(p(2), /RPL sekarang penuh: 2 dari 2/);
  assert.match(p(1), /RPL terlampaui: 2 diterima, kuota 1/);
  assert.equal(p(1, ""), "");
});

test("peringatanBelumLunas: di Verifikasi status bayar dibaca dari sheet Keuangan", () => {
  const { peringatanBelumLunas } = ctx.window.AdminUI;
  const baris = (s) => ({ _lintas: { Keuangan_Voucher: { statusBiayaDaftar: s } } });
  assert.equal(peringatanBelumLunas("Terdaftar", baris("Lunas"), {}), null);
  assert.match(peringatanBelumLunas("Terdaftar", baris("Belum Bayar"), {}).teks, /belum lunas/i);
});
