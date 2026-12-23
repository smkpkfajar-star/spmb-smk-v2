/* ============================================================
   massal.js — bantuan aksi massal (pilih banyak baris).
   Fungsi murni, tanpa DOM: nomor WhatsApp, isi template pesan, antrean kirim.
   ============================================================ */
(function (root) {
  const toWa = (n) => {
    const d = String(n || "").replace(/\D/g, "");
    return d.startsWith("0") ? "62" + d.slice(1) : d.startsWith("62") ? d : d ? "62" + d : "";
  };

  // Penanda yang dikenal: {nama} {nomor} {catatan} {baris_catatan} {sisa} (baris 'Catatan: …' yang hilang bila catatan kosong). Penanda lain dibiarkan apa adanya.
  function isiPesan(template, row) {
    const catatan = row.catatanAdmin && row.catatanAdmin !== "-" ? String(row.catatanAdmin).trim() : "";
    const nilai = { nama: row.namaLengkap || "", nomor: row.noPendaftaran || "", catatan, baris_catatan: catatan ? `Catatan: ${catatan}\n` : "" };
    const sisa = () => "Rp " + root.Pembayaran.sisa(row).toLocaleString("id-ID");
    return String(template).replace(/\{(nama|nomor|catatan|baris_catatan|sisa)\}/g, (_, k) => (k === "sisa" ? sisa() : nilai[k]));
  }

  // Browser memblokir banyak jendela sekaligus, jadi tiap orang punya satu tautan yang dibuka satu per satu.
  function susunAntrean(rows, template, fieldWa = "waOrtu") {
    const siap = [];
    const tanpaNomor = [];
    rows.forEach((r) => {
      const wa = toWa(r[fieldWa]) || toWa(r._waOrtu);
      if (!wa) return tanpaNomor.push(r);
      siap.push({ row: r, wa, url: `https://wa.me/${wa}?text=${encodeURIComponent(isiPesan(template, r))}` });
    });
    return { siap, tanpaNomor };
  }

  // Beberapa template sekaligus (mis. Diterima / Ditolak): tiap baris memakai template pertama yang cocok;
  // baris yang tidak cocok dengan template mana pun dilewati.
  function bagiPerTemplate(rows, templates) {
    const kelompok = templates.map((template) => ({ template, rows: [] }));
    const dilewati = [];
    rows.forEach((r) => {
      const k = kelompok.find((x) => x.template.untuk(r));
      (k ? k.rows : dilewati).push(r);
    });
    return { kelompok: kelompok.filter((k) => k.rows.length), dilewati };
  }

  root.Massal = { toWa, isiPesan, susunAntrean, bagiPerTemplate };
})(typeof window !== "undefined" ? window : globalThis);
