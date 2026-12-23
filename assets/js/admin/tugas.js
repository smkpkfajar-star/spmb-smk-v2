/* ============================================================
   tugas.js — daftar "Perlu ditindak" di Dashboard, per peran.
   Fungsi murni (tanpa DOM): menghitung dari data empat sheet yang sudah dimuat.
   ============================================================ */
(function (root) {
  const isi = (v, d) => (v && v !== "-" ? v : d);

  function gabung(data) {
    const peta = (rows) => new Map((rows || []).map((r) => [String(r.noPendaftaran ?? ""), r]));
    const v = peta(data.verif), u = peta(data.uang), f = peta(data.fisik);
    return (data.daftar || []).map((d) => {
      const no = String(d.noPendaftaran ?? "");
      const ver = v.get(no) || {}, uang = u.get(no) || {}, fis = f.get(no) || {};
      const sp = isi(ver.statusPendaftaran, "Pending");
      const sb = isi(ver.statusBerkas, "Belum Unggah");
      return {
        aktif: !(sp === "Ditolak" || sp === "Mengundurkan Diri" || sp === "Diterima"),
        sp,
        sb,
        berkasBeres: sb === "Berkas Terverifikasi" || sp === "Diverifikasi",
        lunas: isi(uang.statusBiayaDaftar, "Belum Bayar") === "Lunas",
        lulus: isi(fis.statusTesFisik, "Belum Tes") === "Lulus Tes",
        belumTes: isi(fis.statusTesFisik, "Belum Tes") === "Belum Tes",
      };
    });
  }

  const JENIS = {
    "berkas-periksa": { label: "Berkas menunggu diperiksa", href: "#verifikasi", nada: "wait", peran: ["verifikasi"], uji: (s) => s.aktif && s.sp === "Pending" && (s.sb === "Sudah Unggah" || s.sb === "Sebagian Unggah") },
    "berkas-kosong": { label: "Belum mengunggah berkas", href: "#verifikasi", nada: "info", peran: ["verifikasi"], uji: (s) => s.aktif && s.sp === "Pending" && (s.sb === "Belum Unggah" || s.sb === "Gagal Unggah") },
    "belum-bayar": { label: "Belum membayar biaya daftar", href: "#keuangan", nada: "wait", peran: ["keuangan"], uji: (s) => s.aktif && !s.lunas },
    "belum-tes": { label: "Siap dites fisik (berkas beres, belum dites)", href: "#tes-fisik", nada: "info", peran: ["tes_fisik"], uji: (s) => s.aktif && s.berkasBeres && s.belumTes },
    "siap-diterima": { label: "Lengkap, siap ditetapkan Diterima", href: "#verifikasi", nada: "ok", peran: ["verifikasi", "keuangan"], uji: (s) => s.aktif && s.berkasBeres && s.lunas && s.lulus },
  };

  // Mengembalikan [{ id, label, jumlah, href, nada }] sesuai peran. Superadmin melihat semuanya.
  function hitung(data, role) {
    const siswa = gabung(data);
    return Object.entries(JENIS)
      .filter(([, j]) => role === "superadmin" || j.peran.includes(role))
      .map(([id, j]) => ({ id, label: j.label, href: j.href, nada: j.nada, jumlah: siswa.filter(j.uji).length }));
  }

  // Tren pendaftar per hari (hari kalender WIB) untuk N hari terakhir; hari tanpa pendaftar tetap muncul (jumlah 0).
  function tren(daftar, { hari = 14, akhir = new Date(), parse } = {}) {
    const wib = (d) => new Date(d.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10);
    const per = new Map();
    const hariAkhir = new Date(akhir.getTime());
    const deret = [];
    for (let i = hari - 1; i >= 0; i--) {
      const key = wib(new Date(hariAkhir.getTime() - i * 86400000));
      per.set(key, 0);
      deret.push(key);
    }
    (daftar || []).forEach((r) => {
      const d = parse ? parse(r.createdAt) : new Date(r.createdAt);
      if (!d || isNaN(d)) return;
      const k = wib(d);
      if (per.has(k)) per.set(k, per.get(k) + 1);
    });
    const hasil = deret.map((tanggal) => ({ tanggal, jumlah: per.get(tanggal) }));
    const total = hasil.reduce((n, h) => n + h.jumlah, 0);
    const puncak = hasil.reduce((m, h) => (h.jumlah > (m ? m.jumlah : 0) ? h : m), null);
    return { hari: hasil, total, puncak };
  }

  root.Tugas = { hitung, tren };
})(typeof window !== "undefined" ? window : globalThis);
