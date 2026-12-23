/* ============================================================
   dialog.js — pengganti alert()/confirm() bawaan browser, dipakai
   halaman daftar dan panel admin. Memakai <dialog> (fokus & Esc bawaan).
   ============================================================ */
(function (root) {
  const svg = (d) => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const JENIS = {
    sukses: { judul: "Berhasil", warna: "bg-ok-50 text-ok-700", ikon: svg('<path d="M20 6 9 17l-5-5"/>') },
    peringatan: { judul: "Perhatian", warna: "bg-warn-50 text-warn-700", ikon: svg('<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>') },
    gagal: { judul: "Gagal", warna: "bg-red-50 text-red-700", ikon: svg('<path d="M18 6 6 18M6 6l12 12"/>') },
    tanya: { judul: "Konfirmasi", warna: "bg-info-50 text-info-700", ikon: svg('<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>') },
  };

  function buka(pesan, { jenis = "peringatan", judul, ket, tombol = "Mengerti", batal } = {}) {
    const j = JENIS[jenis] || JENIS.peringatan;
    const el = root.document && root.document.createElement("dialog");
    if (!el || !el.showModal) return Promise.resolve(batal ? root.confirm(pesan) : (root.alert(pesan), true));
    el.className = "dialog-pop m-auto w-[calc(100%-2rem)] max-w-sm rounded-lg border border-hairline bg-white p-6 text-center text-ink-900 shadow-soft backdrop:bg-black/45";
    el.setAttribute("role", "alertdialog");
    el.setAttribute("aria-labelledby", "dialogJudul");
    el.setAttribute("aria-describedby", "dialogPesan");
    const t = "w-full rounded-full px-5 py-2.5 text-[15px] font-semibold";
    el.innerHTML = `<div class="mx-auto flex h-14 w-14 items-center justify-center rounded-full ${j.warna}">${j.ikon}</div>
      <h2 id="dialogJudul" class="mt-4 text-[19px] font-semibold tracking-tight"></h2>
      <p data-ket class="mt-1 font-mono text-[12.5px] text-ink-500"></p>
      <p id="dialogPesan" class="mt-2 whitespace-pre-line text-[14.5px] leading-relaxed text-ink-600"></p>
      <form method="dialog" class="mt-6 flex flex-col-reverse gap-2 sm:flex-row">
        ${batal ? `<button value="" data-batal class="${t} shadow-[inset_0_0_0_1px_rgb(var(--garis-tombol))] hover:bg-sand"></button>` : ""}
        <button value="ya" data-ya class="${t} bg-ink-900 text-white hover:opacity-90"></button>
      </form>`;
    const isi = (s, teks) => {
      const x = el.querySelector(s);
      if (x) x.textContent = teks || "";
    };
    isi("#dialogJudul", judul || j.judul);
    isi("[data-ket]", ket);
    isi("#dialogPesan", pesan);
    isi("[data-ya]", tombol);
    isi("[data-batal]", batal);
    // Esc tidak boleh ikut menutup overlay di belakangnya
    el.addEventListener("keydown", (e) => e.stopPropagation());
    root.document.body.appendChild(el);
    el.showModal();
    el.querySelector(batal ? "[data-batal]" : "[data-ya]").focus();
    return new Promise((selesai) =>
      el.addEventListener("close", () => {
        el.remove();
        selesai(el.returnValue === "ya");
      }),
    );
  }

  root.Dialog = {
    alert: (pesan, opsi) => buka(pesan, opsi),
    confirm: (pesan, opsi) => buka(pesan, { jenis: "tanya", tombol: "Ya, lanjutkan", batal: "Batal", ...opsi }),
    ikon: (jenis) => (JENIS[jenis] || JENIS.peringatan).ikon,
  };
})(typeof window !== "undefined" ? window : globalThis);
