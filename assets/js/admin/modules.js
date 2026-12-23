/* ============================================================
   admin-modules.js — semua modul admin dalam SATU halaman.
   Sidebar & topbar tetap; hanya isi #app yang berganti (tanpa muat ulang halaman).
   Rute: dashboard.html#verifikasi, #keuangan, #tes-fisik, #superadmin (kosong = dashboard).
   ============================================================ */
(function (root) {
  // Kolom "Status divisi lain": semua petugas bisa melihat posisi siswa di divisi lain
  // (hanya dibaca), jadi tidak perlu bertanya ke divisi sebelah.
  const SHEET_DIVISI = { verifikasi: "Verifikasi_Berkas", keuangan: "Keuangan_Voucher", fisik: "Tes_Fisik_Seragam" };
  const lintasUntuk = (sendiri) => Object.values(SHEET_DIVISI).filter((s) => s !== SHEET_DIVISI[sendiri]);
  // Keuangan = tahap terakhir: siswa baru "siap diproses" bila berkas beres dan lulus tes fisik.
  function kesiapan(r) {
    const l = r._lintas || {};
    const v = l[SHEET_DIVISI.verifikasi];
    const f = l[SHEET_DIVISI.fisik];
    const sp = v && v.statusPendaftaran && v.statusPendaftaran !== "-" ? v.statusPendaftaran : "Pending";
    if (sp === "Ditolak" || sp === "Mengundurkan Diri") return "Ditolak / mundur";
    const berkasBeres = (v && v.statusBerkas === "Berkas Terverifikasi") || sp === "Diverifikasi" || sp === "Diterima";
    if (!berkasBeres) return "Menunggu berkas";
    const tes = f && f.statusTesFisik && f.statusTesFisik !== "-" ? f.statusTesFisik : "Belum Tes";
    if (tes === "Tidak Lulus") return "Tidak lulus tes";
    if (tes !== "Lulus Tes") return "Menunggu tes fisik";
    return "Sudah siap diproses";
  }
  // "Siap diterima": berkas beres + sudah lunas + lulus tes fisik (belum berstatus Diterima).
  function kelengkapan(r, sendiri) {
    const l = r._lintas || {};
    const ambil = (k) => (sendiri === k ? r : l[SHEET_DIVISI[k]]) || {};
    const v = ambil("verifikasi"), u = ambil("keuangan"), f = ambil("fisik");
    const isi = (x, d) => (x && x !== "-" ? x : d);
    const sp = isi(v.statusPendaftaran, "Pending");
    if (sp === "Ditolak" || sp === "Mengundurkan Diri") return { kode: "Ditolak / mundur", kurang: [] };
    if (/(terdaftar|resmi|diterima|aktif)/i.test(r._resmi || "") && !/^(belum|tidak|-)/i.test(r._resmi)) return { kode: "Sudah jadi siswa resmi", kurang: [] };
    if (sp === "Diterima") return { kode: "Sudah diterima", kurang: [] };
    const kurang = [];
    if (!(v.statusBerkas === "Berkas Terverifikasi" || sp === "Diverifikasi")) kurang.push("berkas");
    if (!/^(Lunas|Dicicil)$/.test(u.statusBiayaDaftar)) kurang.push("bayar");
    if (isi(f.statusTesFisik, "Belum Tes") !== "Lulus Tes") kurang.push("tes fisik");
    return { kode: kurang.length ? "Belum lengkap" : "Siap diterima", kurang };
  }
  // Di dialog Verifikasi: memilih "Diterima" = tahap akhir (pengisian berkas terakhir). Catatan ikut kelengkapan semua divisi.
  function peringatanTahapAkhir(nilai, r, kini) {
    if (nilai !== "Diterima") return null;
    const kl = kelengkapan({ ...r, statusBerkas: kini.statusBerkas, statusPendaftaran: "Pending" }, "verifikasi");
    return kl.kurang.length
      ? { nada: "akhir", teks: `Tahap akhir: setelah disimpan, ini pengisian berkas terakhir dan siswa dianggap diterima. Masih kurang: ${kl.kurang.join(", ")}. Sebaiknya dilengkapi dulu.` }
      : { nada: "siap", teks: "Tahap akhir: berkas, pembayaran, dan tes fisik sudah lengkap. Setelah disimpan, ini pengisian berkas terakhir dan siswa dianggap diterima." };
  }
  const OPSI_LENGKAP = ["Siap diterima", "Belum lengkap", "Sudah diterima", "Sudah jadi siswa resmi", "Ditolak / mundur"];
  const saringLengkap = (sendiri) => ({ id: "lengkap", label: "Kelengkapan (semua divisi)", get: (r) => kelengkapan(r, sendiri).kode, options: OPSI_LENGKAP });
  // Titik kecil di samping nama siswa: kelengkapan sekilas (hijau siap, kuning belum lengkap, biru sudah diterima, merah ditolak/mundur)
  const WARNA_TITIK = { "Siap diterima": "#16A34A", "Belum lengkap": "#D97706", "Sudah diterima": "#0369A1", "Sudah jadi siswa resmi": "#0F766E", "Ditolak / mundur": "#DC2626" };
  function titikKelengkapan(r, sendiri) {
    const kl = kelengkapan(r, sendiri);
    const ket = kl.kode + (kl.kurang.length ? ` (kurang: ${kl.kurang.join(", ")})` : "");
    return `<span class="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style="background:${WARNA_TITIK[kl.kode]}" title="${Sheetson.escapeHtml(ket)}" role="img" aria-label="${Sheetson.escapeHtml(ket)}"></span>`;
  }
  // Isi pop-up "Cek divisi lain": ringkas, hanya dibaca
  function isiDivisiLain(r, sendiri) {
    const esc = Sheetson.escapeHtml;
    const ada = (v) => v && v !== "-";
    const l = r._lintas || {};
    const kl = kelengkapan(r, sendiri);
    const baris = (judul, isi) => `<div class="flex items-center justify-between gap-3 py-2.5"><span class="text-[14px] text-ink-600">${judul}</span><span class="text-right">${isi}</span></div>`;
    const tak = `<span class="text-ink-500">-</span>`;
    const v = l[SHEET_DIVISI.verifikasi];
    const u = l[SHEET_DIVISI.keuangan];
    const f = l[SHEET_DIVISI.fisik];
    const rows = [];
    if (sendiri !== "verifikasi")
      rows.push(baris("Berkas", v ? AdminUI.badge(AdminUI.isi(v.statusBerkas, "Belum Unggah")) : tak), baris("Pendaftaran", v ? AdminUI.badge(AdminUI.isi(v.statusPendaftaran, "Pending")) : tak));
    if (sendiri !== "keuangan")
      rows.push(baris("Pembayaran", u ? AdminUI.badge(AdminUI.isi(u.statusBiayaDaftar, "Belum Bayar")) : tak));
    if (sendiri !== "fisik")
      rows.push(baris("Tes fisik", f ? AdminUI.badge(AdminUI.isi(f.statusTesFisik, "Belum Tes")) : tak));
    if (sendiri !== "keuangan") rows.push(baris("Siswa resmi", AdminUI.badge(AdminUI.isi(r._resmi, "Belum Terdaftar"))));
    const kurang = kl.kurang.length ? `<p class="mt-1 text-[13px] text-ink-500">Yang masih kurang: ${esc(kl.kurang.join(", "))}.</p>` : "";
    const siap = sendiri === "keuangan" ? `<div class="mt-2 text-[13.5px]">${AdminUI.badge(kesiapan(r))}</div>` : "";
    return `<div class="rounded-md bg-sand px-3.5 py-3"><div class="font-semibold">${AdminUI.badge(kl.kode)}</div>${kurang}${siap}</div>
      <div class="mt-2 divide-y divide-hairline">${rows.join("")}</div>`;
  }
  // Catatan sistem pengunduran diri dipisah dari catatan untuk siswa
  function pisahCatatan(c) {
    const baris = String(c && c !== "-" ? c : "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    const awal = /^Pengunduran diri oleh siswa/;
    return {
      catatan: baris.filter((x) => !awal.test(x)).join("\n"),
      mundur: baris.filter((x) => awal.test(x)).map((x) => x.replace(awal, "").trim()).join("\n"),
    };
  }
  // ---------- aksi massal (dipakai modul Verifikasi & Keuangan) ----------
  // Antrean WhatsApp: browser memblokir banyak jendela sekaligus, jadi petugas menekan "Kirim" per orang.
  // opsi.templates: [{ kunci, label, isi, untuk(row) }]; baris tanpa template yang cocok dilewati.
  function dialogWaMassal(rows, page, catat, { judul, templates, sheet, tandaiTanggal, peringatan }) {
    const esc = Sheetson.escapeHtml;
    const { kelompok, dilewati } = Massal.bagiPerTemplate(rows, templates);
    const antrean = [];
    const bagian = kelompok.map((k, ki) => {
      const { siap, tanpaNomor } = Massal.susunAntrean(k.rows, k.template.isi);
      siap.forEach((x) => antrean.push({ ...x, ki }));
      return `<section class="mt-4">
        <label for="massalPesan${ki}" class="text-[13px] font-medium text-ink-600">${esc(k.template.label)} · ${k.rows.length} orang. Isi pesan (boleh diubah). Penanda: {nama} {nomor} {baris_catatan}${k.template.isi.includes("{sisa}") ? " {sisa}" : ""}</label>
        <textarea id="massalPesan${ki}" rows="6" class="mt-1 w-full rounded-md border border-line/60 bg-white px-3 py-2 text-[14px] focus:border-ink-900 focus:outline-none">${esc(k.template.isi)}</textarea>
        ${tanpaNomor.length ? `<p class="mt-1 text-[13px] text-red-700">Tanpa nomor WA (dilewati): ${esc(tanpaNomor.map((r) => r.namaLengkap || r.noPendaftaran).join(", "))}</p>` : ""}
      </section>`;
    });
    const hariIni = () => new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-");
    const html = `
      ${peringatan ? `<p id="massalPeringatan" class="rounded-md bg-warn-50 px-3 py-2 text-[13.5px] font-semibold text-warn-700" role="alert">${esc(peringatan)}</p>` : `<p id="massalPeringatan" class="hidden"></p>`}
      ${bagian.join("") || `<p class="text-[14px] text-ink-600">Tidak ada siswa terpilih yang cocok dengan template.</p>`}
      ${dilewati.length ? `<p class="mt-3 text-[13px] text-ink-600">${dilewati.length} siswa dilewati karena statusnya tidak sesuai.</p>` : ""}
      <p class="mt-4 text-[13px] text-ink-600">${antrean.length} orang tua bisa dikirimi. Tekan <b>Kirim</b> satu per satu; WhatsApp terbuka di tab baru.</p>
      <ul class="mt-2 divide-y divide-hairline rounded-md border border-hairline">${antrean
        .map((x, i) => `<li class="flex items-center justify-between gap-2 px-3 py-2"><span class="min-w-0 text-[14px]"><b>${esc(x.row.namaLengkap || "-")}</b><br><span class="font-mono text-[12px] text-ink-500">${esc(x.row.noPendaftaran || "")}${kelompok.length > 1 ? " · " + esc(kelompok[x.ki].template.label) : ""}</span></span><button type="button" data-kirim="${i}" class="shrink-0 rounded-full bg-ink-900 px-3.5 py-1.5 text-[13.5px] font-medium text-white hover:opacity-90">Kirim</button></li>`)
        .join("")}</ul>`;
    const overlay = AdminUI.openInfo({ title: judul, subtitle: `${rows.length} dipilih`, html, lebar: true });
    let terkirim = 0;
    overlay.addEventListener("click", async (e) => {
      const b = e.target.closest("button[data-kirim]");
      if (!b || b.disabled) return;
      const x = antrean[Number(b.dataset.kirim)];
      const pesan = Massal.isiPesan(overlay.querySelector(`#massalPesan${x.ki}`).value, x.row);
      window.open(`https://wa.me/${x.wa}?text=${encodeURIComponent(pesan)}`, "_blank", "noopener");
      b.disabled = true;
      b.textContent = "Terkirim ✓";
      b.classList.replace("bg-ink-900", "bg-green-700");
      terkirim++;
      if (tandaiTanggal) {
        try {
          const tgl = hariIni();
          await Sheetson.patchRow(sheet, x.row.rowIndex, { tglFollowUpWa: tgl });
          x.row.tglFollowUpWa = tgl;
          page.segarkan();
        } catch (_) {
          AdminUI.toast(`WhatsApp dibuka, tapi tanggal follow-up ${x.row.namaLengkap || ""} gagal disimpan.`, "error");
        }
      }
      catat({ perubahan: [`Kirim WA: ${x.row.namaLengkap || x.row.noPendaftaran}`], terkirim });
    });
    return overlay;
  }
  // Peringatan bila siswa belum bisa melihat hasil di situs (saklar di Superadmin → Pengaturan situs)
  async function cekHasilDiumumkan() {
    try {
      const { data } = await AdminAuth.getClient().from("pengaturan").select("nilai").eq("kunci", "hasil_diumumkan").maybeSingle();
      return !(data && data.nilai === false);
    } catch (_) {
      return true;
    }
  }

  // Ubah status banyak siswa sekaligus. "Diterima" sengaja tidak ada: tahap akhir harus diperiksa satu per satu.
  function dialogStatusMassal(rows, page, catat) {
    const esc = Sheetson.escapeHtml;
    const sel = (id, label, opsi) => `<label for="${id}" class="mt-3 block text-[13px] font-medium text-ink-600">${label}</label>
      <select id="${id}" class="mt-1 w-full rounded-md border border-line/60 bg-white px-3 py-2 text-[14.5px]"><option value="">(tidak diubah)</option>${opsi.map((o) => `<option>${esc(o)}</option>`).join("")}</select>`;
    const html = `<p class="text-[14px] text-ink-600">Berlaku untuk <b>${rows.length}</b> siswa terpilih. Status "Diterima" harus diubah satu per satu karena ada pemeriksaan tahap akhir. Siswa yang sudah mengundurkan diri dilewati.</p>
      ${sel("msBerkas", "Status berkas", ["Berkas Terverifikasi", "Berkas Ditolak", "Sudah Unggah", "Belum Unggah"])}
      ${sel("msDaftar", "Status pendaftaran", ["Pending", "Diverifikasi", "Ditolak"])}
      <p id="msInfo" class="mt-3 text-[13px] text-ink-600" aria-live="polite"></p>
      <button type="button" id="msTerapkan" class="mt-3 w-full rounded-full bg-pink-500 px-5 py-2.5 text-[14.5px] font-medium text-white hover:opacity-90">Terapkan ke ${rows.length} siswa</button>`;
    const overlay = AdminUI.openInfo({ title: "Ubah status massal", subtitle: `${rows.length} dipilih`, html });
    overlay.querySelector("#msTerapkan").addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      const baru = {};
      const sb = overlay.querySelector("#msBerkas").value;
      const sd = overlay.querySelector("#msDaftar").value;
      if (sb) baru.statusBerkas = sb;
      if (sd) baru.statusPendaftaran = sd;
      const $i = overlay.querySelector("#msInfo");
      if (!Object.keys(baru).length) return void ($i.textContent = "Pilih minimal satu status yang mau diubah.");
      if (!(await Dialog.confirm(`${Object.entries(baru).map(([k, v]) => `${k} → ${v}`).join("\n")}`, { judul: `Ubah ${rows.length} siswa?` }))) return;
      btn.disabled = true;
      let ok = 0, lewat = 0;
      const gagal = [];
      for (const r of rows) {
        if (r.statusPendaftaran === "Mengundurkan Diri") { lewat++; continue; }
        $i.textContent = `Menyimpan ${ok + gagal.length + lewat + 1} dari ${rows.length}…`;
        try {
          await Sheetson.patchRow("Verifikasi_Berkas", r.rowIndex, baru);
          Object.assign(r, baru);
          ok++;
        } catch (err) {
          gagal.push(r.namaLengkap || r.noPendaftaran);
        }
      }
      catat({ perubahan: Object.entries(baru).map(([k, v]) => `${k} → ${v}`), berhasil: ok, dilewati: lewat, gagal: gagal.length });
      if ("statusPendaftaran" in baru) AdminUI.sinkronDiterima(page.rows, null);
      page.segarkan();
      $i.textContent = `Selesai: ${ok} diubah${lewat ? `, ${lewat} dilewati (mundur)` : ""}${gagal.length ? `, GAGAL: ${gagal.join(", ")}` : ""}.`;
      btn.disabled = false;
      btn.textContent = "Selesai";
    });
  }
  // ---------- cetak dokumen (kartu peserta, daftar hadir, rekap kas) ----------
  async function bacaTeksPengaturan(kunci) {
    try {
      const { data } = await AdminAuth.getClient().from("pengaturan").select("teks").eq("kunci", kunci).maybeSingle();
      return (data && data.teks) || "";
    } catch (_) {
      return "";
    }
  }
  async function cetakDokumen(jenis, rows, catat, opsi) {
    if (!root.Cetak) return AdminUI.toast("Fitur cetak belum termuat. Muat ulang halaman.", "error");
    const tanggal = AdminUI.formatWaktu(new Date().toISOString());
    const logo = new URL("../assets/img/logo.webp", root.location.href).href;
    const html =
      jenis === "kartu" ? Cetak.kartuPeserta(rows, { logo, tanggal, jadwal: await bacaTeksPengaturan("jadwal_tes") })
      : jenis === "hadir" ? Cetak.daftarHadir(rows, { judul: (opsi && opsi.judul) || "Tes Fisik", tanggal })
      : Cetak.rekapKas(rows, { tanggal, judulTanggal: (opsi && opsi.judulTanggal) || "" });
    Cetak.cetak(html);
    catat({ perubahan: [`Cetak ${jenis === "kartu" ? "kartu peserta" : jenis === "hadir" ? "daftar hadir" : "rekap kas"}: ${rows.length} baris`] });
  }
  // Bukti lulus tahap: siswa membawanya ke bidang berikutnya, jadi tidak perlu ditanyakan lagi
  function cetakBukti(tahap, rows, profile, modul) {
    if (!root.Cetak) return AdminUI.toast("Fitur cetak belum termuat. Muat ulang halaman.", "error");
    const sisa = (r) => (tahap === "bayar" ? Pembayaran.sisa(r) : 0);
    const lulus = rows.filter((r) => Cetak.lulusTahap(tahap, r, sisa(r)));
    if (!lulus.length) return AdminUI.toast("Belum ada siswa terpilih yang lulus tahap ini.", "error");
    const logo = new URL("../assets/img/logo.webp", root.location.href).href;
    Cetak.cetak(Cetak.buktiTahap(lulus, { tahap, logo, sisa, tanggal: AdminUI.formatWaktu(new Date().toISOString()), petugas: profile.nama_lengkap }));
    if (lulus.length < rows.length) AdminUI.toast(`${rows.length - lulus.length} siswa dilewati karena belum lulus tahap ini.`, "error");
    AdminAuth.catat({ aksi: "Cetak bukti tahap", modul, sasaran: lulus.length === 1 ? `${lulus[0].namaLengkap || ""} · ${lulus[0].noPendaftaran || ""}` : `${lulus.length} siswa` });
  }
  const aksiBukti = (tahap, profile, modul) => ({ label: "Cetak bukti tahap", show: (r) => !!(root.Cetak && Cetak.lulusTahap(tahap, r)), run: (r) => cetakBukti(tahap, [r], profile, modul) });
  const massalBukti = (tahap, profile, modul) => ({ label: "Cetak bukti tahap", jalankan: (rows) => cetakBukti(tahap, rows, profile, modul) });

  // Rekap kas: per tanggal bayar (kolom tglBayar, terisi otomatis saat Lunas) atau semua baris terpilih
  function dialogRekapKas(rows, catat) {
    const iso = new Date().toLocaleDateString("sv-SE");
    const html = `<p class="text-[14px] text-ink-600">Dari <b>${rows.length}</b> baris terpilih. Hanya yang berstatus Lunas dicetak.</p>
      <label for="rkTgl" class="mt-3 block text-[13px] font-medium text-ink-600">Tanggal bayar</label>
      <input id="rkTgl" type="date" value="${iso}" class="mt-1 w-full rounded-md border border-line/60 bg-white px-3 py-2 text-[14.5px]" />
      <p id="rkInfo" class="mt-2 text-[13px] text-ink-600" aria-live="polite"></p>
      <button type="button" id="rkTanggal" class="mt-3 w-full rounded-full bg-ink-900 px-5 py-2.5 text-[14.5px] font-medium text-white hover:opacity-90">Cetak untuk tanggal itu</button>
      <button type="button" id="rkSemua" class="mt-2 w-full rounded-full px-5 py-2.5 text-[14.5px] font-medium shadow-[inset_0_0_0_1px_rgb(var(--garis-tombol))] hover:bg-sand">Cetak semua yang terpilih</button>`;
    const overlay = AdminUI.openInfo({ title: "Cetak rekap kas", subtitle: `${rows.length} dipilih`, html });
    const $tgl = overlay.querySelector("#rkTgl");
    const $info = overlay.querySelector("#rkInfo");
    const segarkan = () => {
      const h = Cetak.saringTanggalBayar(rows, $tgl.value);
      $info.textContent = `${h.cocok.length} lunas pada tanggal itu.${h.tanpaTanggal ? ` ${h.tanpaTanggal} lunas lain belum punya tanggal bayar (tercatat sebelum fitur ini); gunakan "semua yang terpilih" untuk menyertakannya.` : ""}`;
    };
    $tgl.addEventListener("change", segarkan);
    segarkan();
    overlay.querySelector("#rkTanggal").addEventListener("click", () => {
      const h = Cetak.saringTanggalBayar(rows, $tgl.value);
      if (!h.cocok.length) return void ($info.textContent = "Tidak ada pembayaran lunas pada tanggal itu.");
      const [y, m, d] = $tgl.value.split("-");
      cetakDokumen("kas", h.cocok, catat, { judulTanggal: `Tanggal bayar: ${d}-${m}-${y}` });
    });
    overlay.querySelector("#rkSemua").addEventListener("click", () => cetakDokumen("kas", rows, catat));
  }
  const PESAN_VERIFIKASI = "Assalamualaikum / Selamat siang Bapak/Ibu orang tua dari *{nama}*.\n\nKami dari Panitia SPMB SMK Tamansiswa Jetis terkait pendaftaran nomor *{nomor}*.\n{baris_catatan}\nTerima kasih.";
  const PESAN_DITERIMA = "Assalamualaikum / Selamat siang Bapak/Ibu orang tua dari *{nama}*.\n\nAlhamdulillah, berdasarkan hasil seleksi SPMB SMK Tamansiswa Jetis, pendaftar nomor *{nomor}* dinyatakan *DITERIMA*. Selamat!\n\nSilakan menghubungi panitia untuk informasi daftar ulang. Anda juga dapat melihat status di menu Cek Status pada situs pendaftaran.\n\nTerima kasih.";
  const PESAN_DITOLAK = "Assalamualaikum / Selamat siang Bapak/Ibu orang tua dari *{nama}*.\n\nTerima kasih telah mendaftar di SMK Tamansiswa Jetis. Mohon maaf, berdasarkan hasil seleksi SPMB, pendaftar nomor *{nomor}* belum dapat kami terima.\n{baris_catatan}\nKami mendoakan yang terbaik untuk ananda. Terima kasih.";
  const PESAN_BAYAR = "Assalamualaikum / Selamat siang Bapak/Ibu orang tua dari *{nama}*.\n\nKami dari Panitia SPMB SMK Tamansiswa Jetis. Pendaftaran nomor *{nomor}* belum tercatat lunas biaya pendaftarannya. Sisa yang perlu dibayar: *{sisa}*. Mohon diselesaikan sesuai ketentuan, atau abaikan pesan ini bila sudah membayar.\n\nTerima kasih.";

  const KUNCI_CADANGAN = "spmb-admin-cadangan-terakhir";
  const MODULES = {
    "dashboard": {
      title: 'Dashboard',
      roles: [],
      async mount(app, profile) {

        const esc = Sheetson.escapeHtml;
        const ditolak = false;
        const cards = AdminAuth.modulesFor(profile.role)
          .map(
            (m) => `<a href="${m.href}" class="group block px-4 py-3.5 hover:bg-brand-50">
              <span class="flex items-center justify-between text-[15px] font-medium">${esc(m.title)}<span aria-hidden="true" class="text-ink-300 transition group-hover:translate-x-0.5 group-hover:text-ink-900">→</span></span>
              <span class="mt-0.5 block text-[13.5px] text-ink-500">${esc(m.desc)}</span></a>`
          )
          .join("");
        app.innerHTML = `
          ${ditolak ? `<p class="mb-4 bg-warn-50 p-4 text-[15px] font-semibold text-warn-700" role="alert">Anda tidak punya akses ke halaman itu. Pilih modul sesuai tugas Anda.</p>` : ""}
          <div class="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 class="text-[26px] font-semibold tracking-tight">Halo, ${esc(profile.nama_lengkap || "Petugas")}</h1>
              <p class="mt-1 text-[15px] text-ink-600">Ringkasan pendaftaran SPMB 2026/2027.</p>
            </div>
          </div>
          <div id="newSlot"></div>
          <div id="dobelSlot"></div>
          <div id="tugasSlot"></div>
          <div id="trenSlot"></div>
          <div id="dashStats" class="mt-6"><div class="grid grid-cols-2 gap-4 sm:grid-cols-5" aria-hidden="true"><div class="skeleton h-16"></div><div class="skeleton h-16"></div><div class="skeleton h-16"></div><div class="skeleton h-16"></div><div class="skeleton h-16"></div></div></div>

          <div class="mt-8 grid gap-6 xl:grid-cols-[1fr_360px]">
            <section aria-labelledby="terbaruJudul">
              <h2 id="terbaruJudul" class="text-[15px] font-semibold">Pendaftar terbaru</h2>
              <div id="terbaru" class="mt-3"><div class="space-y-2" aria-hidden="true"><div class="skeleton h-12"></div><div class="skeleton h-12"></div><div class="skeleton h-12"></div><div class="skeleton h-12"></div><div class="skeleton h-12"></div></div></div>
            </section>
            <section aria-labelledby="modulJudul">
              <h2 id="modulJudul" class="text-[15px] font-semibold">Modul tugas Anda</h2>
              <div class="mt-3 divide-y divide-hairline rounded-lg border border-hairline bg-white">${cards}</div>
              <p class="mt-3 text-[13px] text-ink-500">Perubahan langsung tersimpan di Google Sheets panitia, yang tetap bisa dibuka seperti biasa.</p>
            </section>
          </div>`;

        const val = (v, d) => (v && v !== "-" ? v : d);
        const NAMA_SHEET = ["Data_Pendaftar", "Verifikasi_Berkas", "Keuangan_Voucher", "Tes_Fisik_Seragam"];
        let data = null; // { daftar, verif, uang, fisik }
        const baruDash = new Set(); // pendaftar masuk sendiri yang belum diklik (rowIndex)
        const lencana = '<span class="mr-1.5 inline-block rounded-full bg-pink-500 px-1.5 py-0.5 align-middle text-[10.5px] font-semibold uppercase leading-none tracking-wide text-white">Baru</span>';
        const showNew = AdminUI.newBanner(document.getElementById("newSlot"), () => {
          baruDash.clear();
          showNew(0);
          tampilDash();
        });
        function tampilDash() {
          const { daftar, verif, uang, fisik } = data;
          const $s = document.getElementById("dashStats");
          const $t = document.getElementById("terbaru");
          const count = (rows, f, v, d) => rows.filter((r) => val(r[f], d) === v).length;
          $s.innerHTML = AdminUI.statCards([
            { label: "total pendaftar", value: daftar.length },
            { label: "pending", value: count(verif, "statusPendaftaran", "Pending", "Pending"), tone: "wait" },
            { label: "diterima", value: count(verif, "statusPendaftaran", "Diterima", "Pending"), tone: "ok" },
            { label: "sudah lunas", value: count(uang, "statusBiayaDaftar", "Lunas", "Belum Bayar"), tone: "info" },
            { label: "sudah tes fisik", value: fisik.filter((r) => val(r.statusTesFisik, "Belum Tes") !== "Belum Tes").length, tone: "ok" },
          ]);
          renderDobel(daftar);
          renderTugas();
          renderTren();
          const status = new Map(verif.map((r) => [r.noPendaftaran, r.statusPendaftaran]));
          const recent = [...daftar].sort((a, b) => AdminUI.waktuKey(b.createdAt) - AdminUI.waktuKey(a.createdAt)).slice(0, 10);
          $t.innerHTML = recent.length
            ? `<div class="overflow-x-auto rounded-lg border border-hairline bg-white"><table class="w-full text-left text-[14.5px]">
                <thead class="border-b border-hairline bg-brand-50 text-[12.5px] text-ink-500"><tr>
                  <th scope="col" class="px-4 py-3 font-medium">Siswa</th><th scope="col" class="px-4 py-3 font-medium">Jurusan</th>
                  <th scope="col" class="px-4 py-3 font-medium">Daftar</th><th scope="col" class="px-4 py-3 font-medium">Status</th></tr></thead>
                <tbody class="divide-y divide-hairline">${recent
                  .map(
                    (r) => `<tr data-rid="${esc(r.rowIndex)}" class="${baruDash.has(String(r.rowIndex)) ? "bg-pink-100" : ""}"><td class="px-4 py-3">${baruDash.has(String(r.rowIndex)) ? lencana : ""}<b class="font-semibold">${esc(r.namaLengkap || "-")}</b><br><span class="font-mono text-[12.8px] text-ink-500">${esc(r.noPendaftaran || "")}</span></td>
                      <td class="px-4 py-3">${esc(r.jurusan1 || "-")}</td>
                      <td class="px-4 py-3 font-mono text-[13px] text-ink-600">${esc(AdminUI.formatWaktu(r.createdAt))}</td>
                      <td class="px-4 py-3">${AdminUI.badge(status.get(r.noPendaftaran) || "Pending")}</td></tr>`
                  )
                  .join("")}</tbody></table></div>`
            : `<div class="rounded-lg border border-dashed border-hairline p-10 text-center text-[15px] text-ink-500">Belum ada pendaftar.</div>`;
        }
        // Grafik tren pendaftar per hari (SVG sederhana, tanpa pustaka)
        let rentangTren = 14;
        function renderTren() {
          const $t = document.getElementById("trenSlot");
          if (!root.Tugas || !data.daftar.length) { $t.innerHTML = ""; return; }
          const t = root.Tugas.tren(data.daftar, { hari: rentangTren, parse: AdminUI.parseWaktu });
          const maks = Math.max(1, ...t.hari.map((h) => h.jumlah));
          const W = 560, H = 130, atas = 14, bawah = 22, lebarBar = W / t.hari.length;
          const bar = t.hari
            .map((h, i) => {
              const tinggi = Math.round((h.jumlah / maks) * (H - atas - bawah));
              const x = i * lebarBar + lebarBar * 0.15;
              const puncak = t.puncak && h.tanggal === t.puncak.tanggal;
              const label = `${Number(h.tanggal.slice(8))}/${Number(h.tanggal.slice(5, 7))}`;
              return `<g><title>${label}: ${h.jumlah} pendaftar</title>
                <rect x="${x.toFixed(1)}" y="${H - bawah - tinggi}" width="${(lebarBar * 0.7).toFixed(1)}" height="${Math.max(tinggi, h.jumlah ? 2 : 0)}" rx="2" fill="${puncak ? "#16523a" : "#7fb69b"}"/>
                ${h.jumlah ? `<text x="${(x + lebarBar * 0.35).toFixed(1)}" y="${H - bawah - tinggi - 3}" text-anchor="middle" font-size="9" fill="#444">${h.jumlah}</text>` : ""}
                ${t.hari.length <= 14 || i % 2 === 0 ? `<text x="${(x + lebarBar * 0.35).toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="9" fill="#777">${label}</text>` : ""}</g>`;
            })
            .join("");
          const rata = (t.total / t.hari.length).toFixed(1).replace(".", ",");
          const pil = (n) => `<button type="button" data-tren="${n}" class="rounded-full px-3 py-1 text-[13px] font-medium ${n === rentangTren ? "bg-ink-900 text-white" : "shadow-[inset_0_0_0_1px_rgb(var(--garis-tombol))] hover:bg-sand"}">${n} hari</button>`;
          $t.innerHTML = `<section class="mt-8" aria-labelledby="trenJudul">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 id="trenJudul" class="text-[15px] font-semibold">Pendaftar per hari</h2>
              <div class="flex gap-1">${pil(14)}${pil(30)}</div>
            </div>
            <div class="mt-3 rounded-lg border border-hairline bg-white p-4">
              <svg viewBox="0 0 ${W} ${H}" class="w-full" role="img" aria-label="Grafik batang jumlah pendaftar per hari, ${rentangTren} hari terakhir">${bar}</svg>
              <p class="mt-2 text-[13px] text-ink-600">${t.total} pendaftar dalam ${rentangTren} hari · rata-rata ${rata} per hari${t.puncak ? ` · terbanyak ${Number(t.puncak.tanggal.slice(8))}/${Number(t.puncak.tanggal.slice(5, 7))} (${t.puncak.jumlah})` : ""}</p>
            </div></section>`;
        }
        document.getElementById("trenSlot").addEventListener("click", (e) => {
          const b = e.target.closest("button[data-tren]");
          if (!b) return;
          rentangTren = Number(b.dataset.tren);
          renderTren();
        });
        // "Perlu ditindak": hitungan cepat sesuai peran, tiap kartu membuka modulnya
        function renderTugas() {
          const $g = document.getElementById("tugasSlot");
          const daftarTugas = root.Tugas ? root.Tugas.hitung(data, profile.role).filter((t) => t.jumlah > 0) : [];
          if (profile.role === "superadmin") {
            const terakhir = Number(localStorage.getItem(KUNCI_CADANGAN)) || 0;
            const hari = terakhir ? Math.floor((Date.now() - terakhir) / 86400000) : null;
            if (hari === null || hari >= 7)
              daftarTugas.push({ label: hari === null ? "Data belum pernah dicadangkan" : `Cadangan terakhir ${hari} hari lalu`, jumlah: "!", href: "#superadmin", nada: "wait" });
          }
          if (!daftarTugas.length) { $g.innerHTML = ""; return; }
          const warna = { wait: "text-amber-700", info: "text-sky-700", ok: "text-green-700" };
          $g.innerHTML = `<section class="mt-6" aria-labelledby="tugasJudul">
            <h2 id="tugasJudul" class="text-[15px] font-semibold">Perlu ditindak</h2>
            <div class="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">${daftarTugas
              .map((t) => `<a href="${esc(t.href)}" class="group flex items-center justify-between gap-3 rounded-lg border border-hairline bg-white px-4 py-3 hover:bg-brand-50">
                <span class="text-[14.5px]">${esc(t.label)}</span>
                <span class="text-[22px] font-semibold ${warna[t.nada] || ""}">${t.jumlah}</span></a>`)
              .join("")}</div></section>`;
        }
        // klik baris baru → warnanya jadi sama seperti yang lain
        document.getElementById("terbaru").addEventListener("click", (e) => {
          const tr = e.target.closest("tr[data-rid]");
          if (!tr || !baruDash.delete(tr.dataset.rid)) return;
          tr.classList.remove("bg-pink-100");
          tr.querySelectorAll("span.uppercase").forEach((b) => b.remove());
          showNew(baruDash.size);
        });
        // Langsung: pendaftar baru masuk sendiri. Hanya baris baru dari tiap sheet yang diminta (4 permintaan kecil).
        async function tambahBaru(masuk) {
          if (!data) return;
          const ada = new Set(data.daftar.map((r) => String(r.rowIndex)));
          const segar = masuk.filter((r) => !ada.has(String(r.rowIndex)));
          if (!segar.length) return;
          const [verif, uang, fisik] = await Promise.all(
            [["verif", "Verifikasi_Berkas"], ["uang", "Keuangan_Voucher"], ["fisik", "Tes_Fisik_Seragam"]].map(([k, sheet]) =>
              Sheetson.rowsAfter(sheet, data[k].length).catch(() => [])
            )
          );
          // array yang sama dengan salinan sementara Sheetson → pindah menu tetap konsisten
          data.daftar.push(...segar);
          data.verif.push(...verif);
          data.uang.push(...uang);
          data.fisik.push(...fisik);
          segar.forEach((r) => baruDash.add(String(r.rowIndex)));
          tampilDash();
          showNew(baruDash.size);
        }
        let watcher = null; // mulai memantau setelah data pertama tampil
        // Perubahan status oleh petugas lain: segarkan diam-diam bila tab dibuka lagi setelah >5 menit tersembunyi
        let tersembunyiSejak = 0;
        const saatTampil = () => {
          if (document.visibilityState === "hidden") return void (tersembunyiSejak = Date.now());
          if (tersembunyiSejak && Date.now() - tersembunyiSejak > 5 * 60000) loadDash(true);
          tersembunyiSejak = 0;
        };
        document.addEventListener("visibilitychange", saatTampil);
        const lepasSegar = AdminUI.daftarPengamat({ stop: () => { document.removeEventListener("visibilitychange", saatTampil); lepasSegar(); } });
        async function loadDash(fresh) {
          const $s = document.getElementById("dashStats");
          const bar = document.createElement("div");
          bar.className = "loadbar";
          document.body.appendChild(bar);
          try {
            const [daftar, verif, uang, fisik] = await Promise.all(NAMA_SHEET.map((s) => Sheetson.getRows(s, { fresh: fresh === true })));
            data = { daftar, verif, uang, fisik };
            tampilDash();
            AdminUI.sinkronDiterima(verif, daftar, profile.role);
            showNew(baruDash.size);
            if (!watcher) watcher = AdminUI.watchNew("Data_Pendaftar", () => data.daftar.length, tambahBaru);
            bar.remove();
          } catch (e) {
            bar.remove();
            $s.innerHTML = `<div class="flex flex-wrap items-center justify-between gap-3 bg-red-50 p-4 text-[15px] font-semibold text-red-700"><span>${esc(e.message)}. Periksa internet Anda.</span><button type="button" data-coba class="rounded-md bg-ink-900 px-3 py-1.5 text-[14px] font-medium text-white hover:opacity-90">Coba lagi</button></div>`;
            $s.querySelector("[data-coba]").addEventListener("click", () => loadDash(true));
          }
        }
        /* ---------- nomor pendaftaran dobel: peringatan + "Beri nomor baru" ---------- */
        const SHEETS_NOMOR = ["Data_Pendaftar", "Verifikasi_Berkas", "Keuangan_Voucher", "Tes_Fisik_Seragam"];
        const bolehGanti = ["superadmin", "verifikasi"].includes(profile.role);
        let grupDobel = [];
        const toWa = (n) => {
          const d = String(n || "").replace(/\D/g, "");
          return d.startsWith("0") ? "62" + d.slice(1) : d.startsWith("62") ? d : d ? "62" + d : "";
        };
        function renderDobel(daftar) {
          grupDobel = AdminUI.cariNomorDobel(daftar);
          const $d = document.getElementById("dobelSlot");
          if (!grupDobel.length) {
            $d.innerHTML = "";
            return;
          }
          const orangHtml = (g, r, i) => `
            <li class="flex flex-wrap items-center justify-between gap-2 py-2">
              <span class="min-w-0">
                <b class="font-semibold">${esc(r.namaLengkap || "-")}</b>
                <span class="text-[13px] text-ink-600"> · NISN ${esc(r.nisn || "-")} · ${esc(r.jurusan1 || "-")} · daftar ${esc(AdminUI.formatWaktu(r.createdAt))}</span>
              </span>
              ${
                i === 0
                  ? `<span class="rounded-full bg-white px-2.5 py-1 text-[12.5px] font-medium text-ink-600 shadow-[inset_0_0_0_1px_rgb(var(--hairline))]">daftar lebih dulu · tetap ${esc(g.nomor)}</span>`
                  : bolehGanti
                    ? `<button type="button" data-ganti="${esc(g.nomor)}|${esc(r.rowIndex)}" class="rounded-full bg-red-600 px-3.5 py-1.5 text-[13.5px] font-semibold text-white hover:bg-red-700">Beri nomor baru</button>`
                    : `<span class="text-[12.5px] text-red-700">minta superadmin/verifikasi memberi nomor baru</span>`
              }
            </li>`;
          $d.innerHTML = `
            <section class="mt-6 rounded-lg border border-red-300 bg-red-50 p-4" role="alert" aria-labelledby="dobelJudul">
              <h2 id="dobelJudul" class="flex items-center gap-2 text-[15px] font-semibold text-red-700">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>
                Nomor pendaftaran dobel (${grupDobel.length})
              </h2>
              <p class="mt-1 text-[13.5px] text-ink-600">Pendaftar yang lebih dulu tetap memegang nomornya. Yang belakangan diberi nomor baru — otomatis diganti di keempat sheet, lalu kabari lewat WhatsApp.</p>
              ${grupDobel
                .map(
                  (g) => `<div class="mt-3"><p class="font-mono text-[13px] font-medium">${esc(g.nomor)} · dipakai ${g.orang.length} pendaftar</p>
                    <ul class="divide-y divide-red-200">${g.orang.map((r, i) => orangHtml(g, r, i)).join("")}</ul></div>`
                )
                .join("")}
            </section>`;
        }
        async function beriNomorBaru(nomor, rowIndex, btn) {
          const g = grupDobel.find((x) => x.nomor === nomor);
          const orang = g && g.orang.find((r) => String(r.rowIndex) === String(rowIndex));
          if (!orang) return;
          if (!(await Dialog.confirm(`Nomor ${nomor} tetap dipegang ${g.orang[0].namaLengkap} (daftar lebih dulu).\nNomor baru otomatis diganti di keempat sheet.`, { judul: `Beri nomor baru untuk ${orang.namaLengkap}?` }))) return;
          btn.disabled = true;
          btn.textContent = "Memproses…";
          try {
            const semua = await Promise.all(SHEETS_NOMOR.map((s) => Sheetson.getRows(s, { fresh: true })));
            const terpakai = [...new Set(semua.flatMap((rows) => rows.map((r) => String(r.noPendaftaran ?? "").trim()).filter((n) => n && n !== "-")))];
            const { data: baru, error } = await AdminAuth.getClient().rpc("ganti_no_pendaftaran", {
              p_nisn: String(orang.nisn ?? ""),
              p_jurusan: orang.jurusan1,
              p_terpakai: terpakai,
            });
            if (error) {
              throw new Error(
                /function|schema cache|not find/i.test(error.message)
                  ? "Fungsi database belum terpasang. Jalankan ulang supabase/02-nomor-pendaftaran.sql di Supabase."
                  : error.message
              );
            }
            // urutan kemunculan orang ini di antara pemegang nomor yang sama (menurut baris Data_Pendaftar)
            const urutanKe = semua[0]
              .filter((r) => String(r.noPendaftaran ?? "").trim() === nomor)
              .sort((a, b) => a.rowIndex - b.rowIndex)
              .findIndex((r) => String(r.rowIndex) === String(orang.rowIndex));
            AdminAuth.catat({
              aksi: "Beri nomor baru",
              modul: "Dashboard",
              sasaran: `${orang.namaLengkap || ""} · NISN ${orang.nisn || "-"}`,
              detail: { perubahan: [`No. pendaftaran: ${nomor} → ${baru}`] },
            });
            const terlewat = [];
            for (let i = 0; i < SHEETS_NOMOR.length; i++) {
              const row = AdminUI.barisMilik(semua[i], nomor, orang.namaLengkap, Math.max(urutanKe, 0));
              if (row) await Sheetson.patchRow(SHEETS_NOMOR[i], row.rowIndex, { noPendaftaran: baru });
              else terlewat.push(SHEETS_NOMOR[i]);
            }
            AdminUI.toast(
              terlewat.length
                ? `Nomor baru ${baru}. Periksa manual sheet: ${terlewat.join(", ")}`
                : `${orang.namaLengkap}: nomor baru ${baru} (keempat sheet diperbarui)`,
              terlewat.length ? "error" : "ok"
            );
            const wa = toWa(orang.waOrtu) || toWa(orang.whatsapp);
            if (wa) window.open(`https://wa.me/${wa}?text=${encodeURIComponent(AdminUI.pesanNomorBaru(orang.namaLengkap, nomor, baru))}`, "_blank", "noopener");
            await loadDash(true);
          } catch (e) {
            btn.disabled = false;
            btn.textContent = "Beri nomor baru";
            AdminUI.toast(e.message, "error");
          }
        }
        document.getElementById("dobelSlot").addEventListener("click", (e) => {
          const b = e.target.closest("button[data-ganti]");
          if (!b) return;
          const [nomor, rowIndex] = b.dataset.ganti.split("|");
          beriNomorBaru(nomor, rowIndex, b);
        });

        loadDash();

      },
    },
    "verifikasi": {
      title: 'Verifikasi Berkas',
      roles: ["verifikasi"],
      async mount(app, profile) {

        const esc = Sheetson.escapeHtml;

        // Kolom Berkas dibuat ringkas: satu tombol "Berkas 2/3"; daftar lengkap + unduh ada di pop-up.
        const petaBerkas = new Map();
        const links = (row) => {
          const daftar = Sheetson.daftarBerkas(row);
          const terisi = daftar.filter((b) => b.url);
          if (!terisi.length) return `<span class="text-ink-500">Belum ada</span>`;
          petaBerkas.set(String(row.rowIndex), row);
          const ada = (id) => daftar.some((b) => b.id === id && b.url);
          const lama = daftar.some((b) => b.lama && b.url) && !Sheetson.JENIS_BERKAS.some((j) => ada(j.id));
          const teks = lama ? "1 berkas" : `${Sheetson.JUMLAH_WAJIB - Sheetson.kurangBerkas(row).length}/${Sheetson.JUMLAH_WAJIB}`;
          return `<button type="button" data-berkas-row="${esc(row.rowIndex)}" class="rounded-full px-3 py-1 text-[13.5px] font-semibold text-brand-700 shadow-[inset_0_0_0_1px_rgb(var(--garis-tombol))] hover:bg-sand">Berkas ${teks}</button>`;
        };
        // Pop-up berkas: tiap jenis punya Lihat dan Unduh
        const unduhUrl = (b) => {
          const ext = (b.url.split("?")[0].match(/\.(pdf|jpe?g|png)$/i) || [".pdf"])[0].toLowerCase();
          return b.url + (b.url.includes("?") ? "&" : "?") + "download=" + encodeURIComponent((b.label || "berkas").replace(/\s+/g, "-") + ext);
        };
        const jenisBerkas = (b) => (b.lama ? "Berkas sebelumnya" : b.label);
        const jenisFile = (url) => {
          const e = ((String(url).split("?")[0].match(/\.([a-z0-9]+)$/i) || [])[1] || "").toLowerCase();
          return /^(jpe?g|png|webp|gif)$/.test(e) ? "gambar" : e === "pdf" ? "pdf" : "lain";
        };
        // Pop-up berkas: pilih jenis di atas, pratinjau langsung di bawahnya, tombol Unduh / Buka di tab baru
        const bukaBerkas = (row, awalId) => {
          const daftar = Sheetson.daftarBerkas(row);
          const berkasAda = daftar.filter((b) => b.url);
          // Bila ada 2 berkas atau lebih, tab pertama = semua berkas digabung jadi 1 file PDF (dibuat di peramban)
          const ada = berkasAda.length > 1 && root.GabungBerkas ? [{ gabungan: true, label: "Semua berkas (1 file)" }, ...berkasAda] : berkasAda;
          const ijazahAda = daftar.some((b) => (b.id === "ijazah" || b.id === "skl") && b.url);
          const kurang = daftar.filter((b) => !b.url && (b.wajib || (b.id === "ijazah" && !ijazahAda))).map((b) => (b.id === "ijazah" ? "Ijazah/SKL" : b.label));
          let blobUrl = null;
          let giliran = 0;
          AdminUI.openInfo({
            title: "Berkas pendaftar",
            subtitle: `${row.namaLengkap || ""} · ${row.noPendaftaran || ""}`,
            lebar: true,
            html: `<div data-berkas-kotak>
              <div class="flex flex-wrap gap-2">${ada.map((b, i) => `<button type="button" data-berkas-pilih="${i}" class="rounded-full px-3.5 py-1.5 text-[14px] font-semibold"></button>`).join("")}</div>
              <div data-berkas-lihat class="mt-3 overflow-hidden rounded-md border border-hairline bg-sand"></div>
              <div class="mt-3 flex items-center gap-4 text-[14px] font-semibold">
                <a data-berkas-unduh href="#" download class="text-brand-700 underline">Unduh</a>
                <a data-berkas-tab href="#" target="_blank" rel="noopener" class="text-brand-700 underline">Buka di tab baru</a>
              </div>
              <p data-berkas-gagal class="mt-3 text-[13.5px] text-red-700"></p>
              ${kurang.length ? `<p class="mt-3 text-[13.5px] text-ink-500">Belum diunggah: ${esc(kurang.join(", "))}</p>` : ""}
            </div>`,
          });
          const ov = [...document.querySelectorAll("[data-admin-overlay]")].pop();
          const kotak = ov.querySelector("[data-berkas-kotak]");
          const pilih = async (i) => {
            const b = ada[i];
            const saya = ++giliran;
            kotak.querySelectorAll("[data-berkas-pilih]").forEach((t, k) => {
              t.textContent = ada[k].gabungan ? ada[k].label : jenisBerkas(ada[k]);
              t.className = "rounded-full px-3.5 py-1.5 text-[14px] font-semibold " + (k === i ? "bg-ink-900 text-white" : "shadow-[inset_0_0_0_1px_rgb(var(--garis-tombol))] hover:bg-sand");
            });
            const lihat = kotak.querySelector("[data-berkas-lihat]");
            if (b.gabungan) {
              lihat.innerHTML = `<p class="p-6 text-center text-[14.5px] text-ink-600">Menyiapkan satu file dari ${berkasAda.length} berkas…</p>`;
              try {
                if (!blobUrl) {
                  const { bytes, gagal } = await root.GabungBerkas.gabung(berkasAda.map((x) => ({ label: jenisBerkas(x), url: x.url })));
                  blobUrl = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
                  kotak.dataset.gagal = gagal.join(", ");
                }
                if (saya !== giliran) return;
                lihat.innerHTML = `<iframe src="${blobUrl}" title="Semua berkas" class="h-[65vh] w-full bg-white"></iframe>`;
                const unduh = kotak.querySelector("[data-berkas-unduh]");
                unduh.href = blobUrl;
                unduh.setAttribute("download", root.GabungBerkas.namaGabungan(row.noPendaftaran));
                kotak.querySelector("[data-berkas-tab]").href = blobUrl;
                const info = kotak.querySelector("[data-berkas-gagal]");
                info.textContent = kotak.dataset.gagal ? `Tidak ikut tergabung (gagal dibaca): ${kotak.dataset.gagal}` : "";
              } catch (e) {
                if (saya === giliran) lihat.innerHTML = `<p class="p-6 text-center text-[14.5px] text-red-700">${esc(e.message || "Gagal menggabungkan berkas.")}</p>`;
              }
              return;
            }
            kotak.querySelector("[data-berkas-gagal]").textContent = "";
            kotak.querySelector("[data-berkas-unduh]").setAttribute("download", "");
            const jenis = jenisFile(b.url);
            lihat.innerHTML =
              jenis === "gambar"
                ? `<img src="${esc(b.url)}" alt="${esc(jenisBerkas(b))}" class="mx-auto max-h-[65vh] w-auto max-w-full object-contain" />`
                : jenis === "pdf"
                  ? `<iframe src="${esc(b.url)}" title="${esc(jenisBerkas(b))}" class="h-[65vh] w-full bg-white"></iframe>`
                  : `<p class="p-6 text-center text-[14.5px] text-ink-600">Pratinjau tidak tersedia untuk jenis berkas ini. Gunakan Unduh atau Buka di tab baru.</p>`;
            kotak.querySelector("[data-berkas-unduh]").href = unduhUrl(b);
            kotak.querySelector("[data-berkas-tab]").href = b.url;
          };
          kotak.addEventListener("click", (e) => {
            const t = e.target.closest("[data-berkas-pilih]");
            if (t) pilih(Number(t.dataset.berkasPilih));
          });
          if (ada.length) pilih(Math.max(0, awalId ? ada.findIndex((b) => b.id === awalId) : 0));
          else kotak.querySelector("[data-berkas-lihat]").innerHTML = `<p class="p-6 text-center text-[14.5px] text-ink-600">Belum ada berkas.</p>`;
        };
        app.addEventListener("click", (e) => {
          const tombol = e.target.closest("[data-berkas-row]");
          const row = tombol && petaBerkas.get(tombol.dataset.berkasRow);
          if (row) bukaBerkas(row, tombol.dataset.berkasId);
        });
        const toWa = (n) => {
          const d = String(n || "").replace(/\D/g, "");
          return d.startsWith("0") ? "62" + d.slice(1) : d.startsWith("62") ? d : d ? "62" + d : "";
        };
        const today = () => new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-");

        const hitung = (rows, field, value, fallback) => rows.filter((r) => (r[field] && r[field] !== "-" ? r[field] : fallback) === value).length;
        AdminUI.modulePage({
          sheet: "Verifikasi_Berkas",
          lintas: lintasUntuk("verifikasi"),
          divisiLain: (r) => isiDivisiLain(r, "verifikasi"),
          stats: (rows) => [
            { label: "total", value: rows.length, filter: "" },
            { label: "pending", value: hitung(rows, "statusPendaftaran", "Pending", "Pending"), tone: "wait", filter: "Pending" },
            { label: "diverifikasi", value: hitung(rows, "statusPendaftaran", "Diverifikasi", "Pending"), tone: "info", filter: "Diverifikasi" },
            { label: "diterima", value: hitung(rows, "statusPendaftaran", "Diterima", "Pending"), tone: "ok", filter: "Diterima" },
            { label: "ditolak", value: hitung(rows, "statusPendaftaran", "Ditolak", "Pending"), tone: "bad", filter: "Ditolak" },
            { label: "mundur", value: hitung(rows, "statusPendaftaran", "Mengundurkan Diri", "Pending"), tone: "info", filter: "Mengundurkan Diri" },
          ],
          title: "Verifikasi Berkas",
          intro: "Periksa berkas, ubah status, dan hubungi orang tua bila ada yang kurang.",
          filter: { field: "statusPendaftaran", label: "Status pendaftaran", options: ["Pending", "Diverifikasi", "Diterima", "Ditolak", "Mengundurkan Diri"], labels: { "Mengundurkan Diri": "Mundur" } },
          saring: [
            saringLengkap("verifikasi"),
            { id: "berkas", label: "Status berkas", get: (r) => AdminUI.isi(r.statusBerkas, "Belum diisi"), options: ["Belum Unggah", "Sebagian Unggah", "Sudah Unggah", "Gagal Unggah", "Berkas Terverifikasi", "Berkas Ditolak"] },
            { id: "siswa", label: "Status siswa", get: (r) => AdminUI.isi(r._resmi, "Belum Terdaftar"), options: ["Belum Terdaftar", "Terdaftar"] },
            { id: "catatan", label: "Catatan", get: (r) => (AdminUI.isi(r.catatanAdmin, "") ? "Ada catatan" : "Tanpa catatan"), options: ["Ada catatan", "Tanpa catatan"] },
            { id: "wa", label: "Chat ortu", get: (r) => (AdminUI.isi(r.tglFollowUpWa, "") ? "Sudah dihubungi" : "Belum dihubungi"), options: ["Belum dihubungi", "Sudah dihubungi"] },
          ],
          columns: [
            { label: "Siswa", sortKey: "namaLengkap", render: (r) => `${titikKelengkapan(r, "verifikasi")}<b>${esc(r.namaLengkap || "-")}</b><br><span class="font-mono text-[12.5px] text-ink-500">${esc(r.noPendaftaran || "")}<br>NISN ${esc(AdminUI.nisnTampil(r))}</span>` },
            { label: "Jurusan", sortKey: "jurusan1", render: (r) => esc(r.jurusan1 || "-") + (r.jurusan2 && r.jurusan2 !== "-" ? `<br><span class="text-[13px] text-ink-500">Cadangan: ${esc(r.jurusan2)}</span>` : "") },
            { label: "Status berkas", sortKey: "statusBerkas", render: (r) => AdminUI.badge(r.statusBerkas) },
            { label: "Status pendaftaran", sortKey: "statusPendaftaran", render: (r) => AdminUI.badge(r.statusPendaftaran || "Pending") + (r.statusPendaftaran === "Diterima" ? `<span class="mt-0.5 block text-[12px] font-medium text-ink-500">Tahap akhir</span>` : "") },
            { label: "Status siswa", sortKey: "_resmi", render: (r) => AdminUI.badge(AdminUI.isi(r._resmi, "Belum Terdaftar")) },
            { label: "Berkas", render: links },
            {
              label: "Catatan",
              wrap: true,
              render: (r) => {
                const c = pisahCatatan(r.catatanAdmin);
                const wa = r.tglFollowUpWa && r.tglFollowUpWa !== "-" ? `<span class="block text-[13px] text-ink-500">WA ortu: ${esc(r.tglFollowUpWa)}</span>` : "";
                const m = c.mundur ? `<span class="block text-[13px] text-ink-500">Mundur ${esc(c.mundur)}</span>` : "";
                return (c.catatan ? `<span class="block">${esc(c.catatan)}</span>` : "") + m + wa || `<span class="text-ink-500">-</span>`;
              },
            },
          ],
          ekspor: [
            { label: "Jurusan cadangan", get: (r) => r.jurusan2 },
            { label: "Status berkas", get: (r) => r.statusBerkas },
            { label: "Status pendaftaran", get: (r) => AdminUI.isi(r.statusPendaftaran, "Pending") },
            { label: "Status siswa", get: (r) => AdminUI.isi(r._resmi, "Belum Terdaftar") },
            { label: "Catatan", get: (r) => r.catatanAdmin },
            { label: "Ortu dihubungi (WA)", get: (r) => r.tglFollowUpWa },
          ],
          editTitle: (r) => `Verifikasi: ${r.namaLengkap || r.noPendaftaran}`,
          fields: [
            { name: "statusBerkas", label: "Status berkas", type: "select", options: ["Belum Unggah", "Sebagian Unggah", "Sudah Unggah", "Gagal Unggah", "Berkas Terverifikasi", "Berkas Ditolak"] },
            { name: "statusPendaftaran", label: "Status pendaftaran", type: "select", options: ["Pending", "Diverifikasi", "Diterima", "Ditolak", "Mengundurkan Diri"], labels: { Diterima: "Diterima (tahap akhir)" }, peringatan: peringatanTahapAkhir, help: "Siswa melihat status ini di menu Cek Status. \"Mengundurkan Diri\" diisi otomatis saat siswa mundur sendiri; ubah kembali bila itu keliru." },
            { name: "status_siswa", sheet: "Data_Pendaftar", bawaan: "Belum Terdaftar", label: "Status siswa", type: "select", options: ["Belum Terdaftar", "Terdaftar"], peringatan: AdminUI.peringatanBelumLunas, help: "Pilih Terdaftar bila siswa sudah resmi menjadi siswa. Diisi bagian verifikasi/sekretaris sebagai tahap akhir. Siswa melihatnya di Cek Status dan akunnya (setelah pengumuman)." },
            { name: "catatanAdmin", label: "Catatan untuk siswa", type: "textarea", help: "Contoh: Foto KK buram, mohon unggah ulang." },
          ],
          massal: {
            aksi: [
              { label: "Kirim WhatsApp", jalankan: (rows, pg, catat) => dialogWaMassal(rows, pg, catat, { judul: "Kirim WhatsApp ke orang tua", templates: [{ kunci: "umum", label: "Pesan umum", isi: PESAN_VERIFIKASI, untuk: () => true }], sheet: "Verifikasi_Berkas", tandaiTanggal: true }) },
              { label: "Ubah status", jalankan: (rows, pg, catat) => dialogStatusMassal(rows, pg, catat) },
              {
                label: "Umumkan hasil (WA)",
                jalankan: async (rows, pg, catat) => {
                  const diumumkan = await cekHasilDiumumkan();
                  dialogWaMassal(rows, pg, catat, {
                    judul: "Umumkan hasil seleksi lewat WhatsApp",
                    templates: [
                      { kunci: "terima", label: "Diterima", isi: PESAN_DITERIMA, untuk: (r) => r.statusPendaftaran === "Diterima" },
                      { kunci: "tolak", label: "Ditolak", isi: PESAN_DITOLAK, untuk: (r) => r.statusPendaftaran === "Ditolak" },
                    ],
                    sheet: "Verifikasi_Berkas",
                    tandaiTanggal: true,
                    peringatan: diumumkan ? "" : "Hasil BELUM diumumkan di situs: siswa masih melihat \"Diverifikasi\". Nyalakan dulu di Superadmin → Pengaturan situs bila ingin keduanya serentak.",
                  });
                },
              },
              { label: "Cetak kartu peserta", jalankan: (rows, pg, catat) => cetakDokumen("kartu", rows, catat) },
              massalBukti("berkas", profile, "Verifikasi"),
            ],
          },
          actions: [
            aksiBukti("berkas", profile, "Verifikasi"),
            {
              label: "Ubah data",
              run: async (r, page) => {
                try {
                  const diri = DataDiri.cari(await Sheetson.getRows("Data_Pendaftar", { fresh: true }), r);
                  if (!diri) throw new Error("Data diri pendaftar ini tidak ditemukan di Data_Pendaftar.");
                  // NISN di sheet bisa kehilangan nol di depan
                  const lama = { ...diri, nisn: String(diri.nisn ?? "").padStart(10, "0") };
                  AdminUI.openDialog({
                    title: `Ubah data: ${r.namaLengkap || r.noPendaftaran}`,
                    subtitle: r.noPendaftaran,
                    fields: DataDiri.KOLOM.map((f) => (f.name === "nisn" ? { ...f, help: "Mengganti NISN juga mengganti login siswa. Password tetap." } : f)),
                    values: lama,
                    onSave: async (after) => {
                      const ubah = DataDiri.perubahan(lama, after);
                      if (!Object.keys(ubah).length) return;
                      await DataDiri.simpan(diri, ubah, async (a, b) => {
                        const { error } = await AdminAuth.getClient().rpc("ganti_nisn", { p_lama: a, p_baru: b });
                        if (error) throw new Error(error.code === "PGRST202" ? "Jalankan dulu supabase/10-ganti-nisn.sql di Supabase." : error.message);
                      });
                      for (const k of ["namaLengkap", "nisn", "waOrtu"]) if (ubah[k]) r[k] = ubah[k];
                      AdminAuth.catat({ aksi: "Ubah data pendaftar", modul: "Verifikasi", sasaran: `${r.namaLengkap || ""} · ${r.noPendaftaran || ""}`, detail: { perubahan: AdminUI.ringkasPerubahan(lama, ubah, Object.fromEntries(DataDiri.KOLOM.map((f) => [f.name, f.label]))) } });
                      page.rerender();
                      AdminUI.toast("Data tersimpan.");
                    },
                  });
                } catch (e) {
                  AdminUI.toast(e.message || "Gagal membuka data.", "error");
                }
              },
            },
            {
              label: "Unggah berkas",
              run: async (r, page) => {
                AdminUI.openInfo({
                  title: "Unggah berkas",
                  subtitle: `${r.namaLengkap || ""} · ${r.noPendaftaran || ""}`,
                  html: `<p class="text-[14px] text-ink-600">PDF, JPG, atau PNG, maks. 5 MB. Berkas langsung terunggah setelah dipilih dan menggantikan yang lama.</p>
                    <ul class="mt-3 divide-y divide-hairline border-t border-hairline">${Sheetson.JENIS_BERKAS.map((j) => `<li class="py-3"><label class="block text-[14.5px] font-medium">${esc(j.label)}<span data-ada="${j.id}" class="ml-2 text-[13px] font-normal text-ink-500">${Sheetson.daftarBerkas(r).some((b) => b.id === j.id && b.url) ? "Sudah ada" : "Belum ada"}</span><input type="file" data-jenis="${j.id}" accept=".pdf,.jpg,.jpeg,.png" class="mt-1.5 block w-full text-[13.5px] font-normal" /></label></li>`).join("")}</ul>
                    <p data-info role="status" class="mt-3 text-[14px] font-medium"></p>`,
                });
                const ov = [...document.querySelectorAll("[data-admin-overlay]")].pop();
                const info = ov.querySelector("[data-info]");
                const pilihan = ov.querySelectorAll("[data-jenis]");
                pilihan.forEach((input) =>
                  input.addEventListener("change", async () => {
                    const file = input.files[0];
                    if (!file) return;
                    const jenis = Sheetson.JENIS_BERKAS.find((j) => j.id === input.dataset.jenis);
                    // satu per satu, agar status berkas tidak saling menimpa
                    pilihan.forEach((p) => (p.disabled = true));
                    info.className = "mt-3 text-[14px] font-medium text-ink-600";
                    info.textContent = `Mengunggah ${jenis.label}…`;
                    try {
                      const klien = AdminAuth.getClient();
                      const ubah = await DataDiri.unggahBerkas({ storage: klien.storage.from(APP_CONFIG.supabase.bucketName), petugasId: profile.id, rowIndex: r.rowIndex, jenis, file });
                      Object.assign(r, ubah);
                      AdminAuth.catat({ aksi: "Unggah berkas pendaftar", modul: "Verifikasi", sasaran: `${r.namaLengkap || ""} · ${r.noPendaftaran || ""}`, detail: { keterangan: jenis.label } });
                      page.rerender();
                      ov.querySelector(`[data-ada="${jenis.id}"]`).textContent = "Sudah ada";
                      info.className = "mt-3 text-[14px] font-medium text-ok-700";
                      info.textContent = `${jenis.label} berhasil diunggah.`;
                    } catch (e) {
                      info.className = "mt-3 text-[14px] font-medium text-red-700";
                      info.textContent = e.message || "Gagal mengunggah. Coba lagi.";
                    }
                    input.value = "";
                    pilihan.forEach((p) => (p.disabled = false));
                  })
                );
              },
            },
            {
              label: "Chat ortu",
              show: (r) => !!toWa(r.waOrtu) && r.statusPendaftaran !== "Mengundurkan Diri",
              run: async (r, page) => {
                const pesan =
                  `Assalamualaikum / Selamat siang Bapak/Ibu orang tua dari *${r.namaLengkap}*.\n\n` +
                  `Kami dari Panitia SPMB SMK Tamansiswa Jetis terkait pendaftaran nomor *${r.noPendaftaran}*.\n` +
                  (pisahCatatan(r.catatanAdmin).catatan ? `Catatan: ${pisahCatatan(r.catatanAdmin).catatan}\n` : "") +
                  `\nTerima kasih.`;
                window.open(`https://wa.me/${toWa(r.waOrtu)}?text=${encodeURIComponent(pesan)}`, "_blank", "noopener");
                try {
                  const tgl = today();
                  await Sheetson.patchRow("Verifikasi_Berkas", r.rowIndex, { tglFollowUpWa: tgl });
                  r.tglFollowUpWa = tgl;
                  page.rerender();
                } catch (e) {
                  AdminUI.toast("WhatsApp dibuka, tapi tanggal follow-up gagal disimpan.", "error");
                }
              },
            },
          ],
        });

      },
    },
    "keuangan": {
      title: 'Keuangan & Voucher',
      roles: ["keuangan"],
      async mount(app, profile) {

        const esc = Sheetson.escapeHtml;
        const rupiah = (v) => {
          const n = AdminUI.nilaiRupiah(v);
          return n ? "Rp " + n.toLocaleString("id-ID") : "-";
        };

        const hitung = (rows, field, value, fallback) => rows.filter((r) => (r[field] && r[field] !== "-" ? r[field] : fallback) === value).length;
        let daftarVoucher = []; // sheet Kode_Voucher
        let pembawa = []; // sheet Siswa (siswa lama), sebagai "Nama · Kelas · NIS"
        const jenis = (r) => AdminUI.isi(r.jenisPotongan, Potongan.seri(r.kodeVoucher) ? "Voucher" : "Tidak ada");
        const asal = (r) => (jenis(r) === "Voucher" ? `Voucher ${Potongan.seri(r.kodeVoucher) || "-"}` : jenis(r) === "Kartu bonus" ? AdminUI.isi(r.dibawaOleh, "-") : "");
        const waktuIni = () => new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) + " WIB";
        const sBukti = (r) => Pembayaran.statusBukti(r);
        const nadaBukti = { "Belum ada": "", "Menunggu verifikasi": "bg-warn-50 text-warn-700 ring-1 ring-warn-700/30", Terverifikasi: "bg-ok-50 text-ok-700", Ditolak: "bg-red-50 text-red-700" };
        // Periksa keaslian bukti transfer: lihat buktinya, cocokkan dengan mutasi rekening, lalu putuskan
        function periksaBukti(row, page) {
          const url = row.buktiTransfer;
          const gambar = !/\.pdf(\?|$)/i.test(url);
          const st = sBukti(row);
          AdminUI.openInfo({
            title: "Periksa bukti transfer",
            subtitle: `${row.namaLengkap || "-"} · ${row.noPendaftaran || ""}`,
            lebar: true,
            html: `<div class="grid gap-4 md:grid-cols-[1.2fr_1fr]">
              <div>${gambar ? `<img src="${esc(url)}" alt="Bukti transfer" class="max-h-[60vh] w-full rounded border border-hairline object-contain bg-sand" />` : `<iframe src="${esc(url)}" title="Bukti transfer" class="h-[60vh] w-full rounded border border-hairline"></iframe>`}
                <a href="${esc(url)}" target="_blank" rel="noopener" class="mt-2 inline-block text-[13.5px] underline">Buka ukuran penuh ↗</a></div>
              <div class="space-y-3 text-[14.5px]">
                <p><span class="text-ink-500">Diunggah</span><br><b>${esc(row.tglBukti && row.tglBukti !== "-" ? row.tglBukti : "-")}</b></p>
                <p><span class="text-ink-500">Status</span><br><span class="inline-block rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${nadaBukti[st]}">${esc(st)}</span></p>
                <div class="rounded-md bg-sand p-3 text-[13.5px] text-ink-600"><b class="text-ink-900">Cek keasliannya:</b><ul class="mt-1 list-disc pl-4"><li>Nama pengirim dan nominal cocok dengan mutasi rekening sekolah.</li><li>Tanggal transfer wajar dan belum dipakai siswa lain.</li><li>Bukan hasil suntingan (huruf/angka tidak janggal).</li></ul></div>
                <label class="block"><span class="text-[13.5px] font-medium">Alasan bila ditolak</span><textarea data-alasan rows="2" class="mt-1 w-full rounded-md border border-hairline p-2 text-[14.5px]" placeholder="Contoh: nominal tidak sesuai / bukti buram"></textarea></label>
                <p data-pesan class="hidden rounded-md bg-red-50 p-2 text-[13.5px] font-medium text-red-700" role="alert"></p>
                <div class="flex gap-2"><button type="button" data-putus="Terverifikasi" class="flex-1 rounded-full bg-ok-700 px-4 py-2.5 text-[14.5px] font-semibold text-white">Asli, verifikasi</button><button type="button" data-putus="Ditolak" class="flex-1 rounded-full px-4 py-2.5 text-[14.5px] font-semibold text-red-700 shadow-[inset_0_0_0_1px_currentColor]">Tolak</button></div>
                <p class="text-[12.5px] text-ink-500">Verifikasi tidak otomatis melunasi. Setelah uang pasti masuk, ubah Status pembayaran menjadi Lunas lewat tombol Ubah.</p>
              </div></div>`,
          });
          const ov = [...document.querySelectorAll("[data-admin-overlay]")].pop();
          ov.querySelectorAll("[data-putus]").forEach((b) =>
            b.addEventListener("click", async () => {
              const pesan = ov.querySelector("[data-pesan]");
              try {
                const ubah = Pembayaran.perubahanVerifikasi(b.dataset.putus, ov.querySelector("[data-alasan]").value, waktuIni());
                ov.querySelectorAll("[data-putus]").forEach((x) => (x.disabled = true));
                await Sheetson.patchRow("Keuangan_Voucher", row.rowIndex, ubah);
                Object.assign(row, ubah);
                AdminAuth.catat({ aksi: b.dataset.putus === "Terverifikasi" ? "Verifikasi bukti transfer" : "Tolak bukti transfer", modul: "Keuangan", sasaran: `${row.namaLengkap || row.noPendaftaran}`, detail: { keterangan: ubah.catatanBukti !== "-" ? ubah.catatanBukti : "Bukti dinyatakan asli" } });
                ov.querySelector("[data-tutup]").click();
                page.rerender();
                AdminUI.toast(b.dataset.putus === "Terverifikasi" ? "Bukti transfer diverifikasi." : "Bukti transfer ditolak; siswa diminta unggah ulang.");
              } catch (e) {
                pesan.textContent = e.message;
                pesan.classList.remove("hidden");
                ov.querySelectorAll("[data-putus]").forEach((x) => (x.disabled = false));
              }
            }),
          );
        }
        const page = AdminUI.modulePage({
          sheet: "Keuangan_Voucher",
          warnaBaris: (r) => (Pembayaran.perluDicek(r) && !Pembayaran.lunas(r) ? "bg-warn-50 hover:bg-warn-50 shadow-[inset_4px_0_0_rgb(var(--gold-500,242_181_58))]" : ""),
          lintas: lintasUntuk("keuangan"),
          divisiLain: (r) => isiDivisiLain(r, "keuangan"),
          stats: (rows) => [
            { label: "uang masuk", value: "Rp " + rows.reduce((n, r) => n + AdminUI.nilaiRupiah(r.nominalBayar), 0).toLocaleString("id-ID"), tone: "ok" },
            { label: "total", value: rows.length, filter: "" },
            { label: "lunas", value: hitung(rows, "statusBiayaDaftar", "Lunas", "Belum Bayar"), tone: "ok", filter: "Lunas" },
            { label: "dicicil", value: hitung(rows, "statusBiayaDaftar", "Dicicil", "Belum Bayar"), tone: "info", filter: "Dicicil" },
            { label: "belum bayar", value: hitung(rows, "statusBiayaDaftar", "Belum Bayar", "Belum Bayar"), tone: "wait", filter: "Belum Bayar" },
            { label: "voucher terpakai", value: daftarVoucher.length ? `${Potongan.jumlahTerpakai(daftarVoucher, rows)} / ${daftarVoucher.length}` : "-", tone: "info" },
          ],
          title: "Keuangan & Voucher",
          intro: "Catat pembayaran dan potongan dari voucher atau kartu bonus.",
          filter: { field: "statusBiayaDaftar", label: "Status bayar", options: ["Belum Bayar", "Dicicil", "Lunas"] },
          saring: [
            saringLengkap("keuangan"),
            { id: "siap", label: "Kesiapan (dari divisi lain)", get: kesiapan, options: ["Sudah siap diproses", "Menunggu berkas", "Menunggu tes fisik", "Tidak lulus tes", "Ditolak / mundur"] },
            { id: "potongan", label: "Jenis potongan", get: jenis, options: Potongan.JENIS },
            { id: "metode", label: "Metode", get: (r) => AdminUI.isi(r.metodePembayaran, "Belum diisi"), options: ["Belum diisi", "Tunai", "Transfer"] },
            { id: "bukti", label: "Bukti transfer", get: sBukti, options: ["Menunggu verifikasi", "Terverifikasi", "Ditolak", "Belum ada"] },
          ],
          columns: [
            { label: "Siswa", sortKey: "namaLengkap", render: (r) => `${titikKelengkapan(r, "keuangan")}<b>${esc(r.namaLengkap || "-")}</b><br><span class="font-mono text-[12.5px] text-ink-500">${esc(r.noPendaftaran || "")}<br>NISN ${esc(AdminUI.nisnTampil(r))}</span>` },
            { label: "Potongan dari", wrap: true, render: (r) => (asal(r) ? `<b>${esc(asal(r))}</b>${jenis(r) === "Kartu bonus" ? `<span class="block text-[13px] text-ink-500">Kartu bonus · ${esc(AdminUI.isi(r.jenisPembawa, "Siswa"))}</span>` : ""}` : `<span class="text-ink-500">-</span>`) },
            { label: "Potongan", sortKey: "potonganBiaya", render: (r) => esc(rupiah(r.potonganBiaya)) },
            { label: "Status bayar", sortKey: "statusBiayaDaftar", render: (r) => AdminUI.badge(r.statusBiayaDaftar || "Belum Bayar") },
            { label: "Dibayar", sortKey: "nominalBayar", render: (r) => esc(rupiah(r.nominalBayar)) },
            { label: "Metode", render: (r) => esc(r.metodePembayaran || "-") },
            { label: "Bukti transfer", render: (r) => {
                const st = sBukti(r);
                if (st === "Belum ada") return `<span class="text-ink-500">${/^Transfer$/i.test(r.metodePembayaran || "") ? "Belum diunggah" : "-"}</span>`;
                return `<span class="inline-block rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${nadaBukti[st]}">${esc(st)}</span><button type="button" data-action="0" data-row="${esc(r.rowIndex)}" class="mt-1 block rounded-full px-3 py-1 text-[13px] font-semibold shadow-[inset_0_0_0_1px_rgb(var(--garis-tombol))] hover:bg-white">${st === "Menunggu verifikasi" ? "Periksa" : "Lihat"} bukti</button>`;
              } },
            { label: "Catatan", wrap: true, render: (r) => esc(r.catatanBendahara && r.catatanBendahara !== "-" ? r.catatanBendahara : "") },
          ],
          ekspor: [
            { label: "Status bayar", get: (r) => AdminUI.isi(r.statusBiayaDaftar, "Belum Bayar") },
            { label: "Nominal dibayar (Rp)", get: (r) => AdminUI.nilaiRupiah(r.nominalBayar), angka: true },
            { label: "Tanggal bayar", get: (r) => r.tglBayar },
            { label: "Metode", get: (r) => r.metodePembayaran },
            { label: "Status bukti transfer", get: sBukti },
            { label: "Jenis potongan", get: jenis },
            { label: "Nomor voucher", get: (r) => Potongan.seri(r.kodeVoucher) },
            { label: "Jenis pembawa", get: (r) => (jenis(r) === "Kartu bonus" ? AdminUI.isi(r.jenisPembawa, "Siswa") : "") },
            { label: "Dibawa oleh", get: (r) => r.dibawaOleh },
            { label: "Potongan (Rp)", get: (r) => r.potonganBiaya, angka: true },
            { label: "Catatan", get: (r) => r.catatanBendahara },
          ],
          editTitle: (r) => `Keuangan: ${r.namaLengkap || r.noPendaftaran}`,
          fields: [
            { name: "statusBiayaDaftar", label: "Status pembayaran", type: "select", options: ["Belum Bayar", "Dicicil", "Lunas"], help: "Terisi otomatis dari Nominal dibayar. Mencicil atau lunas membuat siswa berstatus Diterima.", peringatan: (v, baris, kini) => Pembayaran.peringatanLunas(v, { ...baris, ...kini }) },
            { name: "nominalBayar", label: "Nominal dibayar", type: "rupiah", pastikan: true, help: `Total yang sudah dibayar sejauh ini, termasuk angsuran. Lunas mulai Rp ${Pembayaran.BIAYA.toLocaleString("id-ID")} dikurangi potongan.` },
            { name: "metodePembayaran", label: "Metode pembayaran", type: "select", options: ["-", "Tunai", "Transfer"] },
            { name: "jenisPotongan", label: "Jenis potongan", type: "select", bawaan: "Tidak ada", options: Potongan.JENIS, pastikan: true,
              saatGanti: (v) => ({ potonganBiaya: AdminUI.ketikRupiah(v === "Tidak ada" ? 0 : Potongan.NILAI) }) },
            { name: "kodeVoucher", label: "Nomor seri voucher", type: "text", baca: (v) => Potongan.seri(v) || v, rapikan: (v) => Potongan.seri(v) || v.trim(), pastikan: true,
              tampil: (kini) => kini.jenisPotongan === "Voucher",
              peringatan: (v, baris, kini) => {
                if (kini.jenisPotongan !== "Voucher" || !v.trim() || v === "-") return null;
                const c = Potongan.cekVoucher(v, daftarVoucher, page.rows, baris.rowIndex);
                return { teks: c.teks, nada: c.ok ? "siap" : "salah" };
              } },
            { name: "jenisPembawa", label: "Kartu bonus dibawa oleh", type: "select", bawaan: "Siswa", options: Potongan.JENIS_PEMBAWA, labels: { Siswa: "Siswa (cari dari daftar siswa)", Alumni: "Alumni", "Orang luar": "Orang luar (bukan siswa/alumni)" }, pastikan: true,
              tampil: (kini) => kini.jenisPotongan === "Kartu bonus" },
            { name: "dibawaOleh", label: "Nama pembawa", type: "text", saran: () => pembawa, pastikan: true, help: "Siswa: ketik nama atau NIS lalu pilih dari saran. Alumni / orang luar: tulis nama lengkapnya (nomor HP boleh ditulis di Catatan).",
              tampil: (kini) => kini.jenisPotongan === "Kartu bonus" },
            { name: "potonganBiaya", label: "Potongan biaya (Rp)", type: "rupiah", help: "Cukup ketik angkanya, contoh 250000." },
            { name: "catatanBendahara", label: "Catatan bendahara", type: "textarea" },
          ],
          massal: {
            aksi: [
              {
                label: "Ingatkan bayar (WA)",
                jalankan: (rows, pg, catat) => {
                  const belum = rows.filter((r) => Pembayaran.sisa(r) > 0);
                  if (!belum.length) return AdminUI.toast("Semua yang dipilih sudah lunas.", "error");
                  return dialogWaMassal(belum, pg, catat, { judul: "Ingatkan pembayaran", templates: [{ kunci: "bayar", label: "Pengingat bayar", isi: PESAN_BAYAR, untuk: () => true }], sheet: "Keuangan_Voucher", tandaiTanggal: false });
                },
              },
              { label: "Cetak rekap kas", jalankan: (rows, pg, catat) => dialogRekapKas(rows, catat) },
              massalBukti("bayar", profile, "Keuangan"),
            ],
          },
          // Sudah mencicil atau lunas = Diterima (kecuali yang ditolak / mengundurkan diri)
          afterSave: async (changes, row) => {
            if (!("nominalBayar" in changes || "statusBiayaDaftar" in changes) || !(Pembayaran.lunas(row) || Pembayaran.dicicil(row))) return;
            const verif = await Sheetson.getRows("Verifikasi_Berkas", { fresh: true });
            const v = DataDiri.cari(verif, row);
            if (!v) throw new Error("Pembayaran tersimpan, tetapi baris verifikasi siswa tidak ditemukan. Tetapkan Diterima lewat Verifikasi Berkas.");
            if (/^(Diterima|Ditolak|Mengundurkan Diri)$/i.test(String(v.statusPendaftaran || "").trim())) return;
            await Sheetson.patchRow("Verifikasi_Berkas", v.rowIndex, { statusPendaftaran: "Diterima" });
            AdminAuth.catat({ aksi: "Diterima otomatis (pembayaran)", modul: "Keuangan", sasaran: `${row.namaLengkap || ""} · ${row.noPendaftaran || ""}`, detail: { keterangan: row.statusBiayaDaftar } });
            // Uang sudah masuk, jadi tetap Diterima; bendahara hanya diberi tahu bila kursi jurusannya habis
            try {
              v.statusPendaftaran = "Diterima";
              const daftar = await Sheetson.getRows("Data_Pendaftar", { fresh: true });
              const jurusan = String((DataDiri.cari(daftar, row) || {}).jurusan1 || "").trim().toUpperCase();
              if (!jurusan) throw new Error("jurusan tidak ditemukan");
              const { data, error } = await AdminAuth.getClient().from("pengaturan").select("angka").eq("kunci", `kuota_${jurusan.toLowerCase()}`).maybeSingle();
              if (error) throw error;
              const teks = AdminUI.peringatanKuota(jurusan, data && data.angka, verif, daftar);
              if (teks) Dialog.alert(teks, { judul: "Peringatan kuota", ket: `${row.namaLengkap || ""} · ${row.noPendaftaran || ""}` });
            } catch (_) {
              Dialog.alert("Pembayaran dan status Diterima tersimpan, tetapi kuota jurusan gagal diperiksa.", { judul: "Kuota belum diperiksa" });
            }
          },
          actions: [{ label: "Periksa bukti transfer", show: (r) => Pembayaran.adaUrl(r.buktiTransfer), run: (r, pg) => periksaBukti(r, pg) }, aksiBukti("bayar", profile, "Keuangan")],
          // Nomor voucher diperiksa ulang dari data terbaru: petugas lain mungkin baru memakainya
          beforeSave: async (changes, row, after) => {
            const perluCek = after.jenisPotongan === "Voucher" && ("jenisPotongan" in changes || "kodeVoucher" in changes);
            const rows = perluCek ? await Sheetson.getRows("Keuangan_Voucher", { fresh: true }) : page.rows;
            const hasil = Potongan.susunPerubahan(changes, after, { daftar: daftarVoucher, rows, pembawa, rowIndex: row.rowIndex });
            // Status mengikuti nominal bila nominal/potongan diubah; tanpa itu pilihan bendahara dipakai (keringanan)
            const nominalKini = AdminUI.nilaiRupiah(after.nominalBayar);
            if ("nominalBayar" in hasil || ("potonganBiaya" in hasil && nominalKini > 0)) {
              const status = Pembayaran.statusDariNominal(nominalKini, AdminUI.nilaiRupiah(after.potonganBiaya));
              if (status !== (row.statusBiayaDaftar || "Belum Bayar")) hasil.statusBiayaDaftar = status;
              else delete hasil.statusBiayaDaftar;
            }
            // Tanggal bayar = pembayaran terakhir (kolom "tglBayar" harus ada di sheet Keuangan_Voucher)
            // shortcut: satu tanggal per siswa; rekap per tanggal menghitung total cicilannya, buat sheet riwayat bila perlu per angsuran
            const statusBaru = hasil.statusBiayaDaftar || row.statusBiayaDaftar;
            if (statusBaru === "Belum Bayar") hasil.statusBiayaDaftar && (hasil.tglBayar = "-");
            else if (/^(Dicicil|Lunas)$/.test(statusBaru) && ("nominalBayar" in hasil || ("statusBiayaDaftar" in hasil && !(row.tglBayar && row.tglBayar !== "-"))))
              hasil.tglBayar = new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-");
            return hasil;
          },
        });

        // Pemberitahuan bukti transfer baru: tiap 45 detik (tab terlihat) bandingkan bukti yang menunggu verifikasi
        let dikenal = null; // diisi dari tabel yang sudah tampil pada pemeriksaan pertama
        let sibuk = false;
        async function cekBukti() {
          if (sibuk || document.visibilityState !== "visible") return;
          sibuk = true;
          try {
            const rows = await Sheetson.getRows("Keuangan_Voucher", { fresh: true });
            if (!dikenal) dikenal = new Set(page.rows.filter(Pembayaran.perluDicek).map((r) => String(r.rowIndex)));
            const baru = rows.filter((r) => Pembayaran.perluDicek(r) && !dikenal.has(String(r.rowIndex)));
            if (baru.length) {
              baru.forEach((r) => dikenal.add(String(r.rowIndex)));
              AdminUI.bunyiNotif();
              AdminUI.toast(`${baru.length} bukti transfer baru menunggu verifikasi.`);
              page.reload();
            }
          } catch (_) {
          } finally {
            sibuk = false;
          }
        }
        const timerBukti = setInterval(cekBukti, 45000);
        AdminUI.daftarPengamat({ stop: () => clearInterval(timerBukti) });
        app.insertAdjacentHTML("afterbegin", '<div class="mb-4 flex justify-end"><button type="button" data-daftar-voucher class="rounded-full px-4 py-2 text-[14.5px] font-medium shadow-[inset_0_0_0_1px_rgb(var(--garis-tombol))] hover:bg-sand">Daftar voucher</button></div>');
        app.querySelector("[data-daftar-voucher]").addEventListener("click", () => {
          const pakai = new Map(page.rows.filter((r) => Potongan.seri(r.kodeVoucher)).map((r) => [Potongan.seri(r.kodeVoucher), r]));
          const baris = daftarVoucher.map((d) => Potongan.seri(d.nomor)).filter(Boolean).map((n) => {
            const r = pakai.get(n);
            return `<li class="flex items-center justify-between gap-3 py-2"><span class="font-mono">${n}</span><span class="text-right">${r ? `${AdminUI.badge("Sudah dipakai")}<span class="block text-[13px] text-ink-500">${esc(r.namaLengkap || "-")} · ${esc(r.noPendaftaran || "")}</span>` : `<span class="text-[14px] text-ink-500">Tersedia</span>`}</span></li>`;
          });
          AdminUI.openInfo({
            title: "Daftar voucher",
            subtitle: daftarVoucher.length ? `${Potongan.jumlahTerpakai(daftarVoucher, page.rows)} dipakai dari ${daftarVoucher.length}` : "Sheet Kode_Voucher belum terbaca",
            html: `<ul class="max-h-[60vh] divide-y divide-hairline overflow-y-auto">${baris.join("")}</ul>`,
          });
        });

        const muat = (sheet) => Sheetson.getRows(sheet, { fresh: true }).catch(() => (AdminUI.toast(`Sheet ${sheet} belum bisa dibaca.`, "error"), []));
        Promise.all([muat("Kode_Voucher"), muat("Siswa")]).then(([v, s]) => {
          daftarVoucher = v;
          pembawa = s.map(Potongan.labelSiswa).filter(Boolean);
          page.segarkanAngka();
        });

      },
    },
    "loket": {
      title: "Loket Pendaftaran",
      roles: ["jaga_loket"],
      async mount(app, profile) {
        const esc = Sheetson.escapeHtml;
        const hitung = (rows, field, value, fallback) => rows.filter((r) => (r[field] && r[field] !== "-" ? r[field] : fallback) === value).length;
        // Data yang tampil sengaja terbatas (tanpa alamat, nomor HP, catatan); NISN tampil agar tidak tertukar antarsiswa.
        AdminUI.modulePage({
          sheet: "Verifikasi_Berkas",
          bacaSaja: true,
          title: "Loket Pendaftaran",
          intro: "Pantau pendaftar yang masuk secara langsung dan bantu mencetak bukti pendaftaran bila ada kendala.",
          stats: (rows) => [
            { label: "total pendaftar", value: rows.length, filter: "" },
            { label: "pending", value: hitung(rows, "statusPendaftaran", "Pending", "Pending"), tone: "wait", filter: "Pending" },
            { label: "diterima", value: hitung(rows, "statusPendaftaran", "Diterima", "Pending"), tone: "ok", filter: "Diterima" },
            { label: "berkas belum unggah", value: rows.filter((r) => !r.statusBerkas || /^(belum|-)/i.test(r.statusBerkas)).length, tone: "info" },
          ],
          filter: { field: "statusPendaftaran", label: "Status pendaftaran", options: ["Pending", "Diverifikasi", "Diterima", "Ditolak", "Mengundurkan Diri"], labels: { "Mengundurkan Diri": "Mundur" } },
          saring: [],
          columns: [
            { label: "Siswa", sortKey: "namaLengkap", render: (r) => `<b>${esc(r.namaLengkap || "-")}</b><br><span class="font-mono text-[12.5px] text-ink-500">${esc(r.noPendaftaran || "")}<br>NISN ${esc(AdminUI.nisnTampil(r))}</span>` },
            { label: "Jurusan", sortKey: "jurusan1", render: (r) => esc(r.jurusan1 || "-") },
            { label: "Status", sortKey: "statusPendaftaran", render: (r) => AdminUI.badge(r.statusPendaftaran || "Pending") },
            { label: "Berkas", sortKey: "statusBerkas", render: (r) => AdminUI.badge(r.statusBerkas) },
          ],
          ekspor: [],
          editTitle: (r) => r.namaLengkap || r.noPendaftaran,
          fields: [],
        });

        // Mode Teras hanya dinyalakan dari sini (perlu login petugas loket); pilihannya diingat di komputer ini
        const KUNCI = "spmb-kiosk";
        // Hanya Petugas Loket yang boleh menyalakan/mematikan; login lain (mis. superadmin) hanya melihat status
        const bolehAtur = profile.role === "jaga_loket";
        const aktif = () => { try { return root.localStorage.getItem(KUNCI) === "1"; } catch (_) { return false; } };
        // Nama petugas ikut disimpan: tercetak di kolom "Pengawas Loket" pada bukti pendaftaran
        const simpan = (nyala) => {
          try {
            if (nyala) {
              root.localStorage.setItem(KUNCI, "1");
              root.localStorage.setItem("spmb-kiosk-petugas", profile.nama_lengkap || "");
            } else {
              root.localStorage.removeItem(KUNCI);
              root.localStorage.removeItem("spmb-kiosk-petugas");
            }
          } catch (_) {}
        };
        app.insertAdjacentHTML("afterbegin", '<div id="loketMode" class="mb-6"></div>');
        const gambar = () => {
          const on = aktif();
          document.getElementById("loketMode").innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-hairline bg-white px-4 py-3">
              <div>
                <p class="text-[13px] text-ink-500">Mode Teras di komputer ini</p>
                <p class="text-[16px] font-semibold">${on ? "Menyala" : "Mati"}</p>
                ${on ? `<p class="text-[13px] text-ink-500">Pengawas di bukti: ${esc((() => { try { return root.localStorage.getItem("spmb-kiosk-petugas") || "(nama belum diisi)"; } catch (_) { return "-"; } })())}</p>` : ""}
              </div>
              <div class="flex flex-wrap gap-2">
                ${!bolehAtur
                  ? `<p class="text-[13px] text-ink-500">Hanya Petugas Loket yang dapat menyalakan atau mematikan.</p>`
                  : on
                  ? `<a href="../daftar/" class="rounded-full bg-brand-600 px-4 py-2 text-[14.5px] font-bold text-white hover:bg-brand-700">Ke layar pendaftaran</a>
                     <button type="button" data-loket="mati" class="rounded-full px-4 py-2 text-[14.5px] font-medium shadow-[inset_0_0_0_1px_rgb(var(--garis-tombol))] hover:bg-sand">Matikan</button>`
                  : `<button type="button" data-loket="nyala" class="rounded-full bg-brand-600 px-4 py-2 text-[14.5px] font-bold text-white hover:bg-brand-700">Buka Mode Teras</button>`}
              </div>
            </div>`;
        };
        document.getElementById("loketMode").addEventListener("click", (e) => {
          const b = e.target.closest("[data-loket]");
          if (!b || !bolehAtur) return;
          const nyala = b.dataset.loket === "nyala";
          simpan(nyala);
          if (nyala) root.location.href = "../daftar/";
          else gambar();
        });
        gambar();
      },
    },
    "tes-fisik": {
      title: 'Tes Fisik & Seragam',
      roles: ["tes_fisik"],
      async mount(app, profile) {

        const esc = Sheetson.escapeHtml;
        const num = (v, unit) => (Number(v) > 0 ? `${esc(v)} ${unit}` : "-");
        // Pilihan kesehatan: nilai singkat disimpan di sheet, keterangan lengkap tampil di formulir
        const BUTA_WARNA = ["-", "Normal", "Parsial", "Total"];
        const BUTA_WARNA_LABEL = { "-": "Belum diperiksa", Normal: "Normal: tidak buta warna", Parsial: "Buta warna parsial: sulit membedakan sebagian warna (mis. merah-hijau)", Total: "Buta warna total: tidak dapat membedakan warna" };
        const TULANG = ["-", "Tidak ada", "Skoliosis", "Kaki O/X", "Pernah patah tulang", "Lainnya"];
        const TULANG_LABEL = { "-": "Belum diperiksa", "Tidak ada": "Tidak ada masalah tulang", Skoliosis: "Skoliosis: tulang belakang bengkok", "Kaki O/X": "Kaki O atau X", "Pernah patah tulang": "Pernah patah tulang / cedera berat", Lainnya: "Lainnya (jelaskan di kolom Catatan)" };
        const ada = (v) => v && v !== "-";
        const peringatanButaWarna = (nilai) =>
          nilai === "Parsial" || nilai === "Total"
            ? { nada: "akhir", teks: "Perhatikan jurusan pilihan siswa: TITL perlu membedakan warna kabel, DKV memadukan warna. Tulis pertimbangannya di Catatan." }
            : null;
        const today = () => new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-");

        const hitung = (rows, field, value, fallback) => rows.filter((r) => (r[field] && r[field] !== "-" ? r[field] : fallback) === value).length;
        AdminUI.modulePage({
          sheet: "Tes_Fisik_Seragam",
          lintas: lintasUntuk("fisik"),
          divisiLain: (r) => isiDivisiLain(r, "fisik"),
          stats: (rows) => [
            { label: "total", value: rows.length, filter: "" },
            { label: "belum tes", value: hitung(rows, "statusTesFisik", "Belum Tes", "Belum Tes"), tone: "wait", filter: "Belum Tes" },
            { label: "lulus tes", value: hitung(rows, "statusTesFisik", "Lulus Tes", "Belum Tes"), tone: "ok", filter: "Lulus Tes" },
            { label: "tidak lulus", value: hitung(rows, "statusTesFisik", "Tidak Lulus", "Belum Tes"), tone: "bad", filter: "Tidak Lulus" },
            { label: "sudah ukur seragam", value: rows.filter((r) => r.ukuranSeragam && r.ukuranSeragam !== "-").length, tone: "info" },
          ],
          title: "Tes Fisik & Seragam",
          intro: "Isi hasil pengukuran, tes fisik, dan ukuran seragam.",
          filter: { field: "statusTesFisik", label: "Status tes", options: ["Belum Tes", "Lulus Tes", "Tidak Lulus"] },
          saring: [
            saringLengkap("fisik"),
            { id: "seragam", label: "Seragam", get: (r) => AdminUI.isi(r.ukuranSeragam, "Belum diukur"), options: ["Belum diukur", "S", "M", "L", "XL", "XXL"] },
            { id: "tato", label: "Tato/tindik", get: (r) => AdminUI.isi(r.tatoTindik, "Belum diisi"), options: ["Belum diisi", "Tidak Ada", "Ada"] },
            { id: "buta", label: "Buta warna", get: (r) => AdminUI.isi(r.butaWarna, "Belum diperiksa"), options: ["Belum diperiksa", "Normal", "Parsial", "Total"] },
            { id: "tulang", label: "Masalah tulang", get: (r) => AdminUI.isi(r.masalahTulang, "Belum diperiksa"), options: ["Belum diperiksa", ...TULANG.slice(1)] },
          ],
          columns: [
            { label: "Siswa", sortKey: "namaLengkap", render: (r) => `${titikKelengkapan(r, "fisik")}<b>${esc(r.namaLengkap || "-")}</b><br><span class="font-mono text-[12.5px] text-ink-500">${esc(r.noPendaftaran || "")}<br>NISN ${esc(AdminUI.nisnTampil(r))}</span>` },
            { label: "Tinggi / Berat", sortKey: "tinggiBadan", render: (r) => `${num(r.tinggiBadan, "cm")} / ${num(r.beratBadan, "kg")}` },
            { label: "Tato/Tindik", render: (r) => esc(r.tatoTindik || "-") },
            { label: "Buta warna", sortKey: "butaWarna", render: (r) => esc(ada(r.butaWarna) ? r.butaWarna : "-") },
            { label: "Masalah tulang", sortKey: "masalahTulang", render: (r) => esc(ada(r.masalahTulang) ? r.masalahTulang : "-") },
            { label: "Catatan alergi", wrap: true, render: (r) => esc(ada(r.catatanAlergi) ? r.catatanAlergi : "-") },
            { label: "Status tes", sortKey: "statusTesFisik", render: (r) => AdminUI.badge(r.statusTesFisik || "Belum Tes") },
            { label: "Seragam", sortKey: "ukuranSeragam", render: (r) => `<b>${esc(r.ukuranSeragam || "-")}</b>` + (r.tglUkurSeragam && r.tglUkurSeragam !== "-" ? `<br><span class="text-[13px] text-ink-500">${esc(r.tglUkurSeragam)}</span>` : "") },
            { label: "Catatan", wrap: true, render: (r) => esc(r.catatanTesFisik && r.catatanTesFisik !== "-" ? r.catatanTesFisik : "") },
          ],
          massal: {
            aksi: [{ label: "Cetak daftar hadir", jalankan: (rows, pg, catat) => cetakDokumen("hadir", rows, catat, { judul: "Tes Fisik" }) }, massalBukti("fisik", profile, "Tes Fisik")],
          },
          actions: [aksiBukti("fisik", profile, "Tes Fisik")],
          ekspor: [
            { label: "Tinggi (cm)", get: (r) => r.tinggiBadan, angka: true },
            { label: "Berat (kg)", get: (r) => r.beratBadan, angka: true },
            { label: "Tato/tindik", get: (r) => r.tatoTindik },
            { label: "Buta warna", get: (r) => r.butaWarna },
            { label: "Masalah tulang", get: (r) => r.masalahTulang },
            { label: "Catatan alergi", get: (r) => r.catatanAlergi },
            { label: "Status tes", get: (r) => AdminUI.isi(r.statusTesFisik, "Belum Tes") },
            { label: "Ukuran seragam", get: (r) => r.ukuranSeragam },
            { label: "Tgl ukur seragam", get: (r) => r.tglUkurSeragam },
            { label: "Catatan", get: (r) => r.catatanTesFisik },
          ],
          editTitle: (r) => `Tes fisik: ${r.namaLengkap || r.noPendaftaran}`,
          fields: [
            { name: "tinggiBadan", label: "Tinggi badan (cm)", type: "number" },
            { name: "beratBadan", label: "Berat badan (kg)", type: "number" },
            { name: "tatoTindik", label: "Tato / tindik", type: "select", options: ["-", "Tidak Ada", "Ada"] },
            { name: "butaWarna", label: "Tes buta warna", type: "select", bawaan: "-", options: BUTA_WARNA, labels: BUTA_WARNA_LABEL, pastikan: true, peringatan: peringatanButaWarna },
            { name: "masalahTulang", label: "Masalah tulang", type: "select", bawaan: "-", options: TULANG, labels: TULANG_LABEL, pastikan: true },
            { name: "catatanAlergi", label: "Catatan alergi", type: "textarea", pastikan: true, help: "Tulis jenis alergi dan reaksinya (mis. alergi debu: bersin dan ruam; alergi obat: ...). Tulis \"Tidak ada\" bila tidak ada." },
            { name: "statusTesFisik", label: "Hasil tes fisik", type: "select", options: ["Belum Tes", "Lulus Tes", "Tidak Lulus"] },
            { name: "ukuranSeragam", label: "Ukuran seragam", type: "select", options: ["-", "S", "M", "L", "XL", "XXL"], help: "Tanggal ukur terisi otomatis saat ukuran diubah." },
            { name: "catatanTesFisik", label: "Catatan", type: "textarea" },
          ],
          beforeSave: (changes) => {
            if (changes.ukuranSeragam && changes.ukuranSeragam !== "-") changes.tglUkurSeragam = today();
            return changes;
          },
        });

      },
    },
    "superadmin": {
      title: 'Superadmin',
      roles: ["superadmin"],
      async mount(app, profile, sub) {
        app.innerHTML = `
      <p class="font-mono text-[12.5px] uppercase tracking-wider text-ink-500">Superadmin</p>
      <h1 id="saJudul" class="mt-1 text-[26px] font-semibold tracking-tight">Superadmin</h1>
      <p id="saDesk" class="mt-1 text-[15px] text-ink-600"></p>

      <!-- PENGATURAN SITUS -->
      <section data-sub="pengaturan" class="mt-6 hidden rounded-lg border border-hairline bg-white p-5" aria-labelledby="pengaturanJudul">
        <h2 id="pengaturanJudul" class="sr-only">Pengaturan situs</h2>
        <p class="text-[14.5px] text-ink-600">Berlaku langsung untuk semua pengunjung tanpa perlu mengubah kode.</p>
        <div id="pengaturanIsi" class="mt-4 divide-y divide-hairline border-y border-hairline" aria-hidden="true"><div class="skeleton my-3 h-14"></div><div class="skeleton my-3 h-14"></div></div>
        <p id="pengaturanInfo" class="mt-3 hidden rounded-lg p-3 text-[14.5px]"></p>
      </section>

      <!-- REKAP -->
      <section data-sub="rekap" class="mt-6 hidden" aria-labelledby="rekapJudul">
        <div class="flex items-center justify-between gap-3">
          <h2 id="rekapJudul" class="text-lg font-semibold">Rekap</h2>
        </div>
        <div id="rekap" class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><div class="skeleton h-32" aria-hidden="true"></div><div class="skeleton h-32" aria-hidden="true"></div><div class="skeleton h-32" aria-hidden="true"></div><div class="skeleton h-32" aria-hidden="true"></div></div>
      </section>

      <!-- UNDUH -->
      <section data-sub="rekap" class="mt-6 hidden rounded-lg border border-hairline bg-white p-5" aria-labelledby="unduhJudul">
        <h2 id="unduhJudul" class="text-lg font-semibold">Unduh data (bisa dibuka di Excel)</h2>
        <div class="mt-3 flex flex-wrap gap-2" id="unduh"></div>
      </section>

      <!-- PETUGAS -->
      <section data-sub="petugas" class="mt-6 hidden rounded-lg border border-hairline bg-white p-5" aria-labelledby="petugasJudul">
        <div class="flex flex-wrap items-center justify-end gap-3">
          <h2 id="petugasJudul" class="sr-only">Akun petugas</h2>
          <button id="btnTambah" type="button" class="rounded-full bg-brand-600 px-5 py-2.5 text-[15px] font-bold text-white hover:bg-brand-700">+ Tambah petugas</button>
        </div>
        <div id="petugas" class="mt-3 space-y-2" aria-hidden="true"><div class="skeleton h-12"></div><div class="skeleton h-12"></div><div class="skeleton h-12"></div></div>
      </section>

      <!-- RESET PASSWORD -->
      <section data-sub="reset" class="mt-6 hidden rounded-lg border border-hairline bg-white p-5" aria-labelledby="resetJudul">
        <h2 id="resetJudul" class="sr-only">Reset password</h2>
        <form id="resetForm" class="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" novalidate>
          <div>
            <label for="resetSiapa" class="mb-1.5 block text-[15px] font-semibold">NISN / username</label>
            <input id="resetSiapa" type="text" class="w-full rounded-xl border-2 border-line px-3.5 py-3 text-base focus:border-brand-600 focus:outline-none" />
          </div>
          <div>
            <label for="resetPw" class="mb-1.5 block text-[15px] font-semibold">Password baru (min. 8)</label>
            <input id="resetPw" type="text" autocomplete="off" class="w-full rounded-xl border-2 border-line px-3.5 py-3 text-base focus:border-brand-600 focus:outline-none" />
          </div>
          <button type="submit" class="rounded-full bg-brand-600 px-6 py-3 text-base font-bold text-white hover:bg-brand-700 disabled:opacity-60">Reset</button>
        </form>
        <p id="resetInfo" class="mt-3 hidden rounded-2xl p-3 text-[15px] font-semibold"></p>
      </section>

      <!-- RIWAYAT AKTIVITAS -->
      <section data-sub="riwayat" class="mt-6 hidden" aria-labelledby="riwayatJudul">
        <h2 id="riwayatJudul" class="sr-only">Riwayat aktivitas</h2>
        <div class="flex flex-wrap items-center gap-2">
          <label for="rwCari" class="sr-only">Cari</label>
          <input id="rwCari" type="search" placeholder="Cari nama, no. pendaftaran, aktivitas…" class="h-10 min-w-[220px] flex-1 rounded-md border border-line/50 bg-white px-3 text-[14.5px] focus:border-ink-900 focus:outline-none" />
          <label for="rwPetugas" class="sr-only">Petugas</label>
          <select id="rwPetugas" class="h-10 rounded-md border border-line/50 bg-white px-2 text-[14px]"><option value="">Semua petugas</option></select>
          <label for="rwAksi" class="sr-only">Aktivitas</label>
          <select id="rwAksi" class="h-10 rounded-md border border-line/50 bg-white px-2 text-[14px]"><option value="">Semua aktivitas</option></select>
        </div>
        <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p id="rwJumlah" class="font-mono text-[12.5px] text-ink-500"></p>
          <span id="rwLangsung" class="inline-flex items-center gap-2 text-[13px] text-ink-500" role="status" aria-live="polite">
            <span class="relative flex h-2.5 w-2.5" aria-hidden="true"><span data-rw-denyut class="absolute inline-flex h-full w-full rounded-full opacity-75" style="background:#A1A1AA"></span><span data-rw-titik class="relative inline-flex h-2.5 w-2.5 rounded-full" style="background:#A1A1AA"></span></span>
            <span data-rw-teks>Menghubungkan…</span>
          </span>
        </div>
        <div id="rwDaftar" class="mt-2"><div class="skeleton h-12"></div><div class="skeleton mt-2 h-12"></div><div class="skeleton mt-2 h-12"></div></div>
        <button id="rwLagi" type="button" class="mt-4 hidden h-10 rounded-full px-5 text-[14px] font-medium shadow-[inset_0_0_0_1px_rgb(var(--garis-tombol))] hover:bg-sand">Muat lebih banyak</button>
      </section>
    `;

        const esc = Sheetson.escapeHtml;
        const db = AdminAuth.getClient();
        const SHEETS = ["Data_Pendaftar", "Verifikasi_Berkas", "Keuangan_Voucher", "Tes_Fisik_Seragam"];
        const STAFF_ROLES = ["verifikasi", "keuangan", "tes_fisik", "jaga_loket", "superadmin"];
        const today = new Date().toISOString().slice(0, 10);

        /* ---------- rekap ---------- */
        const card = (title, items) =>
          `<div class="rounded-lg border border-hairline bg-white p-5"><h3 class="text-[13px] text-ink-500">${esc(title)}</h3>
           <ul class="mt-2 space-y-1">${items.map(([k, v]) => `<li class="flex justify-between gap-3 text-[15px]"><span>${esc(k)}</span><b>${esc(v)}</b></li>`).join("")}</ul></div>`;
        // urutan: daftar tetap bila diberikan (jurusan selalu tampil semua), selain itu terbanyak dulu
        const countBy = (rows, field, fallback, urutan) => {
          const m = new Map((urutan || []).map((k) => [k, 0]));
          rows.forEach((r) => {
            const k = r[field] && r[field] !== "-" ? r[field] : fallback;
            m.set(k, (m.get(k) || 0) + 1);
          });
          const e = [...m.entries()];
          return urutan ? e : e.sort((a, b) => b[1] - a[1]);
        };
        let rekapData = null; // { daftar, verif, uang }
        function tampilRekap() {
          const { daftar, verif, uang } = rekapData;
          document.getElementById("rekap").innerHTML =
            `<div class="rounded-lg border border-hairline bg-white p-5"><h3 class="text-[13px] text-ink-500">Total pendaftar</h3><p class="mt-1 text-[40px] font-semibold leading-none tracking-tight tabular-nums">${daftar.length}</p></div>` +
            card("Per jurusan (pilihan 1)", countBy(daftar, "jurusan1", "-", AdminUI.URUTAN_JURUSAN)) +
            card("Status pendaftaran", countBy(verif, "statusPendaftaran", "Pending")) +
            card("Pembayaran", countBy(uang, "statusBiayaDaftar", "Belum Bayar"));
        }
        async function loadRekap(fresh) {
          const el = document.getElementById("rekap");
          document.body.classList.add("is-loading");
          try {
            const [daftar, verif, uang] = await Promise.all(SHEETS.slice(0, 3).map((s) => Sheetson.getRows(s, { fresh: fresh === true })));
            document.body.classList.remove("is-loading");
            rekapData = { daftar, verif, uang };
            tampilRekap();
            if (rkAktif) rkMulai();
          } catch (e) {
            document.body.classList.remove("is-loading");
            el.innerHTML = `<div class="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red-50 p-4 text-[15px] font-semibold text-red-700"><span>${esc(e.message)}. Periksa internet Anda.</span><button type="button" data-coba class="rounded-md bg-ink-900 px-3 py-1.5 text-[14px] font-medium text-white hover:opacity-90">Coba lagi</button></div>`;
            el.querySelector("[data-coba]").addEventListener("click", () => loadRekap(true));
          }
        }
        /* Rekap langsung: hanya jalan saat sub-menu Rekap terbuka. Pendaftar baru → hanya baris baru
           yang diminta (4 permintaan kecil per kedatangan); tab dibuka lagi >5 menit → segarkan diam-diam. */
        let rkAktif = false;
        let rkPantau = null;
        let rkLepas = null;
        let rkSembunyi = 0;
        async function rkTambah(masuk) {
          const ada = new Set(rekapData.daftar.map((r) => String(r.rowIndex)));
          const segar = masuk.filter((r) => !ada.has(String(r.rowIndex)));
          if (!segar.length) return;
          const [verif, uang] = await Promise.all(
            [["verif", "Verifikasi_Berkas"], ["uang", "Keuangan_Voucher"]].map(([k, sheet]) => Sheetson.rowsAfter(sheet, rekapData[k].length).catch(() => []))
          );
          rekapData.daftar.push(...segar);
          rekapData.verif.push(...verif);
          rekapData.uang.push(...uang);
          tampilRekap();
        }
        const rkTampil = () => {
          if (document.visibilityState === "hidden") return void (rkSembunyi = Date.now());
          if (rkSembunyi && Date.now() - rkSembunyi > 5 * 60000) loadRekap(true);
          rkSembunyi = 0;
        };
        function rkMulai() {
          if (rkPantau || !rekapData) return;
          rkPantau = AdminUI.watchNew("Data_Pendaftar", () => rekapData.daftar.length, rkTambah);
          document.addEventListener("visibilitychange", rkTampil);
          rkLepas = AdminUI.daftarPengamat({ stop: rkBerhenti });
        }
        function rkBerhenti() {
          if (rkPantau) rkPantau.stop();
          rkPantau = null;
          document.removeEventListener("visibilitychange", rkTampil);
          if (rkLepas) rkLepas();
          rkLepas = null;
        }

        /* ---------- pengaturan situs (tabel "pengaturan", supabase/03-pengaturan.sql) ---------- */
        const SAKLAR = [
          {
            kunci: "spmb_dibuka",
            judul: "Pendaftaran SPMB dibuka",
            nyala: "Formulir pendaftaran bisa diisi.",
            mati: "Ditutup: formulir diganti pesan \"pendaftaran ditutup\", tombol Daftar di beranda disembunyikan, pendaftar baru ditolak. Cek status & login siswa tetap bisa.",
            tanyaMati: "Tutup pendaftaran SPMB sekarang?\n\nCalon siswa tidak bisa mendaftar sampai dibuka lagi. Cek status & login siswa tetap bisa.",
          },
          {
            kunci: "popup_promo",
            judul: "Pop-up promo di beranda",
            nyala: "Pop-up \"Daftar Ulang Makin Ringan! Rp2 Juta\" muncul saat beranda dibuka.",
            mati: "Pop-up promo tidak ditampilkan.",
          },
          {
            kunci: "hasil_diumumkan",
            judul: "Hasil seleksi diumumkan",
            nyala: "Siswa bisa melihat hasil (Diterima / Ditolak) di login siswa dan cek status.",
            mati: "Hasil disembunyikan: siswa hanya melihat \"Diverifikasi, menunggu pengumuman\". Data di panel admin tidak berubah.",
            tanyaMati: "Sembunyikan hasil seleksi dari siswa?\n\nSiswa yang sudah dinyatakan Diterima/Ditolak hanya akan melihat \"menunggu pengumuman\" sampai saklar ini dinyalakan lagi.",
            tanyaNyala: "Umumkan hasil seleksi sekarang?\n\nSemua siswa langsung bisa melihat status Diterima / Ditolak mereka. Pastikan data sudah benar.",
            perlu06: true,
          },
          {
            kunci: "perawatan",
            judul: "Mode perawatan situs",
            nyala: "Situs publik menampilkan layar \"sedang pemeliharaan\" dan pendaftar baru ditolak. Panel admin tetap bisa dipakai.",
            mati: "Situs berjalan normal.",
            bahayaNyala: true,
            tanyaNyala: "Aktifkan mode perawatan?\n\nBeranda, formulir daftar, dan login siswa langsung tertutup layar \"sedang pemeliharaan\" untuk semua pengunjung. Panel admin tetap bisa dipakai.",
            perlu06: true,
          },
        ];
        const fmtWaktu = (iso) => {
          if (!iso) return "";
          const d = new Date(iso);
          return isNaN(d) ? "" : d.toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
        };
        const infoPengaturan = (pesan, baik) => {
          const el = document.getElementById("pengaturanInfo");
          el.textContent = pesan;
          el.className = `mt-3 rounded-lg p-3 text-[14.5px] ${baik ? "bg-ok-50 text-ok-700" : "bg-red-50 text-red-700"}`;
        };
        async function loadPengaturan() {
          const wadah = document.getElementById("pengaturanIsi");
          // Kolom bertahap: SQL 06 (angka) → SQL 05 (teks, waktu) → hanya saklar lama
          const TAHAP_KOLOM = ["kunci,nilai,diubah,teks,waktu,angka", "kunci,nilai,diubah,teks,waktu", "kunci,nilai,diubah"];
          let data, error;
          let tahap = 0;
          for (; tahap < TAHAP_KOLOM.length; tahap++) {
            ({ data, error } = await db.from("pengaturan").select(TAHAP_KOLOM[tahap]));
            if (!error || !/teks|waktu|angka|column/i.test(error.message)) break;
          }
          const lanjutan = tahap < 2;
          if (error) {
            wadah.removeAttribute("aria-hidden");
            wadah.innerHTML = "";
            infoPengaturan(
              /pengaturan|schema cache|does not exist|42P01|PGRST2/i.test(error.message + " " + (error.code || ""))
                ? "Tabel pengaturan belum dibuat. Jalankan supabase/03-pengaturan.sql di Supabase (SQL Editor → New query → Run), lalu muat ulang halaman ini."
                : "Gagal memuat pengaturan: " + error.message,
              false
            );
            return;
          }
          const peta = new Map((data || []).map((r) => [r.kunci, r]));
          wadah.removeAttribute("aria-hidden");
          const saklarHtml = (k) => {
              const r = peta.get(k.kunci);
              const on = r ? r.nilai !== false : true;
              const buruk = k.bahayaNyala ? on : !on;
              return `<div class="flex items-start justify-between gap-4 py-4">
              <div class="min-w-0">
                <p class="text-[15.5px] font-semibold" id="lbl-${k.kunci}">${esc(k.judul)}</p>
                <p class="mt-0.5 text-[14px] ${buruk ? "font-medium text-red-700" : "text-ink-600"}">${esc(on ? k.nyala : k.mati)}</p>
                ${r && r.diubah ? `<p class="mt-1 font-mono text-[12px] text-ink-500">diubah ${esc(fmtWaktu(r.diubah))}</p>` : ""}
              </div>
              <button type="button" role="switch" aria-checked="${on}" aria-labelledby="lbl-${k.kunci}" data-saklar="${k.kunci}"
                class="relative mt-1 inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors disabled:opacity-50"
                style="background:${on ? (k.bahayaNyala ? "#DC2626" : "#16A34A") : "#A1A1AA"}">
                <span class="sr-only">${on ? "Nyala" : "Mati"}</span>
                <span class="inline-block h-6 w-6 rounded-full bg-white shadow transition-transform" style="transform:translateX(${on ? "28px" : "4px"})" aria-hidden="true"></span>
              </button>
            </div>`;
          };
          // Semua blok pengaturan, dikunci dengan namanya; yang belum aktif (SQL belum dijalankan) tidak ada
          const punya06 = tahap === 0 && peta.has("kuota_dkv");
          const blok = {
            ...Object.fromEntries(SAKLAR.filter((k) => !k.perlu06 || peta.has(k.kunci)).map((k) => [k.kunci, saklarHtml(k)])),
            ...(lanjutan ? pengaturanLanjutanHtml(peta) : {}),
            ...(punya06 ? pengaturanTambahanHtml(peta) : {}),
            ...(peta.has("jadwal_tes") ? { jadwal_tes: pengaturanJadwalTesHtml(peta) } : {}),
          };
          // Urutan tampil: yang paling mendesak / sering diubah di atas, yang jarang diubah di bawah
          const URUTAN_PENGATURAN = [
            "spmb_dibuka", // buka/tutup pendaftaran
            "perawatan", // mode perawatan
            "banner", // pengumuman (sering ganti)
            "pesan", // pesan saat ditutup
            "jadwal", // jadwal buka/tutup otomatis
            "hasil_diumumkan", // umumkan hasil seleksi
            "kuota", // kuota per jurusan
            "popup_promo", // pop-up promo
            "jadwal_tes", // jadwal tes yang dicetak di kartu peserta
            "kontak", // nomor WA & jam layanan (jarang)
            "pesan_perawatan", // teks layar perawatan (jarang)
          ];
          const catatanSql = !lanjutan
            ? `<p class="py-4 text-[14px] text-ink-600">Jadwal otomatis, pesan saat ditutup, dan banner pengumuman belum aktif. Jalankan <span class="font-mono text-[13px]">supabase/05-pengaturan-lanjutan.sql</span> di Supabase (SQL Editor → New query → Run), lalu muat ulang halaman ini.</p>`
            : !punya06
              ? `<p class="py-4 text-[14px] text-ink-600">Kontak panitia, kuota per jurusan, pengumuman hasil, dan mode perawatan belum aktif. Jalankan <span class="font-mono text-[13px]">supabase/06-pengaturan-tambahan.sql</span> di Supabase (SQL Editor → New query → Run), lalu muat ulang halaman ini.</p>`
              : "";
          wadah.innerHTML = URUTAN_PENGATURAN.map((k) => blok[k] || "").join("") + catatanSql;
        }

        /* --- jadwal otomatis, pesan saat ditutup, banner pengumuman (supabase/05-pengaturan-lanjutan.sql) --- */
        const WIB = "Asia/Jakarta";
        // ISO (UTC) → isi kolom datetime-local menurut jam WIB; sebaliknya WIB → ISO
        const keInputWIB = (iso) => (iso ? new Date(iso).toLocaleString("sv-SE", { timeZone: WIB }).slice(0, 16).replace(" ", "T") : "");
        const dariInputWIB = (v) => (v ? new Date(v + ":00+07:00").toISOString() : null);
        const kolom = "w-full rounded-md border border-line/60 bg-white px-3 py-2.5 text-[15px] focus:border-ink-900 focus:outline-none focus:ring-2 focus:ring-pink-500/30";
        const tombolSimpan = (id) =>
          `<button type="button" data-simpan="${id}" class="btn rounded-full bg-ink-900 px-5 py-2 text-[14px] font-medium text-white disabled:opacity-60">Simpan</button>`;
        function pengaturanLanjutanHtml(peta) {
          const buka = peta.get("jadwal_buka");
          const tutup = peta.get("jadwal_tutup");
          const pesan = peta.get("pesan_tutup");
          const banner = peta.get("banner_info");
          const bannerOn = !!banner && banner.nilai === true;
          return {
            jadwal: `
            <div class="py-5" data-blok="jadwal">
              <p class="text-[15.5px] font-semibold">Jadwal buka &amp; tutup otomatis</p>
              <p class="mt-0.5 text-[14px] text-ink-600">Pendaftaran membuka dan menutup sendiri pada jam ini (WIB). Kosongkan bila tidak dipakai. Saklar &ldquo;Pendaftaran SPMB dibuka&rdquo; di atas tetap yang utama: bila MATI, pendaftaran tertutup walau jadwal sedang berjalan.</p>
              <div class="mt-3 grid gap-3 sm:grid-cols-2">
                <label class="flex flex-col gap-1 text-[13px] text-ink-500">Dibuka mulai<input id="jadwalBuka" type="datetime-local" value="${esc(keInputWIB(buka && buka.waktu))}" class="${kolom}" /></label>
                <label class="flex flex-col gap-1 text-[13px] text-ink-500">Ditutup mulai<input id="jadwalTutup" type="datetime-local" value="${esc(keInputWIB(tutup && tutup.waktu))}" class="${kolom}" /></label>
              </div>
              <div class="mt-3 flex items-center gap-3">${tombolSimpan("jadwal")}<span data-hasil class="text-[13.5px]" role="status"></span></div>
            </div>`,
            pesan: `
            <div class="py-5" data-blok="pesan">
              <label for="pesanTutup" class="text-[15.5px] font-semibold">Pesan saat pendaftaran ditutup</label>
              <p class="mt-0.5 text-[14px] text-ink-600">Tampil di beranda dan halaman daftar. Kosongkan untuk memakai tulisan bawaan (atau tanggal buka berikutnya bila jadwal sudah diisi).</p>
              <textarea id="pesanTutup" rows="2" maxlength="280" placeholder="Contoh: Gelombang 1 sudah ditutup. Gelombang 2 dibuka 1 Maret 2027." class="mt-3 ${kolom}">${esc((pesan && pesan.teks) || "")}</textarea>
              <div class="mt-3 flex items-center gap-3">${tombolSimpan("pesan")}<span data-hasil class="text-[13.5px]" role="status"></span></div>
            </div>`,
            banner: `
            <div class="py-5" data-blok="banner">
              <div class="flex items-start justify-between gap-4">
                <div class="min-w-0">
                  <p class="text-[15.5px] font-semibold" id="lbl-banner">Banner pengumuman</p>
                  <p class="mt-0.5 text-[14px] text-ink-600">${bannerOn ? "Tampil di bagian atas beranda dan halaman daftar. Pengunjung bisa menutupnya." : "Tidak ditampilkan. Isi teks lalu nyalakan."}</p>
                </div>
                <button type="button" role="switch" aria-checked="${bannerOn}" aria-labelledby="lbl-banner" data-banner-saklar
                  class="relative mt-1 inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors disabled:opacity-50" style="background:${bannerOn ? "#16A34A" : "#A1A1AA"}">
                  <span class="sr-only">${bannerOn ? "Nyala" : "Mati"}</span>
                  <span class="inline-block h-6 w-6 rounded-full bg-white shadow transition-transform" style="transform:translateX(${bannerOn ? "28px" : "4px"})" aria-hidden="true"></span>
                </button>
              </div>
              <label for="bannerTeks" class="sr-only">Teks banner</label>
              <textarea id="bannerTeks" rows="2" maxlength="280" placeholder="Contoh: Hari ini loket panitia tutup pukul 12.00." class="mt-3 ${kolom}">${esc((banner && banner.teks) || "")}</textarea>
              <div class="mt-3 flex items-center gap-3">${tombolSimpan("banner")}<span data-hasil class="text-[13.5px]" role="status"></span></div>
            </div>`,
          };
        }
        function pengaturanJadwalTesHtml(peta) {
          const nilai = esc((peta.get("jadwal_tes") && peta.get("jadwal_tes").teks) || "");
          return `
            <div class="py-5" data-blok="jadwal_tes">
              <label for="jadwalTes" class="text-[15.5px] font-semibold">Jadwal tes (untuk kartu peserta)</label>
              <p class="mt-0.5 text-[14px] text-ink-600">Dicetak di kartu peserta, di bawah pilihan jurusan. Kosongkan bila belum ada jadwal.</p>
              <input id="jadwalTes" type="text" maxlength="160" placeholder="Contoh: Senin, 12 Januari 2027, 08.00 WIB di SMK Tamansiswa Jetis" value="${nilai}" class="mt-3 ${kolom}" />
              <div class="mt-3 flex items-center gap-3">${tombolSimpan("jadwal_tes")}<span data-hasil class="text-[13.5px]" role="status"></span></div>
            </div>`;
        }
        function pengaturanTambahanHtml(peta) {
          const teks = (k) => esc((peta.get(k) && peta.get(k).teks) || "");
          const kuotaInput = AdminUI.URUTAN_JURUSAN.map((j) => {
            const r = peta.get("kuota_" + j.toLowerCase());
            const dt = peta.get("diterima_" + j.toLowerCase());
            const diterima = dt && Number.isInteger(dt.angka) ? dt.angka : 0;
            return `<label class="flex flex-col gap-1 text-[13px] text-ink-500">${esc(j)} <span class="font-mono text-[12px]">diterima ${diterima}</span><input data-kuota="${esc(j.toLowerCase())}" type="number" inputmode="numeric" min="0" max="999" placeholder="tanpa batas" value="${r && Number.isInteger(r.angka) ? r.angka : ""}" class="${kolom}" /></label>`;
          }).join("");
          return {
            kontak: `
            <div class="py-5" data-blok="kontak">
              <p class="text-[15.5px] font-semibold">Kontak panitia</p>
              <p class="mt-0.5 text-[14px] text-ink-600">Nomor WhatsApp dipakai semua tombol &ldquo;Chat panitia&rdquo; di beranda dan formulir. Kosongkan untuk memakai nomor bawaan.</p>
              <div class="mt-3 grid gap-3 sm:grid-cols-2">
                <label class="flex flex-col gap-1 text-[13px] text-ink-500">Nomor WhatsApp<input id="kontakWa" type="tel" inputmode="tel" maxlength="20" placeholder="0882 3212 784" value="${teks("kontak_wa")}" class="${kolom}" /></label>
                <label class="flex flex-col gap-1 text-[13px] text-ink-500">Jam layanan<input id="jamLayanan" type="text" maxlength="120" placeholder="Senin–Sabtu, 08.00–15.00 WIB" value="${teks("jam_layanan")}" class="${kolom}" /></label>
              </div>
              <div class="mt-3 flex items-center gap-3">${tombolSimpan("kontak")}<span data-hasil class="text-[13.5px]" role="status"></span></div>
            </div>`,
            kuota: `
            <div class="py-5" data-blok="kuota">
              <p class="text-[15.5px] font-semibold">Kuota per jurusan</p>
              <p class="mt-0.5 text-[14px] text-ink-600">Jumlah kursi tiap jurusan. Sisa kursi = kuota dikurangi siswa berstatus <b>Diterima</b> di spreadsheet (angka &ldquo;diterima&rdquo; di bawah, diperbarui otomatis saat petugas verifikasi/superadmin membuka Dashboard atau modul Verifikasi dan saat status diubah). Bila sisa 0, jurusan itu tidak bisa dipilih dan database menolak pendaftar baru. Kosong = tanpa batas.</p>
              <div class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">${kuotaInput}</div>
              <div class="mt-3 flex items-center gap-3">${tombolSimpan("kuota")}<span data-hasil class="text-[13.5px]" role="status"></span></div>
            </div>`,
            pesan_perawatan: `
            <div class="py-5" data-blok="perawatan">
              <label for="pesanPerawatan" class="text-[15.5px] font-semibold">Pesan saat mode perawatan</label>
              <p class="mt-0.5 text-[14px] text-ink-600">Tampil di layar pemeliharaan. Kosongkan untuk tulisan bawaan.</p>
              <textarea id="pesanPerawatan" rows="2" maxlength="280" placeholder="Contoh: Situs sedang diperbarui, kembali lagi pukul 14.00 WIB." class="mt-3 ${kolom}">${teks("pesan_perawatan")}</textarea>
              <div class="mt-3 flex items-center gap-3">${tombolSimpan("perawatan")}<span data-hasil class="text-[13.5px]" role="status"></span></div>
            </div>`,
          };
        }
        async function simpanBaris(kunci, isi) {
          const { data: u } = await db.auth.getUser();
          const { data, error } = await db
            .from("pengaturan")
            .update({ ...isi, diubah: new Date().toISOString(), diubah_oleh: u && u.user ? u.user.id : null })
            .eq("kunci", kunci)
            .select("kunci");
          if (error || !data || !data.length) throw new Error(error ? error.message : "hanya superadmin yang boleh mengubah");
        }
        const tampilWIB = (iso) => (iso ? new Date(iso).toLocaleString("id-ID", { timeZone: WIB, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) + " WIB" : "kosong");
        async function simpanLanjutan(blok, tombol) {
          const hasil = blok.querySelector("[data-hasil]");
          const lapor = (teks, baik) => {
            hasil.textContent = teks;
            hasil.className = `text-[13.5px] ${baik ? "text-ok-700" : "font-medium text-red-700"}`;
          };
          const jenis = tombol.dataset.simpan;
          tombol.disabled = true;
          try {
            if (jenis === "jadwal") {
              const buka = dariInputWIB(document.getElementById("jadwalBuka").value);
              const tutup = dariInputWIB(document.getElementById("jadwalTutup").value);
              if (buka && tutup && new Date(tutup) <= new Date(buka)) return lapor("Waktu tutup harus setelah waktu buka.", false);
              await simpanBaris("jadwal_buka", { waktu: buka });
              await simpanBaris("jadwal_tutup", { waktu: tutup });
              AdminAuth.catat({ aksi: "Ubah pengaturan situs", modul: "Superadmin", sasaran: "Jadwal pendaftaran", detail: { perubahan: [`Dibuka mulai: ${tampilWIB(buka)}`, `Ditutup mulai: ${tampilWIB(tutup)}`] } });
            } else if (jenis === "kontak") {
              let wa = document.getElementById("kontakWa").value.replace(/[\s().-]/g, "");
              if (wa.startsWith("+")) wa = wa.slice(1);
              if (wa && !/^(0|62|8)\d{8,13}$/.test(wa)) return lapor("Nomor WhatsApp tidak valid. Contoh: 0882 3212 784", false);
              if (wa.startsWith("0")) wa = "62" + wa.slice(1);
              else if (wa.startsWith("8")) wa = "62" + wa;
              const jam = document.getElementById("jamLayanan").value.trim();
              await simpanBaris("kontak_wa", { teks: wa || null });
              await simpanBaris("jam_layanan", { teks: jam || null });
              AdminAuth.catat({ aksi: "Ubah pengaturan situs", modul: "Superadmin", sasaran: "Kontak panitia", detail: { perubahan: [`WhatsApp: ${wa || "(bawaan)"}`, `Jam layanan: ${jam || "(kosong)"}`] } });
            } else if (jenis === "kuota") {
              const ringkas = [];
              const nilai = {};
              for (const el of document.querySelectorAll("[data-kuota]")) {
                const mentah = el.value.trim();
                const n = mentah === "" ? null : Number(mentah);
                if (n !== null && (!Number.isInteger(n) || n < 0 || n > 999)) return lapor(`Kuota ${el.dataset.kuota.toUpperCase()} harus angka bulat 0–999 (atau kosong).`, false);
                nilai[el.dataset.kuota] = n;
                ringkas.push(`${el.dataset.kuota.toUpperCase()}: ${n === null ? "tanpa batas" : n}`);
              }
              for (const [j, n] of Object.entries(nilai)) await simpanBaris("kuota_" + j, { angka: n });
              AdminAuth.catat({ aksi: "Ubah pengaturan situs", modul: "Superadmin", sasaran: "Kuota per jurusan", detail: { perubahan: ringkas } });
            } else if (jenis === "jadwal_tes") {
              const teks = document.getElementById("jadwalTes").value.trim();
              await simpanBaris("jadwal_tes", { teks: teks || null });
              AdminAuth.catat({ aksi: "Ubah pengaturan situs", modul: "Superadmin", sasaran: "Jadwal tes", detail: { keterangan: teks || "(dikosongkan)" } });
            } else if (jenis === "perawatan") {
              const teks = document.getElementById("pesanPerawatan").value.trim();
              await simpanBaris("pesan_perawatan", { teks: teks || null });
              AdminAuth.catat({ aksi: "Ubah pengaturan situs", modul: "Superadmin", sasaran: "Pesan perawatan", detail: { keterangan: teks || "(dikosongkan, pakai tulisan bawaan)" } });
            } else if (jenis === "pesan") {
              const teks = document.getElementById("pesanTutup").value.trim();
              await simpanBaris("pesan_tutup", { teks: teks || null });
              AdminAuth.catat({ aksi: "Ubah pengaturan situs", modul: "Superadmin", sasaran: "Pesan saat ditutup", detail: { keterangan: teks || "(dikosongkan, pakai tulisan bawaan)" } });
            } else {
              const teks = document.getElementById("bannerTeks").value.trim();
              await simpanBaris("banner_info", { teks: teks || null });
              AdminAuth.catat({ aksi: "Ubah pengaturan situs", modul: "Superadmin", sasaran: "Banner pengumuman", detail: { keterangan: teks || "(teks dikosongkan)" } });
            }
            lapor("Tersimpan.", true);
            AdminUI.toast("Pengaturan tersimpan.");
          } catch (e) {
            lapor("Gagal menyimpan: " + e.message, false);
          } finally {
            tombol.disabled = false;
          }
        }
        // Saklar banner: nyala hanya bila teks terisi
        async function ubahBanner(tombol) {
          const nilaiBaru = tombol.getAttribute("aria-checked") !== "true";
          const teks = document.getElementById("bannerTeks").value.trim();
          if (nilaiBaru && !teks) return infoPengaturan("Isi teks banner lebih dulu, lalu nyalakan.", false);
          tombol.disabled = true;
          try {
            await simpanBaris("banner_info", { nilai: nilaiBaru, teks: teks || null });
            AdminUI.toast(`Banner pengumuman: ${nilaiBaru ? "NYALA" : "MATI"}`);
            AdminAuth.catat({ aksi: "Ubah pengaturan situs", modul: "Superadmin", sasaran: "Banner pengumuman", detail: { perubahan: [`Banner pengumuman: ${nilaiBaru ? "Mati → Nyala" : "Nyala → Mati"}`] } });
            document.getElementById("pengaturanInfo").className = "mt-3 hidden rounded-lg p-3 text-[14.5px]";
            loadPengaturan();
          } catch (e) {
            tombol.disabled = false;
            infoPengaturan("Gagal menyimpan: " + e.message, false);
          }
        }
        document.getElementById("pengaturanIsi").addEventListener("click", async (e) => {
          const simpan = e.target.closest("[data-simpan]");
          if (simpan) return simpanLanjutan(simpan.closest("[data-blok]"), simpan);
          const banner = e.target.closest("[data-banner-saklar]");
          if (banner) return ubahBanner(banner);
          const tombol = e.target.closest("[data-saklar]");
          if (!tombol) return;
          const k = SAKLAR.find((x) => x.kunci === tombol.dataset.saklar);
          const nilaiBaru = tombol.getAttribute("aria-checked") !== "true";
          if (!nilaiBaru && k.tanyaMati && !(await Dialog.confirm(k.tanyaMati, { jenis: "peringatan" }))) return;
          if (nilaiBaru && k.tanyaNyala && !(await Dialog.confirm(k.tanyaNyala, { jenis: "peringatan" }))) return;
          tombol.disabled = true;
          const { data: u } = await db.auth.getUser();
          const { data, error } = await db
            .from("pengaturan")
            .update({ nilai: nilaiBaru, diubah: new Date().toISOString(), diubah_oleh: u && u.user ? u.user.id : null })
            .eq("kunci", k.kunci)
            .select("kunci");
          if (error || !data || !data.length) {
            tombol.disabled = false;
            infoPengaturan("Gagal menyimpan" + (error ? ": " + error.message : " (hanya superadmin yang boleh mengubah)."), false);
            return;
          }
          AdminUI.toast(`${k.judul}: ${nilaiBaru ? "NYALA" : "MATI"}`);
          AdminAuth.catat({ aksi: "Ubah pengaturan situs", modul: "Superadmin", sasaran: k.judul, detail: { perubahan: [`${k.judul}: ${nilaiBaru ? "Mati → Nyala" : "Nyala → Mati"}`] } });
          document.getElementById("pengaturanInfo").className = "mt-3 hidden rounded-lg p-3 text-[14.5px]";
          loadPengaturan();
        });

        /* ---------- unduh CSV ---------- */
        const unduh = document.getElementById("unduh");
        const cad = document.createElement("button");
        cad.type = "button";
        cad.className = "rounded-full bg-ink-900 px-4 py-2.5 text-[15px] font-semibold text-white hover:opacity-90";
        cad.textContent = "Cadangkan semua (1 file Excel)";
        cad.addEventListener("click", async () => {
          cad.disabled = true;
          cad.textContent = "Menyiapkan cadangan…";
          try {
            await AdminUI.muatSkrip(AdminUI.PUSTAKA.xlsx[0]);
            const X = root.XLSX;
            const wb = X.utils.book_new();
            let total = 0;
            for (const s of SHEETS) {
              const rows = await Sheetson.getRows(s, { fresh: true });
              const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter((k) => k !== "rowIndex" && !k.startsWith("_"));
              X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([keys, ...rows.map((r) => keys.map((k) => r[k] ?? ""))]), s.slice(0, 31));
              total += rows.length;
            }
            X.writeFile(wb, `Cadangan-SPMB-${today}.xlsx`);
            localStorage.setItem(KUNCI_CADANGAN, String(Date.now()));
            AdminUI.toast(`Cadangan tersimpan: ${SHEETS.length} sheet, ${total} baris.`);
            AdminAuth.catat({ aksi: "Cadangkan semua data", modul: "Superadmin", sasaran: "Semua sheet", detail: { keterangan: `${total} baris` } });
          } catch (e) {
            AdminUI.toast(e.message, "error");
          }
          cad.disabled = false;
          cad.textContent = "Cadangkan semua (1 file Excel)";
        });
        unduh.appendChild(cad);
        SHEETS.forEach((s) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "rounded-full border-2 border-line bg-white px-4 py-2.5 text-[15px] font-semibold hover:border-ink-500";
          b.textContent = s.replace(/_/g, " ") + ".csv";
          b.addEventListener("click", async () => {
            b.disabled = true;
            try {
              const rows = await Sheetson.getRows(s, { fresh: true });
              // kolom bantu tampilan (_waktu, dst.) tidak ikut diunduh
              const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter((k) => k !== "rowIndex" && !k.startsWith("_"));
              AdminUI.downloadFile(`${s}-${today}.csv`, AdminUI.toCsv(rows, keys.map((k) => ({ key: k, label: k }))));
              AdminUI.toast(`${rows.length} baris diunduh.`);
              AdminAuth.catat({ aksi: "Unduh CSV", modul: "Superadmin", sasaran: s, detail: { keterangan: `${rows.length} baris` } });
            } catch (e) {
              AdminUI.toast(e.message, "error");
            }
            b.disabled = false;
          });
          unduh.appendChild(b);
        });

        /* ---------- petugas ---------- */
        const domain = APP_CONFIG.emailDomain.petugas;
        const username = (email) => String(email || "").replace("@" + domain, "");
        let daftarPetugas = [];
        async function loadPetugas() {
          const el = document.getElementById("petugas");
          const { data, error } = await db.from("profiles").select("id, email, nama_lengkap, role").in("role", STAFF_ROLES).order("role");
          if (error) {
            el.innerHTML = `<p class="rounded-2xl bg-red-50 p-4 text-[15px] font-semibold text-red-700">Gagal memuat petugas: ${esc(error.message)}</p>`;
            return;
          }
          daftarPetugas = data;
          el.innerHTML = `<ul class="divide-y divide-line/40">${data
            .map(
              (p) => `<li class="flex flex-wrap items-center justify-between gap-3 py-3">
                <span><b>${esc(p.nama_lengkap || "-")}</b><br><span class="text-[14px] text-ink-500">username: ${esc(username(p.email))}</span></span>
                <span class="flex items-center gap-2"><label class="flex items-center gap-2 text-[15px]"><span class="sr-only">Peran ${esc(p.nama_lengkap)}</span>
                  <select data-role="${esc(p.id)}" ${p.id === profile.id ? "disabled" : ""} class="rounded-xl border-2 border-line bg-white px-3 py-2 text-[15px]">
                    ${[...STAFF_ROLES, "pendaftar"].map((r) => `<option value="${r}" ${r === p.role ? "selected" : ""}>${r === "pendaftar" ? "Nonaktif (bukan petugas)" : esc(AdminAuth.ROLE_LABEL[r])}</option>`).join("")}
                  </select></label>
                  <button type="button" data-ubah="${esc(p.id)}" class="rounded-xl border-2 border-line bg-white px-3 py-2 text-[15px] font-semibold hover:border-ink-500" aria-label="Ubah nama atau password ${esc(p.nama_lengkap || username(p.email))}">Ubah</button></span>
              </li>`
            )
            .join("")}</ul>`;
        }
        document.getElementById("petugas").addEventListener("change", async (e) => {
          const sel = e.target.closest("select[data-role]");
          if (!sel) return;
          const lama = daftarPetugas.find((x) => x.id === sel.dataset.role);
          const { error } = await db.from("profiles").update({ role: sel.value }).eq("id", sel.dataset.role);
          if (error) AdminUI.toast("Gagal mengubah peran: " + error.message, "error");
          else {
            AdminUI.toast("Peran diperbarui.");
            AdminAuth.catat({
              aksi: "Ubah peran",
              modul: "Superadmin",
              sasaran: lama ? `${lama.nama_lengkap || ""} (${username(lama.email)})` : null,
              detail: { perubahan: [`Tugas: ${lama ? AdminAuth.ROLE_LABEL[lama.role] || lama.role : "–"} → ${AdminAuth.ROLE_LABEL[sel.value] || sel.value}`] },
            });
          }
          loadPetugas();
        });
        document.getElementById("petugas").addEventListener("click", (e) => {
          const btn = e.target.closest("button[data-ubah]");
          if (!btn) return;
          const p = daftarPetugas.find((x) => x.id === btn.dataset.ubah);
          if (!p) return;
          const dirinya = p.id === profile.id;
          AdminUI.openDialog({
            title: "Ubah petugas",
            subtitle: `Username: ${username(p.email)}`,
            fields: [
              { name: "nama", label: "Nama petugas", type: "text" },
              { name: "password", label: "Password baru (min. 8 karakter)", type: "text", help: "Kosongkan bila password tidak diganti. Beritahukan password baru langsung ke petugas." },
            ],
            values: { nama: p.nama_lengkap || "" },
            onSave: async (v) => {
              const { nama, password } = AdminUI.cekUbahPetugas(v);
              if (nama !== (p.nama_lengkap || "")) {
                const { error, data: upd } = await db.from("profiles").update({ nama_lengkap: nama }).eq("id", p.id).select("id");
                if (error || !upd || !upd.length) throw new Error("Gagal mengubah nama" + (error ? ": " + error.message : "."));
              }
              if (password) {
                const { error } = await db.rpc("reset_password", { target_email: p.email, new_password: password });
                if (error) throw new Error("Nama tersimpan, tapi password gagal diganti: " + error.message);
              }
              AdminUI.toast(password ? `Data ${nama} diperbarui, password diganti.` : `Data ${nama} diperbarui.`);
              const ubahan = nama !== (p.nama_lengkap || "") ? [`Nama: ${p.nama_lengkap || "–"} → ${nama}`] : [];
              if (password) ubahan.push("Password diganti");
              if (ubahan.length) AdminAuth.catat({ aksi: "Ubah petugas", modul: "Superadmin", sasaran: username(p.email), detail: { perubahan: ubahan } });
              // nama sendiri tampil di menu samping → muat ulang agar ikut berubah
              if (dirinya && nama !== (p.nama_lengkap || "")) return setTimeout(() => location.reload(), 900);
              loadPetugas();
            },
          });
        });
        document.getElementById("btnTambah").addEventListener("click", () =>
          AdminUI.openDialog({
            title: "Tambah petugas",
            subtitle: "Berikan username dan password ini ke petugas.",
            fields: [
              { name: "nama", label: "Nama petugas", type: "text" },
              { name: "username", label: "Username (huruf kecil, tanpa spasi)", type: "text", help: "Contoh: bendahara1" },
              { name: "password", label: "Password (min. 8 karakter)", type: "text" },
              { name: "role", label: "Tugas", type: "select", options: ["verifikasi", "keuangan", "tes_fisik", "jaga_loket", "superadmin"] },
            ],
            values: { role: "verifikasi" },
            onSave: async (v) => {
              if (!/^[a-z0-9._-]{3,}$/.test(v.username)) throw new Error("Username minimal 3 huruf/angka, huruf kecil, tanpa spasi.");
              if (String(v.password).length < 8) throw new Error("Password minimal 8 karakter.");
              if (!v.nama || v.nama === "-") throw new Error("Isi nama petugas.");
              const tmp = supabase.createClient(APP_CONFIG.supabase.url, APP_CONFIG.supabase.anonKey, {
                auth: { persistSession: false, autoRefreshToken: false, storageKey: "spmb-tmp" },
              });
              const { data, error } = await tmp.auth.signUp({
                email: `${v.username}@${domain}`,
                password: String(v.password),
                options: { data: { nama_lengkap: v.nama } },
              });
              if (error) throw new Error(/already/i.test(error.message) ? "Username sudah dipakai." : error.message);
              await tmp.auth.signOut().catch(() => {});
              const { error: e2, data: upd } = await db.from("profiles").update({ role: v.role, nama_lengkap: v.nama }).eq("id", data.user.id).select("id");
              if (e2 || !upd || !upd.length) throw new Error("Akun dibuat, tapi peran gagal diatur. Atur peran dari daftar di bawah.");
              AdminUI.toast(`Petugas ${v.nama} ditambahkan.`);
              AdminAuth.catat({ aksi: "Tambah petugas", modul: "Superadmin", sasaran: `${v.nama} (${v.username})`, detail: { keterangan: `Tugas: ${AdminAuth.ROLE_LABEL[v.role] || v.role}` } });
              loadPetugas();
            },
          })
        );

        /* ---------- reset password ---------- */
        document.getElementById("resetForm").addEventListener("submit", async (e) => {
          e.preventDefault();
          const info = document.getElementById("resetInfo");
          const siapa = document.getElementById("resetSiapa").value.trim().toLowerCase();
          const pw = document.getElementById("resetPw").value;
          const show = (msg, good) => {
            info.className = `mt-3 rounded-2xl p-3 text-[15px] font-semibold ${good ? "bg-ok-50 text-ok-700" : "bg-red-50 text-red-700"}`;
            info.textContent = msg;
          };
          if (!siapa || pw.length < 8) return show("Isi NISN/username dan password baru minimal 8 karakter.", false);
          const email = siapa.includes("@") ? siapa : /^\d+$/.test(siapa) ? `${siapa}@${APP_CONFIG.emailDomain.siswa}` : `${siapa}@${domain}`;
          const { error } = await db.rpc("reset_password", { target_email: email, new_password: pw });
          if (error) {
            show(
              /not found|tidak ditemukan/i.test(error.message)
                ? `Akun ${email.split("@")[0]} tidak ditemukan. Periksa lagi NISN/username.`
                : `Gagal mereset: ${error.message}. Pastikan file 01-admin-setup.sql sudah dijalankan di Supabase, atau hubungi pengelola teknis.`,
              false
            );
          } else {
            AdminAuth.catat({ aksi: "Reset password", modul: "Superadmin", sasaran: email.split("@")[0] });
            show(`Password ${email.split("@")[0]} sudah diganti. Beritahukan password baru secara langsung.`, true);
            document.getElementById("resetPw").value = "";
          }
        });

        /* ---------- riwayat aktivitas (tabel "riwayat", supabase/04-riwayat.sql) ---------- */
        const RW_PER_MUAT = 100;
        let rwBaris = [];
        let rwHabis = false;
        const rwWaktu = (iso) =>
          new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
        const RW_WARNA = (aksi) =>
          /^Masuk$/.test(aksi) ? "#16A34A" : /^Keluar/.test(aksi) ? "#A1A1AA" : /Reset|peran|pengaturan|petugas/i.test(aksi) ? "#EC4899"
            : /Ubah data|nomor/i.test(aksi) ? "#0284C7" : "#D97706";
        function rwTerfilter() {
          const q = document.getElementById("rwCari").value.trim().toLowerCase();
          const pt = document.getElementById("rwPetugas").value;
          const ak = document.getElementById("rwAksi").value;
          return rwBaris.filter((r) => {
            if (pt && r.pelaku_nama !== pt) return false;
            if (ak && r.aksi !== ak) return false;
            if (!q) return true;
            return [r.pelaku_nama, r.aksi, r.modul, r.sasaran, AdminUI.teksDetailRiwayat(r.detail)].join(" ").toLowerCase().includes(q);
          });
        }
        function rwIsiPilihan(id, nilai, semua) {
          const sel = document.getElementById(id);
          const pilih = sel.value;
          sel.innerHTML = `<option value="">${semua}</option>` + [...new Set(nilai.filter(Boolean))].sort().map((v) => `<option>${esc(v)}</option>`).join("");
          sel.value = pilih;
        }
        function renderRiwayat() {
          const rows = rwTerfilter();
          const wadah = document.getElementById("rwDaftar");
          document.getElementById("rwJumlah").textContent = `${rows.length} dari ${rwBaris.length} aktivitas dimuat${rwHabis ? "" : " (terbaru dulu)"}`;
          document.getElementById("rwLagi").classList.toggle("hidden", rwHabis);
          if (!rows.length) {
            wadah.innerHTML = `<div class="rounded-lg border border-dashed border-hairline p-8 text-center text-[15px] text-ink-500">${rwBaris.length ? "Tidak ada aktivitas yang cocok." : "Belum ada aktivitas tercatat."}</div>`;
            return;
          }
          const detailHtml = (r) => {
            const d = r.detail || {};
            if (Array.isArray(d.perubahan) && d.perubahan.length)
              return `<ul class="space-y-0.5">${d.perubahan.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
            return esc(d.keterangan || "");
          };
          const petugas = (r) => `<span class="block font-medium">${esc(r.pelaku_nama || "–")}</span><span class="block text-[12.5px] text-ink-500">${esc(AdminAuth.ROLE_LABEL[r.peran] || r.peran || "")}</span>`;
          const aksi = (r) => `<span class="inline-flex items-center gap-1.5 whitespace-nowrap"><span class="h-2 w-2 shrink-0 rounded-full" style="background:${RW_WARNA(r.aksi)}" aria-hidden="true"></span>${esc(r.aksi)}</span>${r.modul ? `<span class="block text-[12.5px] text-ink-500">${esc(r.modul)}</span>` : ""}`;
          wadah.innerHTML = `
            <div class="hidden overflow-auto rounded-lg border border-hairline bg-white md:block">
              <table class="w-full border-separate border-spacing-0 text-left text-[14px] leading-snug">
                <thead class="text-[12.5px] text-ink-500"><tr>
                  ${["Waktu (WIB)", "Petugas", "Aktivitas", "Pendaftar / sasaran", "Detail"].map((h) => `<th scope="col" class="sticky top-0 border-b border-hairline bg-brand-50 px-4 py-3 font-medium whitespace-nowrap">${h}</th>`).join("")}
                </tr></thead>
                <tbody>${rows
                  .map(
                    (r) => `<tr class="bg-white align-top even:bg-sand" ${rwBaru.has(r.id) ? "data-rw-baru" : ""}>
                      <td class="border-b border-hairline px-4 py-2.5 font-mono text-[12.5px] whitespace-nowrap text-ink-600">${esc(rwWaktu(r.waktu))}</td>
                      <td class="border-b border-hairline px-4 py-2.5">${petugas(r)}</td>
                      <td class="border-b border-hairline px-4 py-2.5">${aksi(r)}</td>
                      <td class="border-b border-hairline px-4 py-2.5">${esc(r.sasaran || "–")}</td>
                      <td class="min-w-[220px] border-b border-hairline px-4 py-2.5 text-ink-600">${detailHtml(r)}</td>
                    </tr>`
                  )
                  .join("")}</tbody>
              </table>
            </div>
            <div class="divide-y divide-hairline rounded-lg border border-hairline bg-white md:hidden">
              ${rows
                .map(
                  (r) => `<article class="p-4 text-[14px]" ${rwBaru.has(r.id) ? "data-rw-baru" : ""}>
                    <div class="flex items-start justify-between gap-3"><div class="min-w-0">${aksi(r)}</div><span class="shrink-0 font-mono text-[12px] text-ink-500">${esc(rwWaktu(r.waktu))}</span></div>
                    <div class="mt-2">${petugas(r)}</div>
                    ${r.sasaran ? `<p class="mt-1.5">${esc(r.sasaran)}</p>` : ""}
                    ${r.detail ? `<div class="mt-1 text-ink-600">${detailHtml(r)}</div>` : ""}
                  </article>`
                )
                .join("")}
            </div>`;
          // sorot sebentar aktivitas yang baru masuk
          wadah.querySelectorAll("[data-rw-baru]").forEach((el) =>
            el.animate && el.animate([{ backgroundColor: "rgb(252 231 243)" }, { backgroundColor: "rgb(252 231 243)", offset: 0.5 }, { backgroundColor: "transparent" }], { duration: 3000, easing: "ease-out" })
          );
          rwBaru.clear();
        }

        /* --- langsung (realtime): aktivitas baru muncul sendiri tanpa muat ulang --- */
        const rwBaru = new Set();
        let rwSaluran = null;
        let rwStatus = "";
        let rwTimer = null;
        let rwLepas = null;
        function rwTampilStatus(status) {
          rwStatus = status;
          const wadah = document.getElementById("rwLangsung");
          if (!wadah) return;
          const nyala = status === "SUBSCRIBED";
          const warna = nyala ? "#16A34A" : status === "MENGHUBUNGKAN" ? "#A1A1AA" : "#D97706";
          wadah.querySelector("[data-rw-titik]").style.background = warna;
          const denyut = wadah.querySelector("[data-rw-denyut]");
          denyut.style.background = warna;
          denyut.classList.toggle("animate-ping", nyala);
          wadah.querySelector("[data-rw-teks]").textContent = nyala ? "Langsung — aktivitas baru muncul otomatis" : status === "MENGHUBUNGKAN" ? "Menghubungkan…" : "Diperbarui otomatis tiap 20 detik";
        }
        function rwTambah(rows) {
          const ada = new Set(rwBaris.map((r) => r.id));
          const baru = (rows || []).filter((r) => r && !ada.has(r.id));
          if (!baru.length) return;
          baru.forEach((r) => rwBaru.add(r.id));
          rwBaris = baru.concat(rwBaris).sort((a, b) => (a.waktu < b.waktu ? 1 : a.waktu > b.waktu ? -1 : b.id - a.id));
          rwIsiPilihan("rwPetugas", rwBaris.map((r) => r.pelaku_nama), "Semua petugas");
          rwIsiPilihan("rwAksi", rwBaris.map((r) => r.aksi), "Semua aktivitas");
          renderRiwayat();
        }
        async function rwCekBaru() {
          if (document.visibilityState !== "visible" || !rwBaris.length) return;
          const { data, error } = await db
            .from("riwayat")
            .select("id,waktu,pelaku_nama,peran,aksi,modul,sasaran,detail")
            .gt("id", Math.max(...rwBaris.map((r) => r.id)))
            .order("id", { ascending: false })
            .limit(50);
          if (!error) rwTambah(data);
        }
        function rwMulaiLangsung() {
          if (rwSaluran || rwTimer) return;
          rwTampilStatus("MENGHUBUNGKAN");
          try {
            rwSaluran = db
              .channel("riwayat-langsung")
              .on("postgres_changes", { event: "INSERT", schema: "public", table: "riwayat" }, (p) => rwTambah([p.new]))
              .subscribe((status) => rwTampilStatus(status));
          } catch {
            rwTampilStatus("CADANGAN");
          }
          // cadangan: tetap cek berkala (realtime bisa "terhubung" tapi tabel belum terdaftar di Supabase)
          rwTimer = setInterval(rwCekBaru, 20000);
          setTimeout(() => rwStatus !== "SUBSCRIBED" && rwTampilStatus("CADANGAN"), 8000);
          rwLepas = AdminUI.daftarPengamat({ stop: rwBerhentiLangsung });
        }
        function rwBerhentiLangsung() {
          if (rwSaluran) db.removeChannel(rwSaluran).catch(() => {});
          rwSaluran = null;
          clearInterval(rwTimer);
          rwTimer = null;
          if (rwLepas) rwLepas();
          rwLepas = null;
        }

        async function loadRiwayat(dariAwal) {
          const wadah = document.getElementById("rwDaftar");
          const tombolLagi = document.getElementById("rwLagi");
          if (dariAwal) {
            rwBaris = [];
            rwHabis = false;
          }
          tombolLagi.disabled = true;
          const { data, error } = await db
            .from("riwayat")
            .select("id,waktu,pelaku_nama,peran,aksi,modul,sasaran,detail")
            .order("waktu", { ascending: false })
            .order("id", { ascending: false })
            .range(rwBaris.length, rwBaris.length + RW_PER_MUAT - 1);
          tombolLagi.disabled = false;
          if (error) {
            document.getElementById("rwJumlah").textContent = "";
            tombolLagi.classList.add("hidden");
            wadah.innerHTML = `<p class="rounded-lg bg-red-50 p-4 text-[15px] text-red-700">${
              /riwayat|schema cache|does not exist|42P01|PGRST2/i.test(error.message + " " + (error.code || ""))
                ? "Tabel riwayat belum dibuat. Jalankan supabase/04-riwayat.sql di Supabase (SQL Editor → New query → Run), lalu muat ulang halaman ini."
                : "Gagal memuat riwayat: " + esc(error.message)
            }</p>`;
            return;
          }
          rwBaris = rwBaris.concat(data || []);
          rwHabis = !data || data.length < RW_PER_MUAT;
          rwMulaiLangsung();
          rwIsiPilihan("rwPetugas", rwBaris.map((r) => r.pelaku_nama), "Semua petugas");
          rwIsiPilihan("rwAksi", rwBaris.map((r) => r.aksi), "Semua aktivitas");
          renderRiwayat();
        }
        ["rwCari", "rwPetugas", "rwAksi"].forEach((id) => document.getElementById(id).addEventListener("input", renderRiwayat));
        document.getElementById("rwLagi").addEventListener("click", () => loadRiwayat(false));

        /* ---------- sub-halaman (menu samping: Superadmin → …) ---------- */
        const INFO_SUB = {
          pengaturan: ["Pengaturan situs", "Buka/tutup pendaftaran SPMB dan atur pop-up promo di beranda."],
          rekap: ["Rekap & unduh data", "Ringkasan jumlah pendaftar dan unduhan data lengkap (bisa dibuka di Excel)."],
          petugas: ["Akun petugas", "Tambah petugas, ubah nama/password, dan atur tugas tiap akun."],
          reset: ["Reset password", "Untuk siswa (isi NISN) atau petugas (isi username) yang lupa password."],
          riwayat: ["Riwayat aktivitas", "Catatan siapa melakukan apa di panel admin. Hanya superadmin yang bisa melihat; catatan tidak bisa diubah atau dihapus."],
        };
        const MUAT = { pengaturan: () => loadPengaturan(), rekap: () => loadRekap(), petugas: () => loadPetugas(), riwayat: () => loadRiwayat(true) };
        const sudahDimuat = new Set();
        const pindahSub = (s) => {
          const id = INFO_SUB[s] ? s : "pengaturan";
          app.querySelectorAll("[data-sub]").forEach((el) => el.classList.toggle("hidden", el.dataset.sub !== id));
          document.getElementById("saJudul").textContent = INFO_SUB[id][0];
          document.getElementById("saDesk").textContent = INFO_SUB[id][1];
          document.title = `${INFO_SUB[id][0]} · Superadmin — Admin SPMB`;
          if (MUAT[id] && !sudahDimuat.has(id)) {
            sudahDimuat.add(id);
            MUAT[id]();
          } else if (id === "riwayat") {
            rwCekBaru();
            rwMulaiLangsung();
          }
          if (id !== "riwayat") rwBerhentiLangsung();
          rkAktif = id === "rekap";
          if (rkAktif) rkMulai();
          else rkBerhenti();
        };
        this.pindahSub = pindahSub;
        pindahSub(sub);
      },
    },
  };

  const SKELETON =
    '<div aria-hidden="true"><div class="skeleton h-7 w-56"></div><div class="skeleton mt-3 h-4 w-80 max-w-full"></div>' +
    '<div class="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">' + '<div class="skeleton h-16"></div>'.repeat(4) + "</div>" +
    '<div class="mt-8 space-y-2">' + '<div class="skeleton h-12"></div>'.repeat(6) + "</div></div>";

  async function start() {
    const profile = await root.AdminAuth.requireRole([]);
    root.AdminUI.renderShell(profile, "dashboard");
    const app = document.getElementById("app");
    let token = 0;

    let modulAktif = null;
    async function go() {
      const id = root.AdminAuth.routeFromHash(root.location.hash);
      const sub = root.AdminAuth.subFromHash(root.location.hash);
      const mod = MODULES[id];
      const daftarSub = (root.AdminAuth.MODULES.find((m) => m.id === id) || {}).sub || [];
      const subJudul = sub && (daftarSub.find((x) => x.id === sub) || {}).title;
      root.AdminUI.setActiveNav(id, subJudul ? `${mod.title} · ${subJudul}` : mod.title, sub);
      root.scrollTo({ top: 0 });
      // pindah sub-menu di modul yang sama: cukup ganti tampilan, data tidak dimuat ulang
      if (sub && modulAktif === id && typeof mod.pindahSub === "function" && app.querySelector("[data-sub]")) {
        mod.pindahSub(sub);
        return;
      }
      modulAktif = id;
      const my = ++token;
      root.AdminUI.stopAllWatchers();
      document.querySelectorAll("[data-admin-overlay]").forEach((el) => el.remove());
      document.title = `${mod.title} — Admin SPMB`;
      if (!root.AdminAuth.canOpen(profile.role, mod.roles)) {
        app.innerHTML = `<div class="rounded-lg border border-dashed border-hairline p-10 text-center">
          <p class="text-[17px] font-semibold">Anda tidak punya akses ke modul ini</p>
          <p class="mt-1 text-[15px] text-ink-600">Pilih modul sesuai tugas Anda di menu.</p>
          <a href="#dashboard" class="mt-5 inline-flex rounded-full bg-ink-900 px-5 py-2.5 text-[14px] font-medium text-white">Ke Dashboard</a></div>`;
        return;
      }
      app.innerHTML = SKELETON;
      try {
        await mod.mount(app, profile, sub);
      } catch (e) {
        if (my === token) app.innerHTML = `<p class="bg-red-50 p-4 text-[15px] font-medium text-red-700">${root.Sheetson.escapeHtml(e.message)}</p>`;
      }
    }
    root.addEventListener("hashchange", go);
    go();
  }

  root.AdminModules = { MODULES, start };
  document.addEventListener("DOMContentLoaded", start);
})(window);
