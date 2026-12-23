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
