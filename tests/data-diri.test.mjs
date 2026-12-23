import { test } from "node:test";
import assert from "node:assert/strict";
import "../assets/js/umum/data-diri.js";

const D = globalThis.DataDiri;

function sheetPalsu(gagalDi) {
  const data = {
    Data_Pendaftar: [{ rowIndex: 2, noPendaftaran: "A-1", namaLengkap: "Budi", nisn: 12345678, waOrtu: "0811111111" }],
    Verifikasi_Berkas: [{ rowIndex: 3, noPendaftaran: "A-1", namaLengkap: "Budi", nisn: 12345678 }],
    Keuangan_Voucher: [{ rowIndex: 4, noPendaftaran: "A-1", namaLengkap: "Budi" }],
    Tes_Fisik_Seragam: [{ rowIndex: 5, noPendaftaran: "A-1", namaLengkap: "Budi" }],
  };
  globalThis.Sheetson = {
    normNisn: (v) => String(v ?? "").trim().replace(/^0+/, ""),
    getRows: async (s) => data[s].map((r) => ({ ...r })),
    patchRow: async (s, i, isi) => {
      if (s === gagalDi) throw new Error("putus");
      Object.assign(data[s].find((r) => r.rowIndex === i), isi);
    },
  };
  return data;
}

test("perubahan: hanya kolom yang berubah, dan isian salah ditolak", () => {
  const lama = { namaLengkap: "Budi", whatsapp: "81" };
  assert.deepEqual(D.perubahan(lama, { namaLengkap: "Budi S", whatsapp: "81" }), { namaLengkap: "Budi S" });
  assert.throws(() => D.perubahan(lama, { namaLengkap: "" }));
  assert.throws(() => D.perubahan(lama, { namaLengkap: "=1+1" }));
  assert.throws(() => D.perubahan(lama, { nisn: "123" }));
  assert.throws(() => D.perubahan(lama, { tanggalLahir: "2010-08-05" }));
});

test("simpan: nama & NISN ikut ke sheet divisi dan akun login", async () => {
  const data = sheetPalsu();
  const akun = [];
  await D.simpan(data.Data_Pendaftar[0], { namaLengkap: "Budi S", nisn: "0099999999" }, async (a, b) => akun.push([a, b]));
  assert.equal(data.Tes_Fisik_Seragam[0].namaLengkap, "Budi S");
  assert.equal(data.Verifikasi_Berkas[0].nisn, "0099999999");
  assert.deepEqual(akun, [["12345678", "0099999999"]]);
});

test("simpan: gagal di tengah jalan mengembalikan data dan akun", async () => {
  const data = sheetPalsu("Keuangan_Voucher");
  const akun = [];
  await assert.rejects(D.simpan({ ...data.Data_Pendaftar[0] }, { namaLengkap: "X", nisn: "0099999999" }, async (a, b) => akun.push([a, b])), /putus/);
  assert.equal(data.Data_Pendaftar[0].namaLengkap, "Budi");
  assert.equal(data.Verifikasi_Berkas[0].nisn, 12345678);
  assert.deepEqual(akun[1], ["0099999999", "0012345678"]);
});

test("unggahBerkas: menolak berkas salah, dan mengisi kolom serta status", async () => {
  const tulis = [];
  globalThis.Sheetson = {
    getRow: async () => ({ urlKk: "https://x/kk.pdf" }),
    patchRow: async (...a) => tulis.push(a),
    statusBerkasDari: (r) => (r.urlKk && r.urlAkte ? "Sebagian Unggah" : "?"),
  };
  const storage = { upload: async () => ({}), getPublicUrl: (p) => ({ data: { publicUrl: "https://x/" + p } }) };
  const isi = { storage, petugasId: "P", rowIndex: 3, jenis: { id: "akte", kolom: "urlAkte" } };
  await assert.rejects(D.unggahBerkas({ ...isi, file: { name: "a.exe", size: 1 } }));
  await assert.rejects(D.unggahBerkas({ ...isi, file: { name: "a.pdf", size: 6e6 } }));
  const ubah = await D.unggahBerkas({ ...isi, file: { name: "a.PDF", size: 1 } });
  assert.match(ubah.urlAkte, /^https:\/\/x\/petugas\/P\/akte-.*\.pdf$/);
  assert.equal(ubah.statusBerkas, "Sebagian Unggah");
  assert.equal(tulis.length, 1);
});
