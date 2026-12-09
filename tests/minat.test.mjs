import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../assets/js/beranda/fitur.js", import.meta.url), "utf8"), ctx);
const { cariJurusan } = ctx.window.MinatJurusan;

test("kata kunci minat menunjuk jurusan yang tepat", () => {
  assert.equal(cariJurusan("suka coding dan bikin aplikasi")[0], "RPL");
  assert.equal(cariJurusan("Desain poster & video")[0], "DKV");
  assert.equal(cariJurusan("instalasi listrik")[0], "TITL");
  assert.equal(cariJurusan("mobil")[0], "TKR");
  assert.equal(cariJurusan("servis motor matic")[0], "TSM");
});

test("huruf besar, spasi ganda, dan tanda baca tidak berpengaruh", () => {
  assert.equal(cariJurusan("  CODING!!  ")[0], "RPL");
});

test("kata yang tidak dikenal atau kosong menghasilkan daftar kosong", () => {
  assert.deepEqual([...cariJurusan("")], []);
  assert.deepEqual([...cariJurusan("xyzzy")], []);
  assert.deepEqual([...cariJurusan(null)], []);
});

test("beberapa minat: jurusan dengan kecocokan terbanyak di depan", () => {
  const r = cariJurusan("motor dan mobil dan bengkel");
  assert.equal(r.length, 2);
  assert.ok(["TKR", "TSM"].includes(r[0]));
});
