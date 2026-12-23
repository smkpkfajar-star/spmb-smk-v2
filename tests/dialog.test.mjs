import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

test("Dialog: tanpa <dialog> memakai alert/confirm bawaan", async () => {
  const pesan = [];
  const ctx = { window: { alert: (p) => pesan.push(p), confirm: () => false } };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(new URL("../assets/js/umum/dialog.js", import.meta.url), "utf8"), ctx);
  assert.equal(await ctx.window.Dialog.alert("halo"), true);
  assert.equal(await ctx.window.Dialog.confirm("yakin?"), false);
  assert.deepEqual(pesan, ["halo"]);
});
