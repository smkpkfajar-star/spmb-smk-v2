import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../assets/js/admin/cetak.js", import.meta.url), "utf8"), ctx);
const C = ctx.window.Cetak;

test("kartuPeserta memuat data dan meloloskan HTML berbahaya", () => {
  const h = C.kartuPeserta([{ namaLengkap: "<b>Ani</b>", noPendaftaran: "SPMB-2026-RPL-001", _nisn: "123", jurusan1: "RPL", jurusan2: "-" }], { logo: "x.webp", tanggal: "1 Jan 2027" });
  assert.match(h, /SPMB-2026-RPL-001/);
  assert.match(h, /&lt;b&gt;Ani&lt;\/b&gt;/);
  assert.doesNotMatch(h, /<b>Ani<\/b>/);
  assert.match(h, /RPL/);
});

test("daftarHadir: satu baris per siswa, nomor urut, kolom tanda tangan", () => {
  const h = C.daftarHadir([{ namaLengkap: "Ani", noPendaftaran: "1", _jurusan: "RPL", _jk: "P" }, { namaLengkap: "Budi", noPendaftaran: "2", _jurusan: "DKV", _jk: "L" }], { judul: "Tes Fisik", tanggal: "1 Jan 2027" });
  assert.equal((h.match(/<tr class="isi">/g) || []).length, 2);
  assert.match(h, /Tanda tangan/);
  assert.match(h, /Jumlah peserta: 2/);
});

test("hitungKas menjumlah per metode, hanya yang lunas, plus potongan", () => {
  const k = C.hitungKas([
    { statusBiayaDaftar: "Lunas", metodePembayaran: "Tunai", nominalBayar: "Rp 150.000", potonganBiaya: "100000" },
    { statusBiayaDaftar: "Lunas", metodePembayaran: "Transfer", nominalBayar: 250000, potonganBiaya: "-" },
    { statusBiayaDaftar: "Lunas", metodePembayaran: "Tunai", nominalBayar: "250.000", potonganBiaya: "-" },
    { statusBiayaDaftar: "Belum Bayar", metodePembayaran: "-", nominalBayar: "-", potonganBiaya: "-" },
  ]);
  assert.equal(k.lunas, 3);
  assert.equal(k.belum, 1);
  assert.equal(k.total, 650000);
  assert.equal(k.perMetode.Tunai, 400000);
  assert.equal(k.perMetode.Transfer, 250000);
  assert.equal(k.potongan, 100000);
});

test("rekapKas menampilkan total dalam rupiah", () => {
  const h = C.rekapKas([{ namaLengkap: "Ani", noPendaftaran: "1", statusBiayaDaftar: "Lunas", metodePembayaran: "Tunai", nominalBayar: "250000", potonganBiaya: "-" }], { tanggal: "1 Jan 2027" });
  assert.match(h, /Rp 250\.000/);
  assert.match(h, /Tunai/);
});

test("tanggalISO membaca dd-mm-yyyy dan yyyy-mm-dd", () => {
  assert.equal(C.tanggalISO("05-01-2027"), "2027-01-05");
  assert.equal(C.tanggalISO("2027-01-05"), "2027-01-05");
  assert.equal(C.tanggalISO("-"), "");
  assert.equal(C.tanggalISO(undefined), "");
});

test("saringTanggalBayar hanya yang lunas pada tanggal itu", () => {
  const rows = [
    { statusBiayaDaftar: "Lunas", tglBayar: "05-01-2027" },
    { statusBiayaDaftar: "Lunas", tglBayar: "06-01-2027" },
    { statusBiayaDaftar: "Lunas", tglBayar: "-" },
    { statusBiayaDaftar: "Belum Bayar", tglBayar: "05-01-2027" },
  ];
  const h = C.saringTanggalBayar(rows, "2027-01-05");
  assert.equal(h.cocok.length, 1);
  assert.equal(h.tanpaTanggal, 1);
});

test("kartuPeserta menampilkan jadwal tes bila ada, dan tidak bila kosong", () => {
  const r = [{ namaLengkap: "Ani", noPendaftaran: "1" }];
  assert.match(C.kartuPeserta(r, { jadwal: "Senin 12 Jan 2027, 08.00" }), /Senin 12 Jan 2027, 08\.00/);
  assert.doesNotMatch(C.kartuPeserta(r, {}), /Jadwal tes/);
});

test("rekapKas memuat judul tanggal dan kolom tanggal bayar", () => {
  const h = C.rekapKas([{ namaLengkap: "Ani", noPendaftaran: "1", statusBiayaDaftar: "Lunas", metodePembayaran: "Tunai", nominalBayar: "100000", potonganBiaya: "-", tglBayar: "05-01-2027" }], { tanggal: "x", judulTanggal: "Tanggal bayar: 5 Jan 2027" });
  assert.match(h, /Tanggal bayar: 5 Jan 2027/);
  assert.match(h, /05-01-2027/);
});

test("lulusTahap: hanya yang benar-benar lewat tahapnya", () => {
  assert.ok(C.lulusTahap("berkas", { statusBerkas: "Berkas Terverifikasi", statusPendaftaran: "Pending" }));
  assert.ok(C.lulusTahap("berkas", { statusPendaftaran: "Diverifikasi" }));
  assert.equal(C.lulusTahap("berkas", { statusBerkas: "Sudah Unggah", statusPendaftaran: "Diterima" }), ""); // Diterima karena bayar ≠ berkas dicek
  assert.equal(C.lulusTahap("berkas", { statusBerkas: "Berkas Terverifikasi", statusPendaftaran: "Ditolak" }), "");
  assert.ok(C.lulusTahap("fisik", { statusTesFisik: "Lulus Tes" }));
  assert.equal(C.lulusTahap("fisik", { statusTesFisik: "Tidak Lulus" }), "");
  assert.equal(C.lulusTahap("bayar", { statusBiayaDaftar: "Belum Bayar" }), "");
  assert.equal(C.lulusTahap("bayar", { statusBiayaDaftar: "Lunas" }), "Lunas");
  assert.equal(C.lulusTahap("bayar", { statusBiayaDaftar: "Dicicil", nominalBayar: 1000000 }, 3850000), "Dicicil · sisa Rp 3.850.000");
});

test("buktiTahap: satu lembar per siswa yang lulus, data aman", () => {
  const h = C.buktiTahap([{ namaLengkap: "<i>Ani</i>", noPendaftaran: "1", _nisn: "123", statusTesFisik: "Lulus Tes" }, { namaLengkap: "Budi", statusTesFisik: "Belum Tes" }], { tahap: "fisik", petugas: "Pak Joko" });
  assert.equal((h.match(/class="kartu"/g) || []).length, 1);
  assert.match(h, /Tes Fisik/);
  assert.match(h, /Pak Joko/);
  assert.match(h, /0000000123/);
  assert.doesNotMatch(h, /<i>Ani|Budi/);
});
