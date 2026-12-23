/* ============================================================
   siswa.js — halaman "Lengkapi Berkas": siswa login (NISN + password),
   melihat status, dan mengunggah berkas tambahan.
   Membutuhkan: APP_CONFIG, Sheetson, supabase-js.
   ============================================================ */
(function (root) {
  const SHEET = "Verifikasi_Berkas";
  const MAX_SIZE = 5 * 1024 * 1024;
  const ALLOWED_EXT = ["pdf", "jpg", "jpeg", "png"];

  /* ---------- fungsi murni (dites) ---------- */
  function appendLine(old, add) {
    const s = String(old ?? "").trim();
    return s === "" || s === "-" ? add : `${s}\n${add}`;
  }
  function findMyRow(rows, nisn) {
    const n = root.Sheetson.normNisn(nisn);
    return rows.find((r) => root.Sheetson.normNisn(r.nisn) === n) || null;
  }
  const nisnFromEmail = (email) => String(email || "").split("@")[0];

  // Warna badge status: ok (hijau) | bad (merah) | info (biru) | wait (kuning)
  function nadaStatus(text) {
    const t = String(text || "");
    if (/Mengundurkan/i.test(t)) return "info";
    if (/Ditolak|Gagal|Tidak Lulus/i.test(t)) return "bad";
    if (/Diterima|Terverifikasi|Sudah|Lunas|Lulus/i.test(t)) return "ok";
    if (/Diverifikasi/i.test(t)) return "info";
    return "wait";
  }

  // Status berkas yang dilihat siswa: keputusan panitia (Terverifikasi/Ditolak) didahulukan,
  // selain itu dihitung dari berkas yang sudah terunggah per jenis.
  function statusBerkasTampil(row) {
    const b = String((row && row.statusBerkas) || "").trim();
    if (/Terverifikasi|Ditolak/i.test(b)) return b;
    return root.Sheetson.statusBerkasDari(row);
  }

  // Empat langkah pendaftaran untuk ditampilkan ke siswa.
  // state: done (selesai) | now (sedang berjalan) | todo (belum) | bad (perlu tindakan / tidak lolos)
  function langkahSiswa(row) {
    const b = String((row && row.statusBerkas) || "").trim();
    const s = String((row && row.statusPendaftaran) || "").trim() || "Pending";
    const berkas = /Terverifikasi/i.test(b)
      ? ["done", "Diterima panitia"]
      : /Sudah/i.test(b)
        ? ["done", "Menunggu diperiksa"]
        : /Sebagian/i.test(b)
          ? ["now", "Lengkapi berkas yang kurang"]
        : /Gagal/i.test(b)
          ? ["bad", "Gagal terunggah, unggah ulang"]
          : /Ditolak/i.test(b)
            ? ["bad", "Ditolak, unggah ulang"]
            : ["now", "Unggah ijazah/SKL, KK, akte, hasil TKA, pas foto"];
    const mundur = /^Mengundurkan Diri$/i.test(s);
    const sudahDiperiksa = /^(Diverifikasi|Diterima|Ditolak)$/i.test(s);
    const verif = mundur
      ? ["todo", "Dihentikan"]
      : sudahDiperiksa
        ? ["done", "Data sudah dicek"]
        : [berkas[0] === "done" ? "now" : "todo", "Menunggu panitia"];
    const hasil = mundur
      ? ["bad", "Mengundurkan diri"]
      : /^Diterima$/i.test(s)
      ? ["done", "Selamat, kamu diterima!"]
      : /^Ditolak$/i.test(s)
        ? ["bad", "Belum diterima"]
        : [/^Diverifikasi$/i.test(s) ? "now" : "todo", "Diumumkan panitia"];
    return [
      { label: "Terdaftar", state: "done", ket: "Nomor sudah terbit" },
      { label: "Berkas", state: berkas[0], ket: berkas[1] },
      { label: "Verifikasi", state: verif[0], ket: verif[1] },
      { label: "Hasil", state: hasil[0], ket: hasil[1] },
    ];
  }

  // Rincian proses yang boleh dilihat siswa (transparansi): pembayaran, voucher, tes fisik, seragam.
  // Catatan internal petugas (catatanBendahara, catatanTesFisik, riwayat penyakit, tato) sengaja TIDAK ditampilkan.
  // Hasil tes fisik baru tampil setelah hasil diumumkan; sebelumnya hanya "sudah dites".
  // Mengembalikan [{ label, nilai, nada? }]; kosong bila datanya belum terbaca.
  const ada = (v) => v !== undefined && v !== null && String(v).trim() !== "" && String(v).trim() !== "-";
  const rupiahTeks = (v) => (Number(v) > 0 ? "Rp " + Number(v).toLocaleString("id-ID") : "");
  function rincianProses(uang, fisik, hasilDiumumkan, mundur) {
    const out = [];
    if (uang) {
      out.push({ label: "Pembayaran biaya pendaftaran", nilai: ada(uang.statusBiayaDaftar) ? uang.statusBiayaDaftar : "Belum Bayar" });
      if (/^Dicicil$/i.test(uang.statusBiayaDaftar || "") && rupiahTeks(uang.nominalBayar)) out.push({ label: "Sudah dibayar", nilai: rupiahTeks(uang.nominalBayar), polos: true });
      const sisa = !mundur && root.Pembayaran ? root.Pembayaran.sisa(uang) : 0;
      if (sisa > 0) out.push({ label: "Sisa tagihan", nilai: rupiahTeks(sisa), polos: true });
      if (ada(uang.metodePembayaran) && /Lunas/i.test(uang.statusBiayaDaftar || "")) out.push({ label: "Metode pembayaran", nilai: uang.metodePembayaran, polos: true });
      if (ada(uang.kodeVoucher) && uang.statusVoucher !== "Tidak Ada") {
        out.push({ label: `Voucher ${uang.kodeVoucher}`, nilai: ada(uang.statusVoucher) ? uang.statusVoucher : "Pending" });
        if (rupiahTeks(uang.potonganBiaya)) out.push({ label: "Potongan biaya", nilai: rupiahTeks(uang.potonganBiaya), polos: true });
      }
    }
    if (fisik) {
      const hasil = ada(fisik.statusTesFisik) ? fisik.statusTesFisik : "Belum Tes";
      const sudah = !/^Belum/i.test(hasil);
      out.push(
        sudah && hasilDiumumkan === false
          ? { label: "Tes fisik", nilai: "Sudah dites (hasil menunggu pengumuman)", nada: "info" }
          : { label: "Tes fisik", nilai: hasil },
      );
      if (Number(fisik.tinggiBadan) > 0 || Number(fisik.beratBadan) > 0)
        out.push({ label: "Tinggi / berat badan", nilai: `${Number(fisik.tinggiBadan) > 0 ? fisik.tinggiBadan + " cm" : "-"} / ${Number(fisik.beratBadan) > 0 ? fisik.beratBadan + " kg" : "-"}`, polos: true });
      if (ada(fisik.ukuranSeragam)) out.push({ label: "Ukuran seragam", nilai: fisik.ukuranSeragam, polos: true });
    }
    return out;
  }

  /* ---------- pengunduran diri (fungsi murni, dites) ---------- */
  const STATUS_MUNDUR = "Mengundurkan Diri";
  // Boleh mundur selama belum Ditolak / belum mundur (kosong, "-", Pending, Diverifikasi, Diterima)
  function bisaMundur(status) {
    const s = String(status == null ? "" : status).trim();
    return s === "" || s === "-" || /^(Pending|Diverifikasi|Diterima)$/i.test(s);
  }
  // Baris yang ditambahkan ke kolom catatan agar petugas melihat siapa/kapan/mengapa
  function catatanMundur(alasan, waktuTeks) {
    const a = String(alasan == null ? "" : alasan).replace(/\s+/g, " ").trim().slice(0, 200);
    return `Pengunduran diri oleh siswa (${waktuTeks})${a ? ": " + a : ""}`;
  }
  // Baris catatan sistem itu tidak ditampilkan lagi ke siswa sebagai "Catatan panitia"
  function catatanUntukSiswa(catatan) {
    return String(catatan == null ? "" : catatan)
      .split(/\r?\n/)
      .filter((l) => !/^Pengunduran diri oleh siswa/.test(l.trim()))
      .join("\n")
      .trim();
  }

  // Sidik jari data akun: berubah bila ada yang berubah di sheet (dipakai pembaruan otomatis)
  const tandaPerubahan = (row, uang, fisik, statusSiswa) => JSON.stringify([row || null, uang || null, fisik || null, statusSiswa || ""]);
  // Pesan WhatsApp untuk mengajukan pengunduran diri (siswa tidak bisa mundur langsung di akun)
  function pesanMundur({ nisn, nama, no, alasan }) {
    const a = String(alasan == null ? "" : alasan).replace(/\s+/g, " ").trim().slice(0, 200);
    return `Halo panitia SPMB, saya ingin mengundurkan diri dari pendaftaran.\n\nNama: ${nama}\nNo. Pendaftaran: ${no}\nNISN: ${nisn}${a ? `\nAlasan: ${a}` : ""}\n\nMohon diproses. Terima kasih.`;
  }

  // Satu hal yang paling perlu dikerjakan siswa sekarang: { target: id kotak, judul, teks } atau null
  function tindakanBerikut(row, uang) {
    if (!row || /^Mengundurkan Diri$/i.test(String(row.statusPendaftaran || "").trim())) return null;
    const kurang = root.Sheetson.kurangBerkas(row);
    if (kurang.length) return { target: "uploadBox", judul: "Lengkapi berkas kamu", teks: `Yang belum diunggah: ${kurang.join(", ")}. Boleh sebagian dulu, sisanya menyusul kapan saja.` };
    const P = root.Pembayaran;
    if (!uang || !P || P.lunas(uang)) return null;
    const metode = String(uang.metodePembayaran || "").trim();
    if (!/^(Tunai|Transfer)$/i.test(metode)) return { target: "bayarBox", judul: "Pilih cara pembayaran", teks: "Pilih Tunai di sekolah atau Transfer bank untuk biaya pendaftaran." };
    if (/^Transfer$/i.test(metode) && P.transferDibuka(row.statusPendaftaran)) {
      const st = P.statusBukti(uang);
      if (st === "Belum ada") return { target: "bayarBox", judul: "Transfer lalu unggah bukti transfer", teks: "Transfer ke rekening sekolah, lalu unggah bukti transfernya." };
      if (st === "Ditolak") return { target: "bayarBox", judul: "Unggah ulang bukti transfer", teks: "Bukti sebelumnya ditolak keuangan. Lihat alasannya, lalu unggah bukti yang benar." };
    }
    return null;
  }

  root.Siswa = { tindakanBerikut, tandaPerubahan, pesanMundur, statusBerkasTampil, rincianProses, appendLine, findMyRow, nisnFromEmail, nadaStatus, langkahSiswa, STATUS_MUNDUR, bisaMundur, catatanMundur, catatanUntukSiswa };
  if (typeof document === "undefined") return;

  /* ---------- halaman ---------- */
  const esc = (s) => root.Sheetson.escapeHtml(s);
  const $ = (id) => document.getElementById(id);
  let client = null;
  const db = () =>
    (client =
      client ||
      root.supabase.createClient(root.APP_CONFIG.supabase.url, root.APP_CONFIG.supabase.anonKey, {
        auth: { storageKey: "spmb-siswa" },
      }));

  function show(id) {
    ["memuatView", "loginView", "homeView"].forEach((v) => $(v) && $(v).classList.toggle("hidden", v !== id));
  }

  // Tampilan dibuat netral (hitam-abu); warna hanya pada titik kecil status
  const TITIK_NADA = { ok: "#16A34A", bad: "#DC2626", info: "#0284C7", wait: "#D97706" };
  const statusTeks = (text) =>
    `<span class="flex items-start gap-2 text-[15px] font-medium leading-snug"><span class="mt-[7px] h-2 w-2 shrink-0 rounded-full" style="background:${TITIK_NADA[nadaStatus(text)]}" aria-hidden="true"></span>${esc(text)}</span>`;
  const statusTeksNada = (text, nada) =>
    `<span class="flex items-start gap-2 text-[15px] font-medium leading-snug"><span class="mt-[7px] h-2 w-2 shrink-0 rounded-full" style="background:${TITIK_NADA[nada]}" aria-hidden="true"></span><span>${esc(text)}</span></span>`;
  const IKON_CENTANG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`;
  const IKON_BERKAS = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>`;
  const STATE_TEKS = { done: "selesai", now: "sedang berjalan", todo: "belum", bad: "perlu perhatian" };

  function langkahHtml(row) {
    const daftar = langkahSiswa(row);
    const bulat = (l, i) => {
      const dasar = "grid h-8 w-8 place-items-center rounded-full text-[13.5px]";
      if (l.state === "done") return `<span class="${dasar} bg-ink-900 text-cream">${IKON_CENTANG}</span>`;
      if (l.state === "bad") return `<span class="${dasar} bg-white font-bold text-red-600 shadow-[inset_0_0_0_2px_#DC2626]">!</span>`;
      if (l.state === "now") return `<span class="${dasar} bg-white font-semibold text-ink-900 shadow-[inset_0_0_0_2px_rgb(var(--ink-900))]">${i + 1}</span>`;
      return `<span class="${dasar} bg-white text-ink-500 shadow-[inset_0_0_0_1px_rgb(var(--hairline))]">${i + 1}</span>`;
    };
    return `<ol class="mt-5 grid grid-cols-4" aria-label="Tahapan pendaftaran">${daftar
      .map(
        (l, i) => `<li class="relative flex flex-col items-center text-center">
          ${i < daftar.length - 1 ? `<span class="absolute left-1/2 top-[15px] h-px w-full ${l.state === "done" ? "bg-ink-900" : "bg-hairline"}" aria-hidden="true"></span>` : ""}
          <span class="relative">${bulat(l, i)}</span>
          <span class="mt-2 text-[13px] font-medium sm:text-[14px] ${l.state === "todo" ? "text-ink-500" : ""}">${esc(l.label)}</span>
          <span class="mt-0.5 px-1 text-[11.5px] leading-snug sm:text-[12.5px] ${l.state === "bad" ? "text-red-700" : "text-ink-500"}">${esc(l.ket)}</span>
          <span class="sr-only">(${STATE_TEKS[l.state]})</span>
        </li>`,
      )
      .join("")}</ol>`;
  }
  function rincianHtml(rincian, diri) {
    const baris = (b) => `<div class="flex items-start justify-between gap-4 py-2.5"><dt class="text-[14px] text-ink-600">${esc(b.label)}</dt><dd class="text-right">${
      b.polos ? `<span class="text-[15px] font-medium">${esc(b.nilai)}</span>` : b.nada ? statusTeksNada(b.nilai, b.nada) : statusTeks(b.nilai)
    }</dd></div>`;
    const data = diri
      ? [
          ["Tanggal daftar", ada(diri.createdAt) ? diri.createdAt : ""],
          ["Jurusan pilihan 1", diri.jurusan1],
          ["Jurusan pilihan 2", diri.jurusan2],
          ["Asal sekolah", diri.asalSekolah],
        ].filter(([, v]) => ada(v))
      : [];
    if (!rincian.length && !data.length) return "";
    return `<div class="mt-3 border border-hairline bg-white p-5 sm:p-6" id="homeRincian">
        <h3 class="text-[16px] font-semibold">Rincian proses</h3>
        <p class="mt-0.5 text-[13px] text-ink-500">Semua yang sudah tercatat atas namamu, supaya jelas dan transparan.</p>
        ${rincian.length ? `<dl class="mt-3 divide-y divide-hairline border-t border-hairline">${rincian.map(baris).join("")}</dl>` : ""}
        ${data.length ? `<h4 class="mt-4 text-[13px] font-semibold uppercase tracking-wide text-ink-500">Data pendaftaran</h4><dl class="mt-1 divide-y divide-hairline border-t border-hairline">${data.map(([k, v]) => baris({ label: k, nilai: v, polos: true })).join("")}</dl>` : ""}
      </div>`;
  }
  // Label nama berkas di tombol unggah (sama seperti formulir pendaftaran)
  const ukuranTeks = (n) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
  function msg(el, text, good) {
    el.textContent = text;
    el.className = `mt-3 rounded-md p-3 text-[14.5px] font-medium ${good ? "bg-ok-50 text-ok-700" : "bg-red-50 text-red-700"}`;
  }

  let tandaTerakhir = "";
  let metodeTertunda = 0;
  async function loadHome(user, senyap) {
    // Pembaruan otomatis tidak boleh mengganggu siswa yang sedang mengunggah
    if (senyap && (metodeTertunda || document.querySelector("#bayarBox button[disabled], #uploadBox button[disabled]"))) return;
    if (!senyap) tandaTerakhir = "";
    show("homeView");
    const nisn = nisnFromEmail(user.email);
    $("homeNisn").textContent = nisn;
    if (!senyap) {
      $("homeNama").textContent = "Halo";
      $("homeMeta").textContent = "";
    }
    if (!senyap) $("homeBody").innerHTML = `<div class="border border-hairline bg-white p-5 sm:p-6" aria-hidden="true"><div class="skeleton h-4 w-40"></div><div class="mt-5 grid grid-cols-4 gap-3"><div class="skeleton h-14"></div><div class="skeleton h-14"></div><div class="skeleton h-14"></div><div class="skeleton h-14"></div></div></div><span class="sr-only">Memuat data</span>`;
    let row = null;
    let statusSiswaSheet = "";
    let diriRow = null;
    try {
      row = findMyRow(await root.Sheetson.getRows(SHEET, senyap ? { fresh: true } : undefined), nisn);
      // Status "siswa resmi" ada di Data_Pendaftar (diisi bagian keuangan); gagal baca tidak menghalangi halaman
      try {
        const diri = findMyRow(await root.Sheetson.getRows("Data_Pendaftar", senyap ? { fresh: true } : undefined), nisn);
        diriRow = diri;
        statusSiswaSheet = diri ? diri.status_siswa || diri.statusSiswa || "" : ""; // kolom Status_Siswa terbaca sebagai status_siswa
      } catch (_) {}
    } catch (e) {
      if (senyap) return; // jaringan putus sesaat: coba lagi di putaran berikutnya
      $("homeBody").innerHTML = `<p class="bg-red-50 p-4 text-[15px] font-medium text-red-700">${esc(e.message)}. Periksa internet lalu muat ulang.</p>`;
      return;
    }
    if (!row) {
      $("homeBody").innerHTML = `<p class="border border-hairline bg-white p-4 text-[15px] text-ink-600">Data pendaftaranmu belum terbaca. Tunggu beberapa menit lalu muat ulang. Kalau tetap tidak muncul, hubungi panitia.</p>`;
      $("uploadBox").classList.add("hidden");
      $("diriBox").classList.add("hidden");
      $("undurBox").classList.add("hidden");
      return;
    }
    const sudahMundur = /^Mengundurkan Diri$/i.test(String(row.statusPendaftaran || "").trim());
    $("uploadBox").classList.toggle("hidden", sudahMundur);
    $("undurBox").classList.toggle("hidden", !bisaMundur(row.statusPendaftaran));
    $("undurWa").href = root.Pengaturan
      ? root.Pengaturan.waTautan(pesanMundur({ nisn, nama: String(row.namaLengkap || "-").trim(), no: row.noPendaftaran || "-" }))
      : "https://wa.me/628823212784";
    $("bantuanBtn").href = root.Pengaturan
      ? root.Pengaturan.waTautan(`Halo panitia SPMB, saya butuh bantuan untuk akun pendaftaran.\n\nNama: ${String(row.namaLengkap || "-").trim()}\nNo. Pendaftaran: ${row.noPendaftaran || "-"}\nNISN: ${nisn}\n\nPertanyaan saya: `)
      : "https://wa.me/628823212784";
    // Sebelum hasil diumumkan panitia, Diterima/Ditolak tampil sebagai "Diverifikasi" (menunggu pengumuman)
    const pengaturan = root.Pengaturan ? await root.Pengaturan.ambil() : null;
    // Pembayaran & tes fisik (sheet divisi lain) dicari lewat nomor pendaftaran; gagal baca tidak menghalangi halaman
    const cariNomor = async (sheet) => {
      try {
        return (await root.Sheetson.getRows(sheet, senyap ? { fresh: true } : undefined)).find((r) => String(r.noPendaftaran || "").trim() === String(row.noPendaftaran || "").trim()) || null;
      } catch (_) {
        return null;
      }
    };
    const [uangRow, fisikRow] = await Promise.all([cariNomor("Keuangan_Voucher"), cariNomor("Tes_Fisik_Seragam")]);
    const tanda = tandaPerubahan(row, uangRow, fisikRow, statusSiswaSheet);
    $("homeUpdate").textContent = `Diperbarui otomatis · ${new Date().toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" }).replace(":", ".")} WIB`;
    if (senyap && tanda === tandaTerakhir) return;
    // Data berubah saat siswa sedang mengunggah: tunda ke putaran berikutnya
    if (senyap && (metodeTertunda || document.querySelector("#bayarBox button[disabled], #uploadBox button[disabled]"))) return;
    tandaTerakhir = tanda;
    const rincian = rincianProses(uangRow, fisikRow, pengaturan ? pengaturan.hasilDiumumkan : undefined, /^Mengundurkan Diri$/i.test(String(row.statusPendaftaran || "").trim()));
    const dilihat = { ...(root.Pengaturan ? { ...row, statusPendaftaran: root.Pengaturan.statusTampil(row.statusPendaftaran) } : row), statusBerkas: statusBerkasTampil(row) };
    const catatan = row.catatanAdmin && row.catatanAdmin !== "-" && !/^Berkas gagal diunggah otomatis/.test(row.catatanAdmin) ? catatanUntukSiswa(row.catatanAdmin) : "";
    const nama = String(row.namaLengkap || "").trim();
    $("homeNama").textContent = nama && nama !== "-" ? `Halo, ${nama}` : "Halo";
    $("homeMeta").textContent = `${row.noPendaftaran || "-"} · ${row.jurusan1 || "-"}`;
    const statusDaftar = dilihat.statusPendaftaran && dilihat.statusPendaftaran !== "-" ? dilihat.statusPendaftaran : "Pending";
    const statusBerkas = statusBerkasTampil(row);
    const ss = root.Pengaturan ? root.Pengaturan.statusSiswaTampil(statusSiswaSheet, row.statusPendaftaran) : { tampil: false };
    $("homeBody").innerHTML = `
      <div class="border border-hairline bg-white p-5 sm:p-6">
        <h3 class="text-[16px] font-semibold">Tahapan pendaftaran</h3>
        ${langkahHtml(dilihat)}
        <dl class="mt-5 grid grid-cols-2 gap-4 border-t border-hairline pt-4">
          <div><dt class="text-[12.5px] text-ink-500">Status pendaftaran</dt><dd class="mt-1">${statusTeks(statusDaftar)}</dd></div>
          <div><dt class="text-[12.5px] text-ink-500">Status berkas</dt><dd class="mt-1">${statusTeks(statusBerkas)}</dd></div>
          ${ss.tampil ? `<div class="col-span-2"><dt class="text-[12.5px] text-ink-500">Status siswa</dt><dd class="mt-1" id="homeStatusSiswa">${statusTeks(ss.teks)}</dd></div>` : ""}
        </dl>
      </div>
      ${rincianHtml(rincian, diriRow)}
      ${
        catatan
          ? `<div class="mt-3 border border-hairline border-l-2 border-l-ink-900 bg-white p-4 sm:px-6"><p class="text-[12.5px] text-ink-500">Catatan panitia</p><p class="mt-1 whitespace-pre-line text-[15px]">${esc(catatan)}</p></div>`
          : ""
      }
      ${
        sudahMundur
          ? `<div class="mt-3 border border-hairline border-l-2 border-l-sky-600 bg-white p-4 sm:px-6"><p class="text-[15px] font-semibold">Kamu telah mengundurkan diri</p><p class="mt-1 text-[14.5px] text-ink-600">Kursimu dilepas untuk calon siswa lain. Bila ini keliru atau kamu ingin mendaftar kembali, <a href="${esc(root.Pengaturan ? root.Pengaturan.waTautan("Halo panitia SPMB, saya ingin menanyakan pengunduran diri akun NISN " + nisn) : "https://wa.me/628823212784")}" target="_blank" rel="noopener" class="font-medium text-ink-900 underline">hubungi panitia lewat WhatsApp</a>.</p></div>`
          : ""
      }`;
    $("uploadBox").dataset.row = row.rowIndex;
    $("uploadBox")._row = row;
    isiDaftarBerkas(row, user);
    isiDataDiri(diriRow, row, user);
    if (uangRow && root.Pembayaran) uangRow._dibuka = root.Pembayaran.transferDibuka(row.statusPendaftaran);
    isiBayar(uangRow, user, sudahMundur);
    sorotTindakan(tindakanBerikut(row, uangRow), !senyap);
  }

  // Tandai satu bagian yang harus dikerjakan: spanduk emas di atas + kotak tujuan disorot.
  // Saat pertama kali masuk, halaman langsung digulir ke kotak itu.
  let sudahGulir = false;
  const SOROT = ["border-2", "!border-gold-500", "!bg-[#FFF6DB]", "shadow-[0_0_0_4px_rgba(242,181,58,.28)]"];
  function sorotTindakan(t, boleh) {
    ["uploadBox", "bayarBox"].forEach((id) => $(id).classList.remove(...SOROT));
    const box = $("tindakanBox");
    if (!t) {
      box.classList.add("hidden");
      box.innerHTML = "";
      return;
    }
    $(t.target).classList.add(...SOROT);
    box.classList.remove("hidden");
    box.innerHTML = `<div class="flex items-start gap-3 rounded-lg border-2 border-gold-500 bg-[#FDE9B0] p-4 text-[#3B2A00] sm:p-5">
        <span class="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#3B2A00] text-[15px] font-bold text-white" aria-hidden="true">!</span>
        <div class="min-w-0 flex-1">
          <p class="text-[12.5px] font-bold uppercase tracking-wide">Yang perlu kamu lakukan sekarang</p>
          <p class="mt-0.5 text-[17px] font-bold leading-snug">${esc(t.judul)}</p>
          <p class="mt-1 text-[14.5px] leading-snug">${esc(t.teks)}</p>
          <button type="button" data-ke-tindakan class="mt-3 w-full rounded-full bg-[#3B2A00] px-5 py-3 text-[14.5px] font-semibold text-white hover:opacity-90 sm:w-auto sm:py-2.5">Kerjakan sekarang ↓</button>
        </div>
      </div>`;
    const gulir = () => $(t.target).scrollIntoView({ behavior: "smooth", block: "start" });
    box.querySelector("[data-ke-tindakan]").addEventListener("click", gulir);
    if (boleh && !sudahGulir) {
      sudahGulir = true;
      setTimeout(gulir, 350);
    }
  }

  /* ---------- pembayaran: tunai / transfer + bukti transfer ---------- */
  const waktuSekarang = () => new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) + " WIB";
  const KOTAK_STATUS = {
    "Menunggu verifikasi": ["bg-warn-50 text-warn-700", "Bukti transfer diterima. Bagian keuangan sedang memeriksa keasliannya."],
    Terverifikasi: ["bg-ok-50 text-ok-700", "Bukti transfermu sudah diverifikasi bagian keuangan."],
    Ditolak: ["bg-red-50 text-red-700", "Bukti transfer belum bisa diterima."],
  };
  function isiBayar(uang, user, mundur) {
    const box = $("bayarBox");
    if (!uang || mundur || !root.Pembayaran) return box.classList.add("hidden");
    box.classList.remove("hidden");
    const P = root.Pembayaran;
    const isi = $("bayarIsi");
    if (P.lunas(uang)) {
      isi.innerHTML = `<p class="flex items-center gap-2 rounded-md bg-ok-50 p-3 text-[15px] font-semibold text-ok-700"><span aria-hidden="true">${IKON_CENTANG}</span>Pembayaran biaya pendaftaran sudah lunas. Terima kasih.</p>`;
      return;
    }
    const metode = /^(Tunai|Transfer)$/i.test(String(uang.metodePembayaran || "").trim()) ? String(uang.metodePembayaran).trim() : "";
    const tombolMetode = P.METODE.map((m) => `<button type="button" data-metode="${m}" aria-pressed="${metode === m}" class="rounded-full px-3 py-3 text-[14.5px] font-semibold transition-colors active:scale-[.98] sm:px-5 sm:py-2.5 ${metode === m ? "bg-ink-900 text-white" : "shadow-[inset_0_0_0_1px_rgb(var(--garis-tombol))] hover:bg-sand"}">${m === "Tunai" ? "Tunai di sekolah" : "Transfer bank"}</button>`).join("");
    let isiMetode = `<p class="mt-3 text-[14.5px] text-ink-600">Pilih cara pembayaran. Kamu bisa mengubahnya sebelum lunas.</p>`;
    if (metode === "Tunai") {
      isiMetode = `<p class="mt-3 text-[14.5px] text-ink-600">Bayar langsung di sekolah (loket pendaftaran) pada jam layanan. Bawa bukti pendaftaran.</p>`;
    } else if (metode === "Transfer") {
      const rek = P.rekening(root.APP_CONFIG && root.APP_CONFIG.pembayaran);
      const rekHtml = rek.length
        ? rek.map((x, i) => `<div class="flex items-center justify-between gap-3 border border-hairline bg-sand px-4 py-3">
              <div class="min-w-0"><p class="text-[13px] text-ink-500">${esc(x.bank)} · a.n. ${esc(x.atasNama)}</p><p class="break-all font-mono text-[16px] font-semibold tracking-wide sm:text-[18px]">${esc(x.nomor)}</p></div>
              <button type="button" data-salin="${i}" class="shrink-0 rounded-full px-4 py-2.5 text-[14px] font-semibold shadow-[inset_0_0_0_1px_rgb(var(--garis-tombol))] hover:bg-white">Salin</button>
            </div>`).join("")
        : `<p class="bg-warn-50 p-3 text-[14.5px] text-warn-700">Nomor rekening sekolah belum dipasang di halaman ini. Hubungi panitia lewat <a href="${esc(root.Pengaturan ? root.Pengaturan.waTautan("Halo panitia SPMB, mohon info nomor rekening untuk transfer biaya pendaftaran. NISN " + nisnFromEmail(user.email)) : "https://wa.me/628823212784")}" target="_blank" rel="noopener" class="font-semibold underline">WhatsApp</a>.</p>`;
      const st = P.statusBukti(uang);
      const [kelas, teks] = KOTAK_STATUS[st] || [];
      const alasan = st === "Ditolak" && uang.catatanBukti && uang.catatanBukti !== "-" ? `<span class="mt-1 block font-normal">Alasan: ${esc(uang.catatanBukti)}. Silakan unggah bukti yang benar.</span>` : "";
      const lihat = P.adaUrl(uang.buktiTransfer) ? `<a href="${esc(uang.buktiTransfer)}" target="_blank" rel="noopener" class="text-[13.5px] text-ink-600 underline hover:text-ink-900">Lihat bukti yang diunggah ↗</a>` : "";
      const dibuka = uang._dibuka !== false;
      const langkah = P.langkahTransfer(uang, dibuka)
        .map((l, n) => {
          const k = l.status === "selesai" ? "bg-ok-700 text-white" : l.status === "sekarang" ? "bg-ink-900 text-white ring-4 ring-gold-500/40" : "bg-sand text-ink-500";
          return `<li class="flex gap-3 ${l.status === "tunggu" ? "opacity-60" : ""}"><span class="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-bold ${k}">${l.status === "selesai" ? IKON_CENTANG : n + 1}</span><span class="min-w-0"><span class="block text-[15px] font-semibold ${l.status === "sekarang" ? "text-ink-900" : ""}">${esc(l.judul)}${l.status === "sekarang" ? ` <span class="ml-1 rounded-full bg-gold-500/30 px-2 py-0.5 align-middle text-[11.5px] font-semibold">Sekarang</span>` : ""}</span><span class="block text-[13.5px] text-ink-600">${esc(l.ket)}</span></span></li>`;
        })
        .join("");
      isiMetode = `<ol class="mt-4 space-y-3">${langkah}</ol>
        ${dibuka ? `<div class="mt-4 space-y-2">${rekHtml}</div>` : `<p class="mt-4 rounded-md bg-warn-50 p-3 text-[14.5px] font-semibold text-warn-700">Transfer belum bisa dilakukan. Nomor rekening akan tampil setelah berkas kamu diverifikasi panitia. Mau bayar sekarang? Pilih Tunai di sekolah.</p>`}
        ${dibuka && kelas ? `<p class="mt-3 rounded-md p-3 text-[14.5px] font-semibold ${kelas}">${esc(teks)}${alasan}</p>` : ""}
        <div class="mt-3 flex flex-wrap items-center gap-3 border-t border-hairline pt-3 ${dibuka ? "" : "hidden"}">
          ${P.bolehUnggah(uang, dibuka) ? `<button type="button" data-bukti class="w-full rounded-full bg-ink-900 px-5 py-3 text-[14.5px] font-semibold text-white hover:opacity-90 disabled:opacity-60 sm:w-auto sm:py-2.5">${P.adaUrl(uang.buktiTransfer) ? "Ganti bukti transfer" : "Unggah bukti transfer"}</button>
            <input type="file" data-bukti-kamera accept="image/*" capture="environment" class="sr-only" tabindex="-1" aria-hidden="true" />
            <input type="file" data-bukti-file accept=".pdf, .jpg, .jpeg, .png" class="sr-only" tabindex="-1" aria-label="Bukti transfer" />` : ""}
          ${lihat}
        </div>`;
    }
    isi.innerHTML = `<div class="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">${tombolMetode}</div>${isiMetode}`;
    isi.querySelectorAll("[data-metode]").forEach((b) => b.addEventListener("click", () => ubahMetode(user, uang, b.dataset.metode)));
    isi.querySelectorAll("[data-salin]").forEach((b) =>
      b.addEventListener("click", async () => {
        const x = P.rekening(root.APP_CONFIG.pembayaran)[Number(b.dataset.salin)];
        try {
          await root.navigator.clipboard.writeText(String(x.nomor).replace(/[^\d]/g, ""));
          b.textContent = "Tersalin ✓";
        } catch (_) {
          b.textContent = "Salin manual";
        }
        setTimeout(() => (b.textContent = "Salin"), 2000);
      }),
    );
    const tombol = isi.querySelector("[data-bukti]");
    if (tombol) {
      const target = isi.querySelector("[data-bukti-file]");
      let proses = false;
      if (root.PilihBerkas) root.PilihBerkas.pasang({ tombol, kamera: isi.querySelector("[data-bukti-kamera]"), target, saatProses: (on) => { proses = on; tombol.disabled = on; } });
      else tombol.addEventListener("click", () => target.click());
      target.addEventListener("change", () => {
        const f = target.files && target.files[0];
        if (f && !proses) unggahBukti(user, uang, f, tombol);
      });
    }
  }

  // Pindah metode langsung terasa (tampilan diubah dulu, simpan di latar belakang; gagal = dikembalikan)
  let antrianMetode = Promise.resolve();
  function ubahMetode(user, uang, metode) {
    const info = $("bayarMsg");
    const lama = uang.metodePembayaran;
    if (lama === metode) return;
    uang.metodePembayaran = metode;
    info.className = "hidden";
    isiBayar(uang, user, false);
    metodeTertunda++;
    antrianMetode = antrianMetode
      .then(() => root.Sheetson.patchRow("Keuangan_Voucher", uang.rowIndex, { metodePembayaran: metode }))
      .catch((e) => {
        uang.metodePembayaran = lama;
        isiBayar(uang, user, false);
        msg(info, (e && e.message) || "Gagal menyimpan pilihan. Coba lagi.", false);
      })
      .finally(() => metodeTertunda--);
  }

  async function unggahBukti(user, uang, file, tombol) {
    const info = $("bayarMsg");
    const ext = file.name.split(".").pop().toLowerCase();
    if (!ALLOWED_EXT.includes(ext)) return msg(info, "Bukti transfer harus berupa PDF, JPG, atau PNG.", false);
    if (file.size > MAX_SIZE) return msg(info, "Ukuran berkas lebih dari 5 MB. Pilih berkas yang lebih kecil.", false);
    tombol.disabled = true;
    tombol.textContent = "Mengunggah…";
    try {
      const bucket = root.APP_CONFIG.supabase.bucketName;
      const path = `siswa/${user.id}/bukti-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const up = await db().storage.from(bucket).upload(path, file);
      if (up.error) throw new Error("Unggah gagal: " + up.error.message);
      const url = db().storage.from(bucket).getPublicUrl(path).data.publicUrl;
      const ubah = root.Pembayaran.perubahanUnggah(url, waktuSekarang());
      await root.Sheetson.patchRow("Keuangan_Voucher", uang.rowIndex, ubah);
      Object.assign(uang, ubah);
      isiBayar(uang, user, false);
      msg($("bayarMsg"), "✓ Bukti transfer terkirim. Bagian keuangan akan memeriksa keasliannya.", true);
    } catch (e) {
      msg(info, e.message || "Gagal mengunggah. Coba lagi.", false);
      tombol.disabled = false;
      tombol.textContent = "Coba lagi";
    }
  }

  const bolehUbahDiri = (row) => /^(|-|Pending)$/i.test(String(row.statusPendaftaran || "").trim());
  function isiDataDiri(diri, row, user) {
    const box = $("diriBox");
    box.classList.toggle("hidden", !diri || !bolehUbahDiri(row));
    // Form yang sedang dibuka tidak ditimpa pembaruan otomatis
    if (!diri || box.open) return;
    const kelas = "w-full rounded-lg border border-line/50 bg-white px-4 py-3 text-base focus:border-ink-900 focus:outline-none";
    $("diriIsi").innerHTML = root.DataDiri.KOLOM.filter((f) => f.name !== "nisn")
      .map((f) => {
        const id = `diri-${f.name}`;
        const v = diri[f.name] === "-" ? "" : String(diri[f.name] ?? "");
        const input =
          f.type === "select"
            ? `<select id="${id}" name="${f.name}" class="${kelas}">${[...new Set([v, ...f.options])].map((o) => `<option value="${esc(o)}"${o === v ? " selected" : ""}>${esc(o || "-")}</option>`).join("")}</select>`
            : f.type === "textarea"
              ? `<textarea id="${id}" name="${f.name}" rows="3" class="${kelas}">${esc(v)}</textarea>`
              : `<input id="${id}" name="${f.name}" type="text" value="${esc(v)}" class="${kelas}" />`;
        return `<div><label for="${id}" class="mb-1.5 block text-[14px] font-medium">${esc(f.label)}</label>${input}${f.help ? `<p class="mt-1 text-[13px] text-ink-500">${esc(f.help)}</p>` : ""}</div>`;
      })
      .join("");
    $("diriMsg").className = "hidden";
    $("diriForm").onsubmit = async (e) => {
      e.preventDefault();
      const form = e.target;
      const tombol = form.querySelector("button[type=submit]");
      tombol.disabled = true;
      try {
        const ubah = root.DataDiri.perubahan(diri, Object.fromEntries(new FormData(form)));
        if (Object.keys(ubah).length) {
          // status bisa sudah berubah sejak halaman dibuka
          const kini = findMyRow(await root.Sheetson.getRows(SHEET, { fresh: true }), nisnFromEmail(user.email));
          if (!kini || !bolehUbahDiri(kini)) throw new Error("Pendaftaranmu sudah diproses panitia, data tidak bisa diubah sendiri. Hubungi panitia.");
          await root.DataDiri.simpan(diri, ubah);
          await loadHome(user, true);
        }
        msg($("diriMsg"), "✓ Data tersimpan.", true);
      } catch (err) {
        msg($("diriMsg"), err.message || "Gagal menyimpan. Coba lagi.", false);
      }
      tombol.disabled = false;
    };
  }

  // Satu baris per jenis berkas: nama/tautan + tombol Unggah/Ganti (foto kamera atau pilih file)
  function isiDaftarBerkas(row, user) {
    const ul = $("berkasDaftar");
    const daftar = root.Sheetson.daftarBerkas(row);
    ul.innerHTML = daftar
      .map((b) => {
        const lihat = b.url
          ? `<a href="${esc(b.url)}" target="_blank" rel="noopener" class="text-[13.5px] text-ink-600 underline hover:text-ink-900">${b.lama ? esc(b.label) + " · " : ""}Lihat ↗</a>`
          : `<span class="text-[13.5px] text-ink-500">${esc(b.ket || "Belum diunggah")}</span>`;
        const tombol = b.lama
          ? ""
          : `<button type="button" data-unggah="${b.id}" class="shrink-0 rounded-full px-4 py-2 text-[14px] font-semibold shadow-[inset_0_0_0_1px_rgb(var(--garis-tombol))] hover:bg-sand disabled:opacity-60">${b.url ? "Ganti" : "Unggah"}</button>
             <input type="file" data-kamera="${b.id}" accept="image/*" capture="environment" class="sr-only" tabindex="-1" aria-hidden="true" />
             <input type="file" data-file="${b.id}" accept=".pdf, .jpg, .jpeg, .png" class="sr-only" tabindex="-1" aria-label="${esc(b.label)}" />`;
        return `<li class="flex items-center gap-3 py-3" data-baris="${b.id}">
            <span class="shrink-0 ${b.url ? "text-ok-700" : "text-ink-500"}">${b.url ? IKON_CENTANG : IKON_BERKAS}</span>
            <span class="min-w-0 flex-1"><span class="block text-[15px] font-medium">${b.lama ? "Berkas sebelumnya" : esc(b.label)}</span>${lihat}</span>
            ${tombol}
          </li>`;
      })
      .join("");
    daftar.filter((b) => !b.lama).forEach((b) => {
      const li = ul.querySelector(`[data-baris="${b.id}"]`);
      const tombol = li.querySelector("[data-unggah]");
      const target = li.querySelector("[data-file]");
      let proses = false;
      if (root.PilihBerkas) {
        root.PilihBerkas.pasang({
          tombol,
          kamera: li.querySelector("[data-kamera]"),
          target,
          saatProses: (on) => {
            proses = on;
            tombol.disabled = on;
          },
        });
      } else tombol.addEventListener("click", () => target.click());
      target.addEventListener("change", () => {
        const f = target.files && target.files[0];
        if (f && !proses) unggahJenis(user, b, f, tombol);
      });
    });
  }

  async function unggahJenis(user, jenis, file, tombol) {
    const info = $("uploadMsg");
    const ext = file.name.split(".").pop().toLowerCase();
    if (!ALLOWED_EXT.includes(ext)) return msg(info, "Jenis berkas harus PDF, JPG, atau PNG.", false);
    if (file.size > MAX_SIZE) return msg(info, "Ukuran berkas lebih dari 5 MB. Pilih berkas yang lebih kecil.", false);
    const row = $("uploadBox")._row;
    tombol.disabled = true;
    tombol.textContent = "Mengunggah…";
    try {
      const bucket = root.APP_CONFIG.supabase.bucketName;
      const path = `siswa/${user.id}/${jenis.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const up = await db().storage.from(bucket).upload(path, file);
      if (up.error) throw new Error("Unggah gagal: " + up.error.message);
      const url = db().storage.from(bucket).getPublicUrl(path).data.publicUrl;
      // Berkas baru MENGGANTIKAN yang lama pada jenis yang sama; status ikut dihitung ulang.
      // Keputusan panitia (Terverifikasi/Ditolak) dikembalikan ke "diperiksa ulang" karena isinya berubah.
      const ubah = { [jenis.kolom]: url, statusBerkas: root.Sheetson.statusBerkasDari({ ...row, [jenis.kolom]: url }) };
      await root.Sheetson.patchRow(SHEET, row.rowIndex, ubah);
      // Salinan sementara Sheetson memegang objek baris yang sama: perbarui agar tampilan langsung benar
      Object.assign(row, ubah);
      msg(info, `✓ ${jenis.label} berhasil diunggah. Panitia akan memeriksanya.`, true);
      await loadHome(user);
    } catch (e) {
      msg(info, e.message || "Gagal mengunggah. Coba lagi.", false);
      tombol.disabled = false;
      tombol.textContent = "Coba lagi";
    }
  }

  // Halaman akun siswa (/siswa/): login, status, unggah berkas, pengunduran diri.
  let started = false;
  let user = null;

  async function start() {
    if (started) return;
    started = true;
    $("togglePw").addEventListener("click", (e) => {
      const pw = $("password");
      const s = pw.type === "password";
      pw.type = s ? "text" : "password";
      e.target.textContent = s ? "Sembunyikan" : "Lihat";
      e.target.setAttribute("aria-pressed", String(s));
    });
    $("lupaBtn").addEventListener("click", () => {
      const open = $("lupaInfo").classList.toggle("hidden") === false;
      $("lupaBtn").setAttribute("aria-expanded", String(open));
    });
    $("loginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const nisn = $("nisn").value.trim();
      const pw = $("password").value;
      const err = $("loginError");
      $("logoutInfo").classList.add("hidden");
      $("logoutInfo").classList.remove("flex");
      if (!/^\d{10}$/.test(nisn) || !pw) return msg(err, "Isi NISN (10 angka) dan password.", false);
      const btn = $("loginBtn");
      btn.disabled = true;
      btn.textContent = "Memeriksa…";
      const res = await db().auth.signInWithPassword({ email: `${nisn}@${root.APP_CONFIG.emailDomain.siswa}`, password: pw });
      btn.disabled = false;
      btn.textContent = "Masuk";
      if (res.error) return msg(err, "NISN atau password salah. Lupa password? Hubungi panitia.", false);
      err.className = "hidden";
      user = res.data.user;
      sudahGulir = false;
      $("password").value = "";
      loadHome(user);
    });
    $("reloadBtn").addEventListener("click", () => user && loadHome(user));
    // Unduh ulang bukti pendaftaran — dibuat dari data terbaru di sheet
    $("buktiBtn").addEventListener("click", async () => {
      if (!user) return;
      const btn = $("buktiBtn");
      const label = btn.querySelector("span");
      const info = $("buktiMsg");
      info.className = "hidden";
      btn.disabled = true;
      label.textContent = "Menyiapkan PDF…";
      try {
        const data = await root.BuktiPdf.cariData({ nisn: nisnFromEmail(user.email) });
        if (!data) throw new Error("Data pendaftaranmu belum terbaca. Tunggu beberapa menit lalu coba lagi.");
        await root.BuktiPdf.unduh(data);
        info.textContent = "Bukti pendaftaran diunduh. Cetak di kertas F4, lalu tanda tangani bersama orang tua/wali.";
        info.className = "mt-3 rounded-md bg-sand p-3 text-[14px] text-ink-600";
      } catch (e) {
        msg(info, e.message || "Gagal membuat PDF. Coba lagi.", false);
      }
      btn.disabled = false;
      label.textContent = "Unduh bukti pendaftaran (PDF)";
    });
    // Keluar cukup sekali ketuk (masuk lagi pun mudah); pesan singkat muncul di form login
    $("logoutBtn").addEventListener("click", async () => {
      $("logoutBtn").disabled = true;
      await db().auth.signOut().catch(() => {});
      $("logoutBtn").disabled = false;
      user = null;
      sudahGulir = false;
      $("uploadMsg").className = "hidden";
      $("buktiMsg").className = "hidden";
      $("nisn").value = "";
      show("loginView");
      $("logoutInfo").classList.remove("hidden");
      $("logoutInfo").classList.add("flex");
      root.scrollTo(0, 0);
      $("nisn").focus();
    });

    // Sesi tersimpan di browser: setelah refresh siswa tetap berada di halaman ini, langsung ke akunnya
    show("memuatView");
    let sesi = null;
    try {
      sesi = (await db().auth.getSession()).data.session;
    } catch (_) {}
    user = sesi && sesi.user;
    // Pembaruan otomatis: cek tiap 45 detik saat halaman terlihat, dan langsung saat tab dibuka lagi
    const segarkan = () => user && document.visibilityState === "visible" && loadHome(user, true);
    setInterval(segarkan, 45000);
    document.addEventListener("visibilitychange", segarkan);
    if (user) loadHome(user);
    else {
      show("loginView");
      $("nisn").focus();
    }
  }

  // Halaman sendiri (/siswa/): mulai langsung saat siap. Alamat lama beranda#login dialihkan ke sini.
  document.addEventListener("DOMContentLoaded", () => {
    if (!$("siswaPanel")) return;
    start();
  });
})(typeof window !== "undefined" ? window : globalThis);
