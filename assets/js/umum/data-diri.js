/* ============================================================
   data-diri.js — ubah data diri pendaftar (dipakai panel admin & halaman siswa).
   Membutuhkan window.Sheetson.
   ============================================================ */
(function (root) {
  const AGAMA = ["Islam", "Kristen", "Katolik", "Hindu", "Buddha", "Konghucu"];
  const KOLOM = [
    { name: "namaLengkap", label: "Nama lengkap" },
    { name: "jenisKelamin", label: "Jenis kelamin", type: "select", options: ["Laki-laki", "Perempuan"] },
    { name: "nisn", label: "NISN" },
    { name: "tempatLahir", label: "Tempat lahir" },
    { name: "tanggalLahir", label: "Tanggal lahir", help: "Format hari-bulan-tahun, contoh 05-08-2010." },
    { name: "agama", label: "Agama", type: "select", options: AGAMA },
    { name: "whatsapp", label: "WhatsApp siswa" },
    { name: "alamat", label: "Alamat", type: "textarea" },
    { name: "asalSekolah", label: "Asal sekolah" },
    { name: "namaOrtu", label: "Nama orang tua/wali" },
    { name: "waOrtu", label: "WhatsApp orang tua" },
  ];
  // Kolom yang ikut tersalin di sheet divisi lain
  const SALINAN = {
    Verifikasi_Berkas: ["namaLengkap", "nisn", "waOrtu"],
    Keuangan_Voucher: ["namaLengkap"],
    Tes_Fisik_Seragam: ["namaLengkap"],
  };
  const teks = (v) => String(v ?? "").trim();

  // Hanya kolom yang benar-benar berubah yang diperiksa & disimpan, jadi data lama tidak ikut ditolak.
  function perubahan(lama, baru) {
    const ubah = {};
    for (const { name, label } of KOLOM) {
      if (!(name in baru) || teks(baru[name]) === teks(lama[name])) continue;
      const v = teks(baru[name]);
      if (!v || v === "-") throw new Error(`${label} wajib diisi.`);
      if (v.startsWith("=")) throw new Error(`${label} tidak boleh diawali tanda "=".`);
      if (name === "nisn" && !/^\d{10}$/.test(v)) throw new Error("NISN harus 10 angka.");
      if ((name === "whatsapp" || name === "waOrtu") && !/^\d{9,13}$/.test(v)) throw new Error(`${label} harus 9–13 angka, contoh 081234567890.`);
      if (name === "tanggalLahir" && !/^\d{2}-\d{2}-\d{4}$/.test(v)) throw new Error("Tanggal lahir harus berformat hari-bulan-tahun, contoh 05-08-2010.");
      ubah[name] = v;
    }
    return ubah;
  }

  // Baris milik pendaftar di satu sheet: nomor sama; bila nomornya dobel, nama harus cocok.
  function cari(rows, orang) {
    const sama = rows.filter((r) => teks(r.noPendaftaran) === teks(orang.noPendaftaran));
    const cocok = sama.filter((r) => teks(r.namaLengkap) === teks(orang.namaLengkap));
    return cocok.length === 1 ? cocok[0] : sama.length === 1 ? sama[0] : null;
  }

  // Simpan ke semua sheet yang memuat data itu. gantiNisn(lama, baru) mengganti akun login.
  // Gagal di tengah jalan → yang sudah berubah dikembalikan.
  async function simpan(diri, ubah, gantiNisn) {
    const S = root.Sheetson;
    if (ubah.nisn) {
      const semua = await S.getRows("Data_Pendaftar", { fresh: true });
      if (semua.some((r) => r.rowIndex !== diri.rowIndex && S.normNisn(r.nisn) === S.normNisn(ubah.nisn)))
        throw new Error("NISN itu sudah dipakai pendaftar lain.");
    }
    const tulis = [{ sheet: "Data_Pendaftar", row: diri, data: ubah }];
    for (const [sheet, kolom] of Object.entries(SALINAN)) {
      const data = Object.fromEntries(Object.entries(ubah).filter(([k]) => kolom.includes(k)));
      if (!Object.keys(data).length) continue;
      const row = cari(await S.getRows(sheet, { fresh: true }), diri);
      if (!row) throw new Error(`Baris pendaftar tidak ditemukan di ${sheet}. Tidak ada yang diubah.`);
      tulis.push({ sheet, row, data });
    }
    if (ubah.nisn) await gantiNisn(teks(diri.nisn), ubah.nisn);
    const sudah = [];
    try {
      for (const t of tulis) {
        const sebelum = Object.fromEntries(Object.keys(t.data).map((k) => [k, t.row[k] ?? ""]));
        await S.patchRow(t.sheet, t.row.rowIndex, t.data);
        sudah.push({ ...t, data: sebelum });
      }
    } catch (e) {
      try {
        for (const t of sudah) await S.patchRow(t.sheet, t.row.rowIndex, t.data);
        if (ubah.nisn) await gantiNisn(ubah.nisn, teks(diri.nisn).padStart(10, "0"));
      } catch (_) {
        throw new Error("Simpan gagal di tengah jalan dan tidak bisa dikembalikan. Hubungi superadmin untuk memeriksa data pendaftar ini.");
      }
      throw e;
    }
    tulis.forEach((t) => Object.assign(t.row, t.data));
  }

  // Petugas mengunggah berkas atas nama siswa. Berkas baru menggantikan yang lama pada jenis yang sama,
  // dan status berkas dihitung ulang (keputusan lama tidak berlaku lagi karena isinya berubah).
  async function unggahBerkas({ storage, petugasId, rowIndex, jenis, file }) {
    const ext = String(file.name).split(".").pop().toLowerCase();
    if (!["pdf", "jpg", "jpeg", "png"].includes(ext)) throw new Error("Jenis berkas harus PDF, JPG, atau PNG.");
    if (file.size > 5 * 1024 * 1024) throw new Error("Ukuran berkas lebih dari 5 MB. Pilih berkas yang lebih kecil.");
    const path = `petugas/${petugasId}/${jenis.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const up = await storage.upload(path, file);
    if (up.error)
      throw new Error(/row-level security|unauthorized/i.test(up.error.message) ? "Belum diizinkan mengunggah. Jalankan supabase/11-unggah-petugas.sql di Supabase." : "Unggah gagal: " + up.error.message);
    const url = storage.getPublicUrl(path).data.publicUrl;
    const kini = await root.Sheetson.getRow("Verifikasi_Berkas", rowIndex);
    const ubah = { [jenis.kolom]: url, statusBerkas: root.Sheetson.statusBerkasDari({ ...kini, [jenis.kolom]: url }) };
    await root.Sheetson.patchRow("Verifikasi_Berkas", rowIndex, ubah);
    return ubah;
  }

  root.DataDiri = { KOLOM, perubahan, cari, simpan, unggahBerkas };
})(typeof window !== "undefined" ? window : globalThis);
