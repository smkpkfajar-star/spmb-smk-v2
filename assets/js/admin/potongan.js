/* ============================================================
   potongan.js — aturan potongan biaya (bendahara): voucher bernomor seri
   dan kartu bonus. Fungsi murni, tanpa DOM.
   Voucher "terpakai" = nomornya tercatat di kodeVoucher sheet Keuangan_Voucher.
   ============================================================ */
(function (root) {
  const NILAI = 100000;
  const JENIS = ["Tidak ada", "Voucher", "Kartu bonus"];
  // Siapa yang membawa siswa baru: siswa lama (dicari di sheet Siswa) atau orang lain (cukup ditulis namanya)
  const JENIS_PEMBAWA = ["Siswa", "Alumni", "Orang luar"];

  // "7" / 7 / "007" → "007"; selain angka → "" (sheet membuang nol di depan)
  function seri(v) {
    const t = String(v ?? "").trim();
    return /^\d+$/.test(t) && Number(t) > 0 ? String(Number(t)).padStart(3, "0") : "";
  }

  const pemakai = (rows, nomor, rowIndex) => rows.find((r) => seri(r.kodeVoucher) === nomor && String(r.rowIndex) !== String(rowIndex)) || null;

  // daftar = baris sheet Kode_Voucher; rows = baris Keuangan_Voucher; rowIndex = siswa yang sedang diubah
  function cekVoucher(nilai, daftar, rows, rowIndex) {
    const n = seri(nilai);
    if (!n) return { ok: false, teks: "Isi nomor seri voucher, contoh 007." };
    if (!daftar.length) return { ok: false, teks: "Daftar nomor voucher belum terbaca (sheet Kode_Voucher)." };
    if (!daftar.some((d) => seri(d.nomor) === n)) return { ok: false, teks: `Voucher ${n} tidak terdaftar.` };
    const p = pemakai(rows, n, rowIndex);
    if (p) return { ok: false, teks: `Voucher ${n} sudah dipakai oleh ${p.namaLengkap || "-"} (${p.noPendaftaran || "-"}).` };
    return { ok: true, teks: `Voucher ${n} tersedia.` };
  }

  function jumlahTerpakai(daftar, rows) {
    const terdaftar = new Set(daftar.map((d) => seri(d.nomor)));
    return new Set(rows.map((r) => seri(r.kodeVoucher)).filter((n) => n && terdaftar.has(n))).size;
  }

  const labelSiswa = (s) => [s.nama, s.kelas, s.nis].map((x) => String(x ?? "").trim()).filter(Boolean).join(" · ");

  // Dipanggil sebelum menyimpan. Hanya bertindak bila data potongan diubah; melempar Error bila tidak sah.
  function susunPerubahan(changes, after, { daftar, rows, pembawa, rowIndex }) {
    if (!["jenisPotongan", "kodeVoucher", "dibawaOleh", "jenisPembawa"].some((k) => k in changes)) return changes;
    const out = { ...changes, jenisPotongan: after.jenisPotongan, kodeVoucher: "-", statusVoucher: "Tidak Ada", dibawaOleh: "-", jenisPembawa: "-" };
    if (after.jenisPotongan === "Voucher") {
      const cek = cekVoucher(after.kodeVoucher, daftar, rows, rowIndex);
      if (!cek.ok) throw new Error(cek.teks);
      out.kodeVoucher = seri(after.kodeVoucher);
      out.statusVoucher = "Valid";
    } else if (after.jenisPotongan === "Kartu bonus") {
      const jp = JENIS_PEMBAWA.includes(after.jenisPembawa) ? after.jenisPembawa : "Siswa"; // data lama = siswa
      if (jp === "Siswa") {
        if (!pembawa.includes(after.dibawaOleh)) throw new Error("Dibawa oleh: pilih nama siswa dari daftar saran.");
        out.dibawaOleh = after.dibawaOleh;
      } else {
        const nama = String(after.dibawaOleh ?? "").replace(/\s+/g, " ").trim();
        if (!nama || nama === "-") throw new Error(`Dibawa oleh: tulis nama ${jp.toLowerCase()} yang membawa.`);
        out.dibawaOleh = nama;
      }
      out.jenisPembawa = jp;
    }
    return out;
  }

  root.Potongan = { NILAI, JENIS, JENIS_PEMBAWA, seri, cekVoucher, jumlahTerpakai, labelSiswa, susunPerubahan };
})(typeof window !== "undefined" ? window : globalThis);
