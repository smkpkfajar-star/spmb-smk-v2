import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../assets/js/admin/tugas.js", import.meta.url), "utf8"), ctx);
const T = ctx.window.Tugas;

const n = (no, extra = {}) => ({ noPendaftaran: no, ...extra });
const data = {
  daftar: [n("A"), n("B"), n("C"), n("D"), n("E")],
  verif: [
    n("A", { statusBerkas: "Sudah Unggah", statusPendaftaran: "Pending" }), // perlu diperiksa
    n("B", { statusBerkas: "Belum Unggah", statusPendaftaran: "Pending" }), // berkas belum ada
    n("C", { statusBerkas: "Berkas Terverifikasi", statusPendaftaran: "Diverifikasi" }), // berkas beres
    n("D", { statusBerkas: "Berkas Terverifikasi", statusPendaftaran: "Diverifikasi" }), // lengkap semua
    n("E", { statusBerkas: "Sudah Unggah", statusPendaftaran: "Ditolak" }), // ditolak: diabaikan
  ],
  uang: [
    n("A", { statusBiayaDaftar: "Belum Bayar" }),
    n("B", { statusBiayaDaftar: "-" }),
    n("C", { statusBiayaDaftar: "Belum Bayar" }),
    n("D", { statusBiayaDaftar: "Lunas" }),
    n("E", { statusBiayaDaftar: "Belum Bayar" }),
  ],
  fisik: [
    n("A", { statusTesFisik: "Belum Tes" }),
    n("B", { statusTesFisik: "-" }),
    n("C", { statusTesFisik: "Belum Tes" }),
    n("D", { statusTesFisik: "Lulus Tes" }),
    n("E", { statusTesFisik: "Belum Tes" }),
  ],
};
const ambil = (list, id) => (list.find((x) => x.id === id) || {}).jumlah;

test("verifikasi: berkas menunggu diperiksa, belum diunggah, siap diterima", () => {
  const t = T.hitung(data, "verifikasi");
  assert.equal(ambil(t, "berkas-periksa"), 1);
  assert.equal(ambil(t, "berkas-kosong"), 1);
  assert.equal(ambil(t, "siap-diterima"), 1);
});

test("keuangan: belum bayar tidak menghitung siswa ditolak", () => {
  const t = T.hitung(data, "keuangan");
  assert.equal(ambil(t, "belum-bayar"), 3); // A, B, C
});

test("tes fisik: hanya yang berkasnya sudah beres", () => {
  const t = T.hitung(data, "tes_fisik");
  assert.equal(ambil(t, "belum-tes"), 1); // C
});

test("superadmin melihat semua jenis; loket tidak ada tugas", () => {
  assert.ok(T.hitung(data, "superadmin").length >= 5);
  assert.equal(T.hitung(data, "jaga_loket").length, 0);
});

test("data kosong tidak error", () => {
  const t = T.hitung({ daftar: [], verif: [], uang: [], fisik: [] }, "superadmin");
  assert.ok(t.every((x) => x.jumlah === 0));
});

// ---- tren pendaftar per hari ----
const parse = (v) => { const d = new Date(String(v).replace(" ", "T") + "+07:00"); return isNaN(d) ? null : d; };

test("tren menghitung per hari WIB, mengisi hari kosong, dan menandai puncak", () => {
  const daftar = [
    { createdAt: "2027-01-10 23:30:00" }, // WIB 10 Jan
    { createdAt: "2027-01-10 08:00:00" },
    { createdAt: "2027-01-12 09:00:00" },
    { createdAt: "rusak" }, // diabaikan
  ];
  const t = T.tren(daftar, { hari: 4, akhir: new Date("2027-01-12T10:00:00+07:00"), parse });
  assert.equal(t.hari.length, 4);
  assert.equal(t.hari[0].tanggal, "2027-01-09");
  assert.equal(t.hari[1].jumlah, 2); // 10 Jan
  assert.equal(t.hari[2].jumlah, 0); // 11 Jan kosong
  assert.equal(t.hari[3].jumlah, 1);
  assert.equal(t.total, 3);
  assert.equal(t.puncak.tanggal, "2027-01-10");
  assert.equal(t.puncak.jumlah, 2);
});

test("tren: data kosong tidak error", () => {
  const t = T.tren([], { hari: 3, akhir: new Date("2027-01-12T10:00:00+07:00"), parse });
  assert.equal(t.total, 0);
  assert.equal(t.puncak, null);
  assert.equal(t.hari.length, 3);
});
