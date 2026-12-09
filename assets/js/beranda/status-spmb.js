/* ============================================================
   status-spmb.js — beranda menyesuaikan diri dengan pengaturan superadmin:
   - SPMB ditutup: badge "resmi dibuka" → "ditutup", tombol Daftar disembunyikan,
     jadwal "Dibuka" → "Ditutup", info singkat (pesan superadmin / tanggal buka) di hero.
   - Hitung mundur penutupan bila jadwal tutup sudah diisi.
   - Grafik sisa kursi per jurusan: tampil di sebelah jadwal bila kuota sudah diisi.
   - Banner pengumuman, nomor WhatsApp & jam layanan, layar pemeliharaan.
   (Pop-up promo diatur terpisah di promo.js.)
   ============================================================ */
(function (root) {
  if (typeof document === "undefined") return;

  function terapkanDitutup(p) {
    const badge = document.getElementById("badgeSpmb");
    if (badge) {
      badge.removeAttribute("href");
      badge.setAttribute("role", "status");
      badge.style.background = "#3f3f46";
      badge.style.boxShadow = "none";
      badge.classList.remove("hover:-translate-y-0.5");
      badge.innerHTML = '<span class="h-2.5 w-2.5 rounded-full" style="background:#F87171" aria-hidden="true"></span> Pendaftaran SPMB 2026/2027 ditutup';
    }
    document.querySelectorAll("[data-spmb-daftar]").forEach((a) => (a.style.display = "none"));
    const jadwal = document.getElementById("jadwalSpmb");
    if (jadwal) {
      jadwal.textContent = "Ditutup";
      jadwal.className = "rounded-full bg-red-50 px-3 py-1 text-[13px] font-medium text-red-700";
    }
    const info = document.getElementById("spmbTutupInfo");
    if (info) {
      info.classList.remove("hidden");
      // pesan dari superadmin / jadwal buka (selalu lewat textContent)
      const pesan = info.querySelector("#spmbTutupPesan");
      if (pesan) pesan.textContent = root.Pengaturan.pesanKhusus(p);
    }
  }

  // "Pendaftaran ditutup dalam N hari" — diperbarui tiap menit selama halaman terbuka
  function pasangHitungMundur(p) {
    const el = document.getElementById("hitungMundur");
    if (!el || !p.spmbDibuka || p.jadwalTutup == null) return;
    const tampil = () => {
      const teks = root.Pengaturan.teksHitungMundur(p.jadwalTutup - Date.now());
      el.textContent = teks;
      el.classList.toggle("hidden", !teks);
    };
    tampil();
    setInterval(tampil, 60000);
  }

  /* ---------- grafik sisa kursi (panel gelap, section 2) ---------- */
  const WARNA_BATANG = { ok: "#4ADE80", wait: "#F2B53A", bad: "#F87171" };
  const tanpaGerak = () => !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);

  // Animasi pemancing daftar (mati bila pengunjung memilih "kurangi gerakan"):
  //  kq-bar kilau melintas di batang · kq-strip garis miring bergerak (kursi tinggal sedikit)
  //  kq-denyut label berdenyut · kq-goyang kalimat desakan bergoyang sesekali · kq-ajak tombol berdenyut pelan
  const CSS_KUOTA =
    ".kq-bar{position:relative;overflow:hidden}" +
    ".kq-bar::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);transform:translateX(-100%);animation:kq-sweep 2.2s ease-in-out 1.2s infinite}" +
    ".kq-strip{background-image:repeating-linear-gradient(45deg,rgba(0,0,0,.18) 0 7px,transparent 7px 14px);background-size:20px 20px;animation:kq-strip .7s linear infinite}" +
    ".kq-denyut{animation:kq-denyut 1.3s ease-in-out infinite}" +
    ".kq-goyang{animation:kq-goyang 3.2s ease-in-out infinite}" +
    ".kq-ajak{animation:kq-ajak 1.8s ease-in-out infinite}" +
    "@keyframes kq-sweep{0%{transform:translateX(-100%)}60%,100%{transform:translateX(100%)}}" +
    "@keyframes kq-strip{to{background-position:20px 0}}" +
    "@keyframes kq-denyut{0%,100%{transform:scale(1);box-shadow:0 0 0 0 rgba(242,181,58,.5)}50%{transform:scale(1.07);box-shadow:0 0 0 6px rgba(242,181,58,0)}}" +
    "@keyframes kq-goyang{0%,86%,100%{transform:translateX(0)}88%{transform:translateX(-3px)}91%{transform:translateX(3px)}94%{transform:translateX(-2px)}97%{transform:translateX(2px)}}" +
    "@keyframes kq-ajak{0%,100%{transform:scale(1)}50%{transform:scale(1.04)}}" +
    "@media (prefers-reduced-motion:reduce){.kq-bar::after,.kq-strip,.kq-denyut,.kq-goyang,.kq-ajak{animation:none}}";
  function pasangGayaKuota() {
    if (document.getElementById("gayaKuota")) return;
    const g = document.createElement("style");
    g.id = "gayaKuota";
    g.textContent = CSS_KUOTA;
    document.head.appendChild(g);
  }

  // Warna khas tiap jurusan (dipakai pada cincin & aksen kartu)
  const WARNA_JURUSAN = { DKV: "#0284C7", RPL: "#16A34A", TITL: "#F2B53A", TKR: "#8B5CF6", TSM: "#E11D48" };
  const TEKS_STATUS = { ok: "Masih lega", wait: "Segera habis", bad: "Penuh" };
  const SVG = "http://www.w3.org/2000/svg";
  const KELILING = 2 * Math.PI * 26;

  // Satu kartu per jurusan: cincin persen terisi, angka sisa kursi, status. Semua teks lewat textContent.
  function barisGrafik(k, terlaris) {
    const sisa = k.kuota - k.terisi;
    const warna = WARNA_JURUSAN[k.jurusan] || "#FFFFFF";
    const li = document.createElement("li");
    li.className = "relative overflow-hidden rounded-2xl bg-white p-4 shadow-soft ring-1 ring-hairline transition hover:-translate-y-0.5";
    li.style.borderTop = `4px solid ${warna}`;
    li.title = `${k.nama || k.jurusan}: ${k.terisi} dari ${k.kuota} kursi terisi`;

    const atas = document.createElement("div");
    atas.className = "flex items-center justify-between gap-2";
    const kode = document.createElement("span");
    kode.className = "rounded-full px-2.5 py-0.5 font-mono text-[12.5px] font-bold " + (k.jurusan === "TITL" ? "text-black" : "text-white");
    kode.style.backgroundColor = warna;
    kode.textContent = k.jurusan;
    atas.appendChild(kode);
    if (terlaris) {
      const hot = document.createElement("span");
      hot.className = "text-[11.5px] font-semibold text-warn-700";
      hot.textContent = "🔥 Paling diminati";
      atas.appendChild(hot);
    }

    const tengah = document.createElement("div");
    tengah.className = "mt-3 flex items-center gap-3";
    const cincin = document.createElementNS(SVG, "svg");
    cincin.setAttribute("viewBox", "0 0 64 64");
    cincin.setAttribute("class", "h-16 w-16 shrink-0 -rotate-90");
    cincin.setAttribute("role", "img");
    cincin.setAttribute("aria-label", `${k.jurusan}: ${k.terisi} dari ${k.kuota} kursi terisi`);
    const dasar = document.createElementNS(SVG, "circle");
    const isi = document.createElementNS(SVG, "circle");
    for (const c of [dasar, isi]) {
      c.setAttribute("cx", "32");
      c.setAttribute("cy", "32");
      c.setAttribute("r", "26");
      c.setAttribute("fill", "none");
      c.setAttribute("stroke-width", "8");
    }
    dasar.setAttribute("stroke", "rgb(229 231 235)");
    isi.setAttribute("stroke", k.nada === "bad" ? "#DC2626" : warna);
    isi.setAttribute("stroke-linecap", "round");
    isi.setAttribute("stroke-dasharray", String(KELILING));
    const target = KELILING * (1 - Math.min(100, Math.max(0, k.persen)) / 100);
    isi.setAttribute("stroke-dashoffset", String(tanpaGerak() ? target : KELILING));
    isi.style.transition = tanpaGerak() ? "none" : "stroke-dashoffset 1s cubic-bezier(.2,.8,.2,1)";
    cincin.append(dasar, isi);

    const angka = document.createElement("div");
    angka.className = "min-w-0";
    const besar = document.createElement("p");
    besar.className = "text-[30px] font-semibold leading-none" + (k.nada === "wait" ? " text-warn-700" : k.nada === "bad" ? " text-red-600" : " text-ink-900");
    besar.textContent = sisa > 0 ? String(sisa) : "0";
    const ket = document.createElement("p");
    ket.className = "mt-1 text-[12.5px] text-ink-600";
    ket.textContent = sisa > 0 ? "kursi tersisa" : "kursi habis";
    angka.append(besar, ket);
    tengah.append(cincin, angka);

    const bawah = document.createElement("div");
    bawah.className = "mt-3 flex items-center justify-between gap-2 text-[12px]";
    const chip = document.createElement("span");
    chip.className = "whitespace-nowrap rounded-full px-2.5 py-0.5 font-semibold" + (k.nada === "wait" ? " kq-denyut bg-warn-50 text-warn-700" : k.nada === "bad" ? " bg-red-50 text-red-700" : " bg-ok-50 text-ok-700");
    chip.textContent = sisa > 0 ? TEKS_STATUS[k.nada] || "Tersedia" : "Penuh";
    const info = document.createElement("span");
    info.className = "hidden whitespace-nowrap text-ink-500 sm:inline";
    info.textContent = `${k.persen}% terisi`;
    bawah.append(chip, info);

    li.append(atas, tengah, bawah);
    return { li, mulai: () => isi.setAttribute("stroke-dashoffset", String(target)) };
  }

  // Buang kerangka berkilau (shimmer) yang tampil selagi data kuota dimuat
  function hapusKerangkaKuota() {
    const k = document.getElementById("kuotaSkel");
    if (k) k.remove();
  }

  async function pasangKuota() {
    const panel = document.getElementById("kuotaPanel");
    const grafik = document.getElementById("kuotaGrafik");
    if (!panel || !grafik) return hapusKerangkaKuota();
    let ringkas = [];
    try {
      ringkas = root.Pengaturan.ringkasKuota(await root.Pengaturan.ambilKuota());
    } catch (_) {}
    const skel = document.getElementById("kuotaSkel");
    const tinggiSkel = skel ? skel.offsetHeight : 0;
    hapusKerangkaKuota();
    if (!ringkas.length) return; // belum ada kuota (atau gagal dimuat) → panel tetap tersembunyi
    pasangGayaKuota();
    const buka = ringkas.filter((k) => k.kuota - k.terisi > 0 && k.persen >= 50);
    const laris = buka.length ? buka.reduce((a, b) => (b.persen > a.persen ? b : a)) : null;
    const baris = ringkas.map((k) => barisGrafik(k, k === laris));
    baris.forEach((b) => grafik.appendChild(b.li));
    const desak = root.Pengaturan.kalimatDesak(ringkas);
    const $desak = document.getElementById("kuotaDesak");
    if ($desak && desak) {
      $desak.textContent = `🔥 ${desak}`;
      $desak.classList.remove("hidden");
    }
    if (tinggiSkel) panel.style.minHeight = tinggiSkel + "px"; // tidak lebih pendek dari kerangka: tanpa lompatan
    panel.classList.remove("hidden");
    // Batang tumbuh saat panel terlihat di layar
    const mulaiSemua = () => baris.forEach((b, i) => setTimeout(b.mulai, tanpaGerak() ? 0 : i * 130));
    if (tanpaGerak() || !("IntersectionObserver" in root)) mulaiSemua();
    else {
      const io = new root.IntersectionObserver(
        (e) => {
          if (e.some((x) => x.isIntersecting)) {
            io.disconnect();
            mulaiSemua();
          }
        },
        { threshold: 0.2 }
      );
      io.observe(panel);
    }
  }

  document.addEventListener("DOMContentLoaded", async () => {
    if (!root.Pengaturan) return hapusKerangkaKuota();
    let p;
    try {
      p = await root.Pengaturan.ambil();
    } catch (e) {
      hapusKerangkaKuota();
      throw e;
    }
    root.Pengaturan.terapkanKontak(p);
    root.Pengaturan.pasangBanner(p);
    if (!p.spmbDibuka) terapkanDitutup(p);
    pasangHitungMundur(p);
    if (p.spmbDibuka) pasangKuota();
    else hapusKerangkaKuota();
    root.Pengaturan.pasangPerawatan(p);
  });
})(typeof window !== "undefined" ? window : globalThis);
