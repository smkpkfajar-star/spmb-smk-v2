import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../assets/js/umum/gabung-berkas.js", import.meta.url), "utf8"), ctx);
const { jenisDariUrl, namaGabungan, muatDi } = ctx.window.GabungBerkas;

test("jenisDariUrl: pdf, jpg, png dikenali; lainnya tidak didukung", () => {
  assert.equal(jenisDariUrl("https://x/y/ijazah-1.pdf"), "pdf");
  assert.equal(jenisDariUrl("https://x/y/foto.JPG?t=1"), "jpg");
  assert.equal(jenisDariUrl("https://x/y/foto.jpeg"), "jpg");
  assert.equal(jenisDariUrl("https://x/y/foto.png"), "png");
  assert.equal(jenisDariUrl("https://x/y/foto.webp"), null);
  assert.equal(jenisDariUrl(""), null);
});

test("namaGabungan: nama berkas aman dari nomor pendaftaran", () => {
  assert.equal(namaGabungan("SPMB-2026-RPL-013"), "Berkas-SPMB-2026-RPL-013.pdf");
  assert.equal(namaGabungan("a/b c"), "Berkas-a-b-c.pdf");
  assert.equal(namaGabungan(""), "Berkas-SPMB.pdf");
});

test("muatDi: pas ukuran halaman, tidak diperbesar, rata tengah", () => {
  // gambar 100x50 di halaman 595x842 dengan margin 36: tidak diperbesar melewati ukuran aslinya
  const a = muatDi(100, 50, 595, 842, 36);
  assert.equal(a.w, 100);
  assert.equal(a.h, 50);
  // gambar besar 2000x1000 mengecil sampai lebar area (523)
  const b = muatDi(2000, 1000, 595, 842, 36);
  assert.ok(Math.abs(b.w - 523) < 0.01);
  assert.ok(Math.abs(b.h - 261.5) < 0.01);
  assert.ok(b.x >= 36 - 0.01);
});
