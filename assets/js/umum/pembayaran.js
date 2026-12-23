/* ============================================================
   pembayaran.js — aturan pembayaran lewat transfer: rekening sekolah,
   bukti transfer, dan verifikasi keasliannya oleh bagian keuangan.
   Dipakai formulir pendaftaran, akun siswa, dan admin Keuangan.
   Fungsi murni, tanpa DOM.

   Alur: siswa unggah bukti → "Menunggu verifikasi" → bendahara mencocokkan dengan
   mutasi rekening → "Terverifikasi" atau "Ditolak" (dengan alasan, siswa diminta unggah ulang).
   Verifikasi bukti tidak melunasi. Status Dicicil/Lunas mengikuti nominal yang diketik bendahara.
   ============================================================ */
(function (root) {
  const STATUS_BUKTI = ["Belum ada", "Menunggu verifikasi", "Terverifikasi", "Ditolak"];
  const METODE = ["Tunai", "Transfer"];
  const adaUrl = (v) => /^https?:\/\//.test(String(v ?? "").trim());
  const kosong = (v) => v === undefined || v === null || String(v).trim() === "" || String(v).trim() === "-";

  // Status bukti dari baris Keuangan_Voucher. Bukti ada tapi statusnya belum diisi = menunggu verifikasi.
  function statusBukti(row) {
    const s = String((row && row.statusBukti) ?? "").trim();
    if (STATUS_BUKTI.includes(s) && s !== "Belum ada") return s;
    return adaUrl(row && row.buktiTransfer) ? "Menunggu verifikasi" : "Belum ada";
  }
  const perluDicek = (row) => statusBukti(row) === "Menunggu verifikasi";

  const lunas = (row) => /^Lunas$/i.test(String((row && row.statusBiayaDaftar) ?? "").trim());
  const dicicil = (row) => /^Dicicil$/i.test(String((row && row.statusBiayaDaftar) ?? "").trim());
  const BIAYA = 4850000;
  // Batas lunas = biaya dikurangi potongan (voucher / kartu bonus)
  function statusDariNominal(nominal, potongan) {
    const n = Number(nominal) || 0;
    if (n <= 0) return "Belum Bayar";
    return n >= BIAYA - (Number(potongan) || 0) ? "Lunas" : "Dicicil";
  }
  // Sisa tagihan setelah potongan dan yang sudah dibayar
  const angka = (v) => Number(String(v ?? "").replace(/\D/g, "")) || 0;
  const sisa = (row) => (lunas(row) ? 0 : Math.max(0, BIAYA - angka(row && row.potonganBiaya) - angka(row && row.nominalBayar)));
  // Siswa boleh mengunggah/mengganti bukti selama belum lunas dan belum dinyatakan asli
  // dibuka (opsional) = transfer sudah dibuka untuk siswa ini; false = terkunci
  const bolehUnggah = (row, dibuka = true) => dibuka !== false && !lunas(row) && (dicicil(row) || statusBukti(row) !== "Terverifikasi");

  // Transfer baru dibuka setelah pendaftaran diverifikasi panitia (Diverifikasi / Diterima)
  const transferDibuka = (statusPendaftaran) => /^(Diverifikasi|Diterima)$/i.test(String(statusPendaftaran ?? "").trim());

  // Empat langkah untuk siswa: status "selesai" | "sekarang" | "tunggu"
  function langkahTransfer(uang, dibuka) {
    const st = statusBukti(uang);
    const ada = st !== "Belum ada";
    const diverif = st === "Terverifikasi";
    const j = (judul, ket, status) => ({ judul, ket, status });
    return [
      j("Berkas diverifikasi panitia", dibuka ? "Sudah. Pembayaran transfer dibuka." : "Lengkapi berkas dan tunggu panitia memverifikasi. Transfer baru dibuka setelah itu.", dibuka ? "selesai" : "sekarang"),
      j("Transfer ke rekening sekolah", "Transfer biaya pendaftaran sesuai nominal, lalu simpan bukti transfernya (foto atau tangkapan layar).", !dibuka ? "tunggu" : ada ? "selesai" : "sekarang"),
      j("Unggah bukti transfer", st === "Ditolak" ? "Bukti sebelumnya ditolak. Unggah bukti yang benar." : "Unggah foto/PDF bukti di bawah ini.", !dibuka || !ada ? "tunggu" : st === "Ditolak" ? "sekarang" : "selesai"),
      j("Keuangan memeriksa dan melunasi", "Bagian keuangan mencocokkan buktinya dengan rekening, lalu menyatakan lunas.", lunas(uang) ? "selesai" : dibuka && ada && st !== "Ditolak" ? "sekarang" : "tunggu"),
    ];
  }

  function perubahanUnggah(url, waktuTeks) {
    return { buktiTransfer: url, statusBukti: "Menunggu verifikasi", catatanBukti: "-", tglBukti: waktuTeks, metodePembayaran: "Transfer" };
  }

  // keputusan: "Terverifikasi" | "Ditolak"; penolakan wajib beralasan karena dibaca siswa
  function perubahanVerifikasi(keputusan, alasan, waktuTeks) {
    if (keputusan === "Terverifikasi") return { statusBukti: "Terverifikasi", catatanBukti: "-", tglVerifikasiBukti: waktuTeks };
    if (keputusan === "Ditolak") {
      const a = String(alasan ?? "").replace(/\s+/g, " ").trim();
      if (!a) throw new Error("Tulis alasan penolakan agar siswa tahu apa yang harus diperbaiki.");
      return { statusBukti: "Ditolak", catatanBukti: a, tglVerifikasiBukti: waktuTeks };
    }
    throw new Error("Keputusan tidak dikenal.");
  }

  // cfg = APP_CONFIG.pembayaran; hanya rekening yang lengkap yang ditampilkan ke siswa
  function rekening(cfg) {
    return ((cfg && cfg.rekening) || []).filter((r) => r && !kosong(r.bank) && !kosong(r.nomor) && !kosong(r.atasNama));
  }

  // Peringatan di formulir bendahara: jangan melunasi transfer yang belum dibuktikan asli
  function peringatanLunas(nilai, baris) {
    if (nilai !== "Lunas" || !/^Transfer$/i.test(String((baris && baris.metodePembayaran) ?? "").trim())) return null;
    const s = statusBukti(baris);
    if (s === "Terverifikasi") return null;
    return {
      nada: "akhir",
      teks: s === "Belum ada" ? "Metode Transfer tetapi belum ada bukti transfer dari siswa. Pastikan uangnya benar-benar masuk ke rekening sebelum melunasi." : `Bukti transfer ${s === "Ditolak" ? "ditolak" : "belum diverifikasi"}. Periksa keasliannya dulu (nama pengirim, nominal, tanggal) sebelum melunasi.`,
    };
  }

  root.Pembayaran = { STATUS_BUKTI, METODE, statusBukti, perluDicek, lunas, dicicil, BIAYA, statusDariNominal, sisa, bolehUnggah, perubahanUnggah, perubahanVerifikasi, transferDibuka, langkahTransfer, rekening, peringatanLunas, adaUrl };
})(typeof window !== "undefined" ? window : globalThis);
