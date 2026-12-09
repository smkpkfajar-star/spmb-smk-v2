/* ============================================================
   gabung-berkas.js — gabungkan semua berkas satu pendaftar (PDF, JPG, PNG)
   menjadi SATU file PDF, supaya admin cukup membuka satu file saat verifikasi.
   Dibuat di peramban saat diminta (tidak disimpan di server). Memakai pdf-lib.
   ============================================================ */
(function (root) {
  const PDFLIB_URL = "https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js";
  const A4 = [595.28, 841.89]; // pt

  // "https://…/ijazah-1.PDF?x=1" → "pdf" | "jpg" | "png" | null (tidak didukung)
  function jenisDariUrl(url) {
    const e = ((String(url || "").split("?")[0].match(/\.([a-z0-9]+)$/i) || [])[1] || "").toLowerCase();
    return e === "pdf" ? "pdf" : e === "jpg" || e === "jpeg" ? "jpg" : e === "png" ? "png" : null;
  }

  const namaGabungan = (no) => `Berkas-${String(no || "SPMB").replace(/[^\w.-]+/g, "-")}.pdf`;

  // Ukuran & posisi gambar di halaman: pas dalam margin, tidak diperbesar, rata tengah.
  // y = posisi dari bawah halaman; ruang 18 pt di atas dipakai untuk label.
  function muatDi(w, h, pw, ph, margin) {
    const skala = Math.min(1, (pw - 2 * margin) / w, (ph - 2 * margin - 18) / h);
    const lebar = w * skala;
    const tinggi = h * skala;
    return { w: lebar, h: tinggi, x: (pw - lebar) / 2, y: ph - margin - 18 - tinggi };
  }

  function muatSkrip() {
    if (root.PDFLib) return Promise.resolve();
    return new Promise((ok, no) => {
      const el = document.createElement("script");
      el.src = PDFLIB_URL;
      el.onload = () => ok();
      el.onerror = () => no(new Error("Gagal memuat pembuat PDF. Periksa internet lalu coba lagi."));
      document.head.appendChild(el);
    });
  }

  // items: [{ label, url }] → { bytes: Uint8Array, gagal: [label…] }
  async function gabung(items) {
    await muatSkrip();
    const { PDFDocument, StandardFonts, rgb } = root.PDFLib;
    const out = await PDFDocument.create();
    const font = await out.embedFont(StandardFonts.HelveticaBold);
    const gagal = [];
    const tandai = (halaman, label) => {
      const { height } = halaman.getSize();
      halaman.drawRectangle({ x: 0, y: height - 16, width: 150, height: 16, color: rgb(1, 1, 1), opacity: 0.9 });
      halaman.drawText(label, { x: 6, y: height - 12, size: 9, font, color: rgb(0.1, 0.1, 0.1) });
    };
    for (const it of items) {
      try {
        const jenis = jenisDariUrl(it.url);
        if (!jenis) throw new Error("jenis berkas tidak didukung");
        const res = await fetch(it.url);
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = new Uint8Array(await res.arrayBuffer());
        if (jenis === "pdf") {
          const src = await PDFDocument.load(data, { ignoreEncryption: true });
          const hal = await out.copyPages(src, src.getPageIndices());
          hal.forEach((h) => out.addPage(h));
          tandai(out.getPage(out.getPageCount() - hal.length), it.label);
        } else {
          const gbr = jenis === "png" ? await out.embedPng(data) : await out.embedJpg(data);
          const halaman = out.addPage(A4);
          const p = muatDi(gbr.width, gbr.height, A4[0], A4[1], 36);
          halaman.drawImage(gbr, { x: p.x, y: p.y, width: p.w, height: p.h });
          tandai(halaman, it.label);
        }
      } catch (e) {
        if (root.console) console.warn("Berkas dilewati saat digabung:", it.label, e);
        gagal.push(it.label);
      }
    }
    if (!out.getPageCount()) throw new Error("Tidak ada berkas yang bisa digabung.");
    return { bytes: await out.save(), gagal };
  }

  root.GabungBerkas = { jenisDariUrl, namaGabungan, muatDi, gabung };
})(typeof window !== "undefined" ? window : globalThis);
