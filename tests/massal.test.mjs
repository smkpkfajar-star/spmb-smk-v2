import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../assets/js/admin/massal.js", import.meta.url), "utf8"), ctx);
const M = ctx.window.Massal;

test("toWa menormalkan nomor Indonesia", () => {
  assert.equal(M.toWa("0812-3456 789"), "628123456789");
  assert.equal(M.toWa("+62 812 3456"), "628123456");
  assert.equal(M.toWa("8123"), "628123");
  assert.equal(M.toWa("-"), "");
  assert.equal(M.toWa(""), "");
});

test("isiPesan mengganti penanda {nama} {nomor} {catatan}", () => {
  const p = M.isiPesan("Halo {nama} ({nomor}). {catatan}", { namaLengkap: "Ani", noPendaftaran: "SPMB-1", catatanAdmin: "Foto KK buram" });
  assert.equal(p, "Halo Ani (SPMB-1). Foto KK buram");
});

test("isiPesan: catatan kosong/'-' menjadi kosong, penanda tak dikenal dibiarkan", () => {
  assert.equal(M.isiPesan("A{catatan}B {x}", { catatanAdmin: "-" }), "AB {x}");
});

test("susunAntrean memisahkan yang punya nomor WA dan yang tidak", () => {
  const rows = [
    { rowIndex: 2, namaLengkap: "Ani", noPendaftaran: "1", waOrtu: "0812345" },
    { rowIndex: 3, namaLengkap: "Budi", noPendaftaran: "2", waOrtu: "-" },
  ];
  const a = M.susunAntrean(rows, "Halo {nama}");
  assert.equal(a.siap.length, 1);
  assert.equal(a.siap[0].wa, "62812345");
  assert.match(a.siap[0].url, /^https:\/\/wa\.me\/62812345\?text=Halo%20Ani$/);
  assert.equal(a.tanpaNomor.length, 1);
  assert.equal(a.tanpaNomor[0].namaLengkap, "Budi");
});

test("{baris_catatan} hilang bila catatan kosong", () => {
  assert.equal(M.isiPesan("Hai\n{baris_catatan}Terima kasih", { catatanAdmin: "" }), "Hai\nTerima kasih");
  assert.equal(M.isiPesan("Hai\n{baris_catatan}Terima kasih", { catatanAdmin: "KK buram" }), "Hai\nCatatan: KK buram\nTerima kasih");
});

test("bagiPerTemplate membagi baris menurut template pertama yang cocok", () => {
  const t = [
    { kunci: "terima", untuk: (r) => r.statusPendaftaran === "Diterima" },
    { kunci: "tolak", untuk: (r) => r.statusPendaftaran === "Ditolak" },
  ];
  const rows = [{ id: 1, statusPendaftaran: "Diterima" }, { id: 2, statusPendaftaran: "Pending" }, { id: 3, statusPendaftaran: "Ditolak" }, { id: 4, statusPendaftaran: "Diterima" }];
  const b = M.bagiPerTemplate(rows, t);
  assert.equal(b.kelompok.length, 2);
  assert.equal(b.kelompok[0].rows.length, 2);
  assert.equal(b.kelompok[1].rows.length, 1);
  assert.equal(b.dilewati.length, 1);
  assert.equal(b.dilewati[0].id, 2);
});

test("isiPesan: {sisa} diisi sisa tagihan dalam rupiah", () => {
  vm.runInContext(readFileSync(new URL("../assets/js/umum/pembayaran.js", import.meta.url), "utf8"), ctx);
  assert.equal(M.isiPesan("Sisa {sisa}", { nominalBayar: 1000000 }), "Sisa Rp 3.850.000");
});
