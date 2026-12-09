/* ============================================================
   fitur.js — pelengkap beranda (terinspirasi pola situs belajar daring):
   1. "Cari minat": ketik/pilih minat → jurusan yang cocok dipilih otomatis.
   2. Tombol WhatsApp melayang (bantuan) di pojok kanan bawah.
   Tanpa library. Tidak tampil di mode teras (kiosk).
   ============================================================ */
(function (root) {
  // Kata kunci minat → jurusan (huruf kecil). Skor = jumlah kata kunci yang cocok.
  const KATA = Object.freeze({
    DKV: ["desain", "gambar", "menggambar", "ilustrasi", "foto", "fotografi", "video", "editing", "poster", "logo", "kreatif", "animasi", "konten", "branding", "seni", "visual"],
    RPL: ["coding", "kode", "program", "pemrograman", "aplikasi", "web", "website", "game", "software", "komputer", "android", "data", "developer", "it"],
    TITL: ["listrik", "instalasi", "panel", "kabel", "elektronik", "elektro", "energi", "surya", "tenaga", "lampu"],
    TKR: ["mobil", "kendaraan", "roda", "otomotif", "bengkel", "mesin", "sasis", "kelistrikan"],
    TSM: ["motor", "sepeda", "matic", "injeksi", "otomotif", "bengkel", "mesin", "balap"],
  });

  // Fungsi murni (dites): daftar id jurusan, kecocokan terbanyak lebih dulu
  function cariJurusan(teks) {
    const kata = String(teks == null ? "" : teks)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter(Boolean);
    if (!kata.length) return [];
    return Object.keys(KATA)
      .map((id) => ({ id, skor: kata.filter((k) => KATA[id].includes(k)).length }))
      .filter((x) => x.skor > 0)
      .sort((a, b) => b.skor - a.skor)
      .map((x) => x.id);
  }

  root.MinatJurusan = { cariJurusan };
  if (typeof document === "undefined") return;

  const kiosk = () => document.documentElement.classList.contains("kiosk");

  /* ---------- 1. Cari minat ---------- */
  function pasangMinat() {
    const form = document.getElementById("minatForm");
    const input = document.getElementById("minatInput");
    const hasil = document.getElementById("minatHasil");
    if (!form || !input || !hasil) return;
    const TEKS_AWAL = hasil.textContent;
    const NAMA = { DKV: "Desain Komunikasi Visual", RPL: "Rekayasa Perangkat Lunak", TITL: "Teknik Instalasi Tenaga Listrik", TKR: "Teknik Kendaraan Ringan", TSM: "Teknik Sepeda Motor" };
    function cari(teks) {
      const r = cariJurusan(teks);
      if (!String(teks).trim()) {
        hasil.className = "rounded-lg border border-dashed border-hairline px-4 py-2.5 text-[14.5px] text-ink-500";
        hasil.textContent = TEKS_AWAL;
        return;
      }
      if (!r.length) {
        hasil.className = "rounded-lg border border-hairline bg-warn-50 px-4 py-2.5 text-[14.5px] text-warn-700";
        hasil.textContent = "Belum ketemu. Coba kata lain seperti desain, coding, listrik, mobil, atau motor.";
        return;
      }
      const tab = document.querySelector(`[data-jurusan="${r[0]}"]`);
      if (tab) tab.click();
      hasil.className = "rounded-lg border border-hairline bg-ok-50 px-4 py-2.5 text-[14.5px] text-ok-700";
      hasil.textContent = `Cocok untukmu: ${NAMA[r[0]]} (${r[0]})` + (r.length > 1 ? `. Lihat juga: ${r.slice(1).join(", ")}.` : ".");
    }
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      cari(input.value);
    });
    document.querySelectorAll("[data-minat]").forEach((b) =>
      b.addEventListener("click", () => {
        input.value = b.dataset.minat;
        cari(b.dataset.minat);
      })
    );
  }

  /* ---------- 2. Tombol WhatsApp melayang ---------- */
  function pasangMelayang() {
    if (kiosk()) return;
    const wa = document.createElement("a");
    wa.href = "https://wa.me/628823212784";
    wa.target = "_blank";
    wa.rel = "noopener";
    wa.setAttribute("aria-label", "Tanya panitia lewat WhatsApp");
    wa.className = "btn fixed bottom-4 left-4 z-30 sm:bottom-6 sm:left-6 grid h-14 w-14 place-items-center rounded-full bg-ink-900 text-white shadow-soft hover:opacity-90";
    wa.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 20.5l1.6-5.4A8.4 8.4 0 1 1 21 11.5z"/></svg>';
    wa.addEventListener("click", () => {
      if (root.Pengaturan) wa.href = root.Pengaturan.waTautan("Halo panitia SPMB, saya ingin bertanya.");
    });
    document.body.appendChild(wa);
  }

  /* ---------- 3. Alur pendaftaran: tab + putar otomatis (jeda/sebelumnya/berikutnya) ---------- */
  function pasangAlur() {
    const tabs = [...document.querySelectorAll("[data-alur-tab]")];
    const panel = [...document.querySelectorAll("[data-alur-panel]")];
    const dots = document.getElementById("alurDots");
    if (!tabs.length || tabs.length !== panel.length) return;
    let ke = 0;
    let mulaiAnim = false;
    let jeda = false;
    let timer = null;
    const tanpaGerak = !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (dots) dots.innerHTML = tabs.map((_, i) => `<span class="h-1.5 rounded-full bg-ink-900/20 transition-all" data-dot="${i}" style="width:.375rem"></span>`).join("");
    function pilih(i) {
      ke = (i + tabs.length) % tabs.length;
      tabs.forEach((t, n) => {
        t.setAttribute("aria-selected", String(n === ke));
        t.tabIndex = n === ke ? 0 : -1;
      });
      panel.forEach((p, n) => {
        p.classList.toggle("invisible", n !== ke);
        p.setAttribute("aria-hidden", String(n !== ke));
        p.classList.remove("panel-masuk");
        if (n === ke && mulaiAnim) {
          void p.offsetWidth;
          p.classList.add("panel-masuk");
        }
      });
      mulaiAnim = true;
      if (dots) dots.querySelectorAll("[data-dot]").forEach((d, n) => {
        d.style.width = n === ke ? "1.5rem" : ".375rem";
        d.style.backgroundColor = n === ke ? "rgb(23 23 23)" : "";
      });
    }
    function mulai() {
      clearInterval(timer);
      if (jeda || tanpaGerak) return;
      timer = setInterval(() => document.visibilityState === "visible" && pilih(ke + 1), 6500);
    }
    function aturJeda(nilai) {
      jeda = nilai;
      const b = document.getElementById("alurPause");
      if (b) {
        b.setAttribute("aria-pressed", String(nilai));
        b.textContent = nilai ? "Putar" : "Jeda";
      }
      mulai();
    }
    tabs.forEach((t, n) =>
      t.addEventListener("click", () => {
        pilih(n);
        aturJeda(true);
      })
    );
    const manual = (d) => () => {
      pilih(ke + d);
      aturJeda(true);
    };
    const prev = document.getElementById("alurPrev");
    const next = document.getElementById("alurNext");
    const ps = document.getElementById("alurPause");
    if (prev) prev.addEventListener("click", manual(-1));
    if (next) next.addEventListener("click", manual(1));
    if (ps) ps.addEventListener("click", () => aturJeda(!jeda));
    const seksi = document.getElementById("alur");
    if (seksi) {
      seksi.addEventListener("mouseenter", () => clearInterval(timer));
      seksi.addEventListener("mouseleave", mulai);
    }
    if (tanpaGerak && ps) ps.classList.add("hidden");
    pilih(0);
    mulai();
  }

  /* ---------- 4. Muncul halus saat digulir ---------- */
  function pasangReveal() {
    const tanpaGerak = !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (tanpaGerak || !("IntersectionObserver" in root) || kiosk()) return;
    const target = [];
    // setelah muncul, lepas penanda agar efek sorot (angkat) tidak tertimpa
    const selesai = (el) => {
      el.classList.add("rv-tampil");
      setTimeout(() => {
        el.removeAttribute("data-rv");
        el.classList.remove("rv-tampil");
        el.style.removeProperty("--d");
      }, 1200);
    };
    const tandai = (el, d) => {
      if (!el || el.hasAttribute("data-rv")) return;
      el.setAttribute("data-rv", "");
      if (d) el.style.setProperty("--d", d + "s");
      target.push(el);
    };
    document.querySelectorAll("main > section:not(:first-child)").forEach((sek) => {
      // judul bagian
      sek.querySelectorAll(":scope > div:first-child > *, :scope > .tag, :scope > h2, :scope > p").forEach((el, n) => tandai(el, Math.min(n, 4) * 0.06));
      // kotak/kartu berurutan (ringkasan, kuota, daftar tahap)
      sek.querySelectorAll("ul.grid > li, #kuotaGrafik > *, .cells > li").forEach((el, n) => {
        tandai(el, Math.min(n, 5) * 0.07);
        el.classList.add("angkat");
      });
    });
    if (!target.length) return;
    const lihat = new root.IntersectionObserver(
      (daftar) => daftar.forEach((e) => {
        if (!e.isIntersecting) return;
        selesai(e.target);
        lihat.unobserve(e.target);
      }),
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    document.documentElement.classList.add("rv");
    target.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < root.innerHeight && r.bottom > 0) selesai(el); // sudah terlihat: langsung
      else lihat.observe(el);
    });
    // jaring pengaman: tampilkan semua bila observer macet
    setTimeout(() => target.forEach((el) => el.hasAttribute("data-rv") && selesai(el)), 8000);
  }

  document.addEventListener("DOMContentLoaded", () => {
    pasangReveal();
    pasangAlur();
    pasangMinat();
    pasangMelayang();
  });
})(typeof window !== "undefined" ? window : globalThis);
