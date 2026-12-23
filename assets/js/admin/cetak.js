/* ============================================================
   cetak.js — dokumen siap cetak untuk panitia: kartu peserta, daftar hadir,
   rekap kas. Pembangun HTML = fungsi murni (bisa dites); cetak() memakai iframe
   tersembunyi sehingga tidak diblokir pemblokir popup.
   ============================================================ */
(function (root) {
  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const ada = (v) => (v && v !== "-" ? String(v) : "");
  const angka = (v) => Number(String(v ?? "").replace(/\D/g, "")) || 0;
  const rupiah = (n) => "Rp " + Number(n).toLocaleString("id-ID");

  const GAYA = `
    @page { size: A4; margin: 12mm }
    * { box-sizing: border-box }
    body { font: 12px/1.45 Arial, Helvetica, sans-serif; color: #111; margin: 0 }
    h1 { font-size: 16px; margin: 0 0 2px } .sub { color: #555; margin: 0 0 10px; font-size: 11px }
    table { width: 100%; border-collapse: collapse } th, td { border: 1px solid #888; padding: 5px 6px; text-align: left; vertical-align: middle }
    th { background: #e8efe9 } tr { break-inside: avoid } .r { text-align: right } .ttd { height: 30px; width: 90px }
    .kartu-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8mm }
    .kartu { border: 1.5px solid #16523a; border-radius: 6px; padding: 9px 11px; break-inside: avoid; height: 62mm }
    .kartu .kop { display: flex; align-items: center; gap: 8px; border-bottom: 1px solid #16523a; padding-bottom: 5px; margin-bottom: 6px }
    .kartu .kop img { width: 30px; height: 30px } .kartu .kop b { color: #16523a; font-size: 12px } .kartu .kop span { font-size: 10px; color: #555; display: block }
    .kartu dl { margin: 0; display: grid; grid-template-columns: 78px 1fr; gap: 2px 6px } .kartu dt { color: #555 } .kartu dd { margin: 0; font-weight: 600 }
    .kartu .no { font: 700 15px "Courier New", monospace; color: #16523a; margin: 4px 0 }
    .bukti .kartu { height: auto; min-height: 80mm }
    .total td { font-weight: 700; background: #f3f3f3 } .foot { margin-top: 14px; font-size: 11px; color: #555 }
  `;
  const bungkus = (judul, isi) => `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${esc(judul)}</title><style>${GAYA}</style></head><body>${isi}</body></html>`;

  function kartuPeserta(rows, { logo = "", tanggal = "", jadwal = "" } = {}) {
    const kartu = rows
      .map(
        (r) => `<div class="kartu">
        <div class="kop">${logo ? `<img src="${esc(logo)}" alt="">` : ""}<div><b>KARTU PESERTA SPMB</b><span>SMK Tamansiswa Jetis · 2026/2027</span></div></div>
        <div class="no">${esc(r.noPendaftaran || "-")}</div>
        <dl><dt>Nama</dt><dd>${esc(r.namaLengkap || "-")}</dd>
        <dt>NISN</dt><dd>${esc(ada(r.nisn || r._nisn) || "-")}</dd>
        <dt>Pilihan 1</dt><dd>${esc(ada(r.jurusan1 || r._jurusan) || "-")}</dd>
        <dt>Pilihan 2</dt><dd>${esc(ada(r.jurusan2) || "-")}</dd>${jadwal ? `<dt>Jadwal tes</dt><dd>${esc(jadwal)}</dd>` : ""}</dl>
        <p class="foot">Bawa kartu ini saat tes fisik dan daftar ulang. Dicetak ${esc(tanggal)}.</p></div>`
      )
      .join("");
    return bungkus("Kartu peserta SPMB", `<div class="kartu-grid">${kartu}</div>`);
  }

  function daftarHadir(rows, { judul = "Tes Fisik", tanggal = "" } = {}) {
    const baris = rows
      .map(
        (r, i) => `<tr class="isi"><td class="r">${i + 1}</td><td>${esc(r.namaLengkap || "-")}</td><td>${esc(r.noPendaftaran || "-")}</td><td>${esc(ada(r._jurusan || r.jurusan1) || "-")}</td><td>${esc(ada(r._jk) || "-")}</td><td class="ttd"></td></tr>`
      )
      .join("");
    return bungkus(
      `Daftar hadir ${judul}`,
      `<h1>Daftar Hadir ${esc(judul)}</h1><p class="sub">SPMB SMK Tamansiswa Jetis 2026/2027 · ${esc(tanggal)}</p>
      <table><thead><tr><th>No</th><th>Nama</th><th>No. pendaftaran</th><th>Jurusan</th><th>JK</th><th>Tanda tangan</th></tr></thead><tbody>${baris}</tbody></table>
      <p class="foot">Jumlah peserta: ${rows.length}</p>`
    );
  }

  const adaUang = (r) => /^(Lunas|Dicicil)$/.test(ada(r.statusBiayaDaftar));

  function hitungKas(rows) {
    const out = { lunas: 0, dicicil: 0, belum: 0, total: 0, potongan: 0, perMetode: {} };
    rows.forEach((r) => {
      if (!adaUang(r)) return void out.belum++;
      out[ada(r.statusBiayaDaftar) === "Lunas" ? "lunas" : "dicicil"]++;
      const n = angka(r.nominalBayar);
      out.total += n;
      out.potongan += angka(r.potonganBiaya);
      const m = ada(r.metodePembayaran) || "Tanpa metode";
      out.perMetode[m] = (out.perMetode[m] || 0) + n;
    });
    return out;
  }

  // "05-01-2027" atau "2027-01-05" → "2027-01-05"; selain itu ""
  function tanggalISO(v) {
    const t = String(v ?? "").trim();
    let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    m = t.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
    return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : "";
  }

  // Yang lunas dan tanggal bayarnya sama dengan `iso`; yang lunas tapi tanpa tanggal dihitung terpisah
  function saringTanggalBayar(rows, iso) {
    const lunas = rows.filter(adaUang);
    return { cocok: lunas.filter((r) => tanggalISO(r.tglBayar) === iso), tanpaTanggal: lunas.filter((r) => !tanggalISO(r.tglBayar)).length };
  }

  function rekapKas(rows, { tanggal = "", judulTanggal = "" } = {}) {
    const k = hitungKas(rows);
    const lunas = rows.filter(adaUang);
    const baris = lunas
      .map((r, i) => `<tr><td class="r">${i + 1}</td><td>${esc(r.namaLengkap || "-")}</td><td>${esc(r.noPendaftaran || "-")}</td><td>${esc(ada(r.metodePembayaran) || "-")}${ada(r.tglBayar) ? `<br><span style="color:#666;font-size:10px">${esc(r.tglBayar)}</span>` : ""}</td><td class="r">${rupiah(angka(r.potonganBiaya))}</td><td class="r">${rupiah(angka(r.nominalBayar))}</td></tr>`)
      .join("");
    const metode = Object.entries(k.perMetode)
      .map(([m, n]) => `<tr><td colspan="5">Subtotal ${esc(m)}</td><td class="r">${rupiah(n)}</td></tr>`)
      .join("");
    return bungkus(
      "Rekap kas",
      `<h1>Rekap Kas Biaya Pendaftaran</h1><p class="sub">SPMB SMK Tamansiswa Jetis 2026/2027 · ${esc(judulTanggal ? judulTanggal + " · " : "")}dicetak ${esc(tanggal)}</p>
      <table><thead><tr><th>No</th><th>Nama</th><th>No. pendaftaran</th><th>Metode</th><th>Potongan</th><th>Dibayar</th></tr></thead>
      <tbody>${baris}${metode}<tr class="total"><td colspan="5">TOTAL UANG MASUK (${k.lunas} lunas, ${k.dicicil} dicicil)</td><td class="r">${rupiah(k.total)}</td></tr></tbody></table>
      <p class="foot">Belum bayar di daftar terpilih: ${k.belum} · Total potongan: ${rupiah(k.potongan)}</p>
      <p class="foot">Bendahara: ______________________ &nbsp;&nbsp; Mengetahui: ______________________</p>`
    );
  }

  /* ---------- bukti lulus tahap (dibawa siswa ke bidang berikutnya) ---------- */
  const TAHAP = { berkas: "Verifikasi Berkas", fisik: "Tes Fisik", bayar: "Pembayaran" };
  // Keterangan hasil bila siswa sudah lewat tahap itu; "" bila belum
  function lulusTahap(tahap, r, sisa) {
    const sp = ada(r.statusPendaftaran);
    if (tahap === "berkas")
      return !/^(Ditolak|Mengundurkan Diri)$/.test(sp) && (ada(r.statusBerkas) === "Berkas Terverifikasi" || sp === "Diverifikasi") ? "Berkas terverifikasi" : "";
    if (tahap === "fisik") return ada(r.statusTesFisik) === "Lulus Tes" ? "Lulus tes fisik" : "";
    if (tahap !== "bayar" || !adaUang(r)) return "";
    return ada(r.statusBiayaDaftar) === "Lunas" || !sisa ? ada(r.statusBiayaDaftar) : `Dicicil · sisa ${rupiah(sisa)}`;
  }

  function buktiTahap(rows, { tahap, logo = "", tanggal = "", petugas = "", sisa = () => 0 } = {}) {
    const lembar = rows
      .map((r) => ({ r, hasil: lulusTahap(tahap, r, sisa(r)) }))
      .filter((x) => x.hasil)
      .map(({ r, hasil }) => {
        const nisn = ada(r.nisn || r._nisn).replace(/\D/g, "");
        return `<div class="kartu">
        <div class="kop">${logo ? `<img src="${esc(logo)}" alt="">` : ""}<div><b>BUKTI LULUS TAHAP ${esc(TAHAP[tahap]).toUpperCase()}</b><span>SPMB SMK Tamansiswa Jetis · 2026/2027</span></div></div>
        <div class="no">${esc(r.noPendaftaran || "-")}</div>
        <dl><dt>Nama</dt><dd>${esc(r.namaLengkap || "-")}</dd>
        <dt>NISN</dt><dd>${esc(nisn ? nisn.padStart(10, "0") : "-")}</dd>
        <dt>Jurusan</dt><dd>${esc(ada(r.jurusan1 || r._jurusan) || "-")}</dd>
        <dt>Tahap</dt><dd>${esc(TAHAP[tahap])}</dd>
        <dt>Hasil</dt><dd>${esc(hasil)}</dd></dl>
        <p class="foot">Dicetak ${esc(tanggal)}</p>
        <p class="foot">Petugas: ${esc(petugas || "________________")}<br><br><br>Tanda tangan &amp; cap: ______________________</p></div>`;
      })
      .join("");
    return bungkus(`Bukti ${TAHAP[tahap]}`, `<div class="kartu-grid bukti">${lembar}</div>`);
  }

  // Cetak lewat iframe tersembunyi (tidak diblokir popup); dibersihkan setelah dialog cetak ditutup.
  function cetak(html) {
    const f = document.createElement("iframe");
    f.setAttribute("aria-hidden", "true");
    f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    f.srcdoc = html;
    f.onload = () => {
      const w = f.contentWindow;
      w.onafterprint = () => f.remove();
      setTimeout(() => f.remove(), 120000);
      w.focus();
      w.print();
    };
    document.body.appendChild(f);
  }

  root.Cetak = { lulusTahap, buktiTahap, kartuPeserta, daftarHadir, rekapKas, hitungKas, tanggalISO, saringTanggalBayar, cetak };
})(typeof window !== "undefined" ? window : globalThis);
