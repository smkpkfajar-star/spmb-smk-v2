import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../assets/js/umum/pembayaran.js", import.meta.url), "utf8"), ctx);
const P = ctx.window.Pembayaran;
const url = "https://x.supabase.co/storage/v1/object/public/berkas-spmb/siswa/u/bukti-1.jpg";

test("statusBukti: tanpa bukti = Belum ada; ada bukti tanpa status = Menunggu verifikasi", () => {
  assert.equal(P.statusBukti({}), "Belum ada");
  assert.equal(P.statusBukti({ buktiTransfer: "-" }), "Belum ada");
  assert.equal(P.statusBukti({ buktiTransfer: url }), "Menunggu verifikasi");
  assert.equal(P.statusBukti({ buktiTransfer: url, statusBukti: "Terverifikasi" }), "Terverifikasi");
  assert.equal(P.statusBukti({ buktiTransfer: url, statusBukti: "Ditolak" }), "Ditolak");
  assert.equal(P.statusBukti({ buktiTransfer: url, statusBukti: "-" }), "Menunggu verifikasi");
});

test("perluDicek: hanya bukti yang menunggu verifikasi (dan belum lunas)", () => {
  assert.equal(P.perluDicek({ buktiTransfer: url }), true);
  assert.equal(P.perluDicek({ buktiTransfer: url, statusBukti: "Terverifikasi" }), false);
  assert.equal(P.perluDicek({ buktiTransfer: url, statusBukti: "Ditolak" }), false);
  assert.equal(P.perluDicek({}), false);
});

test("bolehUnggah: tidak bila sudah lunas atau bukti sudah terverifikasi", () => {
  assert.equal(P.bolehUnggah({}), true);
  assert.equal(P.bolehUnggah({ buktiTransfer: url, statusBukti: "Ditolak" }), true);
  assert.equal(P.bolehUnggah({ buktiTransfer: url }), true); // boleh mengganti selama belum diputuskan
  assert.equal(P.bolehUnggah({ buktiTransfer: url, statusBukti: "Terverifikasi" }), false);
  assert.equal(P.bolehUnggah({ statusBiayaDaftar: "Lunas" }), false);
});

test("perubahanUnggah: bukti baru menunggu verifikasi dan metode jadi Transfer", () => {
  const c = P.perubahanUnggah(url, "10-12-2026 09.30");
  assert.deepEqual({ ...c }, { buktiTransfer: url, statusBukti: "Menunggu verifikasi", catatanBukti: "-", tglBukti: "10-12-2026 09.30", metodePembayaran: "Transfer" });
});

test("perubahanVerifikasi: tolak wajib beralasan; terverifikasi menghapus alasan", () => {
  assert.deepEqual({ ...P.perubahanVerifikasi("Terverifikasi", "", "t") }, { statusBukti: "Terverifikasi", catatanBukti: "-", tglVerifikasiBukti: "t" });
  assert.deepEqual({ ...P.perubahanVerifikasi("Ditolak", "  Nominal tidak sesuai ", "t") }, { statusBukti: "Ditolak", catatanBukti: "Nominal tidak sesuai", tglVerifikasiBukti: "t" });
  assert.throws(() => P.perubahanVerifikasi("Ditolak", "  ", "t"), /alasan/i);
  assert.throws(() => P.perubahanVerifikasi("Lunas", "x", "t"), /keputusan/i);
});

test("rekening: hanya yang lengkap (bank, nomor, atas nama) yang tampil", () => {
  const r = P.rekening({ rekening: [{ bank: "BRI", nomor: "1234-01-000", atasNama: "SMK Tamansiswa" }, { bank: "BNI", nomor: "", atasNama: "x" }, null] });
  assert.equal(r.length, 1);
  assert.equal(r[0].bank, "BRI");
  assert.deepEqual([...P.rekening({})], []);
  assert.deepEqual([...P.rekening(undefined)], []);
});

test("peringatanLunas: Lunas lewat Transfer tanpa bukti terverifikasi diberi peringatan", () => {
  assert.equal(P.peringatanLunas("Belum Bayar", { metodePembayaran: "Transfer" }), null);
  assert.equal(P.peringatanLunas("Lunas", { metodePembayaran: "Tunai" }), null);
  assert.match(P.peringatanLunas("Lunas", { metodePembayaran: "Transfer", buktiTransfer: url }).teks, /belum diverifikasi/i);
  assert.equal(P.peringatanLunas("Lunas", { metodePembayaran: "Transfer", buktiTransfer: url, statusBukti: "Terverifikasi" }), null);
  assert.match(P.peringatanLunas("Lunas", { metodePembayaran: "Transfer" }).teks, /belum ada bukti/i);
});

test("transferDibuka: hanya setelah pendaftaran diverifikasi", () => {
  for (const s of ["Pending", "", "-", undefined, "Ditolak", "Mengundurkan Diri"]) assert.equal(P.transferDibuka(s), false, String(s));
  for (const s of ["Diverifikasi", "Diterima", " diverifikasi "]) assert.equal(P.transferDibuka(s), true, s);
});

test("langkahTransfer: status tiap langkah mengikuti keadaan", () => {
  const st = (o, dibuka = true) => P.langkahTransfer(o, dibuka).map((l) => l.status).join(",");
  assert.equal(st({}, false), "sekarang,tunggu,tunggu,tunggu");
  assert.equal(st({}), "selesai,sekarang,tunggu,tunggu");
  assert.equal(st({ buktiTransfer: url }), "selesai,selesai,selesai,sekarang");
  assert.equal(st({ buktiTransfer: url, statusBukti: "Ditolak" }), "selesai,selesai,sekarang,tunggu");
  assert.equal(st({ buktiTransfer: url, statusBukti: "Terverifikasi" }), "selesai,selesai,selesai,sekarang");
  assert.equal(st({ buktiTransfer: url, statusBukti: "Terverifikasi", statusBiayaDaftar: "Lunas" }), "selesai,selesai,selesai,selesai");
});

test("bolehUnggah ikut aturan: butuh pendaftaran terverifikasi bila dikirim", () => {
  assert.equal(P.bolehUnggah({}, false), false);
  assert.equal(P.bolehUnggah({}, true), true);
  assert.equal(P.bolehUnggah({}), true);
});

test("cicilan: status dari nominal dan potongan, bukti baru boleh diunggah", () => {
  assert.equal(P.statusDariNominal(0, 0), "Belum Bayar");
  assert.equal(P.statusDariNominal(1000000, 0), "Dicicil");
  assert.equal(P.statusDariNominal(4850000, 0), "Lunas");
  assert.equal(P.statusDariNominal(4750000, 100000), "Lunas");
  assert.equal(P.statusDariNominal(4749999, 100000), "Dicicil");
  assert.equal(P.bolehUnggah({ statusBiayaDaftar: "Dicicil", statusBukti: "Terverifikasi" }), true);
});

test("sisa: biaya dikurangi potongan dan yang sudah dibayar; lunas = 0", () => {
  assert.equal(P.sisa({}), 4850000);
  assert.equal(P.sisa({ nominalBayar: 1000000, potonganBiaya: 100000 }), 3750000);
  assert.equal(P.sisa({ nominalBayar: "Rp 1.000.000", potonganBiaya: "-" }), 3850000);
  assert.equal(P.sisa({ statusBiayaDaftar: "Lunas", nominalBayar: 0 }), 0);
  assert.equal(P.sisa({ nominalBayar: 9000000 }), 0);
});
