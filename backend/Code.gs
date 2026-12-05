// ══════════════════════════════════════════════════════════════════
// APEL ASN — Code.gs GABUNGAN (15 file .gs digabung jadi 1 file)
// Isi kode TIDAK diubah; hanya dipindah ke satu file. Penanda "BAGIAN" di bawah
// menunjukkan asal tiap bagian (cari teks "▓▓ BAGIAN" untuk berpindah antar-bagian).
// ══════════════════════════════════════════════════════════════════

// VERSI-BACKEND: 2026-12-05-kode-opd-nama
function versiBackend() { return '2026-12-05-kode-opd-nama'; }

// ▓▓ BAGIAN: ISI ID PEMDA (tambahan; jalankan SEKALI dari editor) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
// Menyimpan ID Spreadsheet induk Pemda & Folder induk Pemda ke Script Properties
// (sama dengan mengisinya manual di Project Settings > Script Properties).
function isiIdPemda() {
  var ID_SHEET_PEMDA = '1jswsBwgdXLC4x5lWxvoA36X-TSKsV6Whxz03cIOBeUw';
  var ID_FOLDER_PEMDA = '1EXsGASjvDnJMc_oCcUoNnkDbFQKi3x7M';
  var ss = SpreadsheetApp.openById(ID_SHEET_PEMDA);   // gagal di sini = akun belum punya akses Editor
  var fo = DriveApp.getFolderById(ID_FOLDER_PEMDA);   // gagal di sini = akun belum punya akses Editor
  var sp = PropertiesService.getScriptProperties();
  sp.setProperty('PEMDA_SPREADSHEET_ID', ID_SHEET_PEMDA);
  sp.setProperty('PEMDA_FOLDER_ID', ID_FOLDER_PEMDA);
  Logger.log('OK  Sheet Pemda  : ' + ss.getName() + ' -> ' + ss.getUrl());
  Logger.log('OK  Folder Pemda : ' + fo.getName() + ' -> ' + fo.getUrl());
  Logger.log('Langkah berikut: jalankan setupPemda(), lalu cekStatusPemda().');
}

// ▓▓ BAGIAN: ISI FOLDER BUKTI DUKUNG / SPT (tambahan; jalankan SEKALI dari editor) ▓▓▓▓▓▓▓▓▓▓▓▓
// PERUBAHAN: pada mode multi-OPD, bukti dukung (SPT/Sakit/Izin/Cuti) TIDAK lagi memakai folder akar Pemda.
// Setiap OPD menyimpannya di folder OPD yang didaftarkan sendiri:
//     <FOLDER OPD TERDAFTAR> / BUKTI_DUKUNG / <YYYY-MM_Bulan> / <NIP> / file bukti
// Script Property SUKET_ROOT_FOLDER_ID kini HANYA dipakai pada mode SATU OPD (tanpa Pemda).
function isiFolderBuktiDukung() {
  if (_isMulti()) {
    Logger.log('Mode multi-OPD: SUKET_ROOT_FOLDER_ID tidak dipakai lagi. Bukti dukung disimpan di folder OPD terdaftar (<folder OPD>/BUKTI_DUKUNG).');
    Logger.log('Langkah berikut: siapkanFolderBuktiDukungSemuaOPD() lalu pemindahanBuktiLamaSemuaOPD() (ulangi sampai sisa: 0), terakhir bersihkanFolderKosongBuktiPemda().');
    return;
  }
  var ID_FOLDER_SUKET = '1EXsGASjvDnJMc_oCcUoNnkDbFQKi3x7M';
  var f = DriveApp.getFolderById(ID_FOLDER_SUKET);          // gagal = akun belum punya akses Editor
  var uji = f.createFolder('_uji_tulis_' + new Date().getTime()); uji.setTrashed(true);   // uji hak tulis
  PropertiesService.getScriptProperties().setProperty('SUKET_ROOT_FOLDER_ID', ID_FOLDER_SUKET);
  Logger.log('OK  Folder bukti dukung: ' + f.getName() + ' -> ' + f.getUrl());
}

// ▓▓ BAGIAN: PERIKSA & PINDAHKAN FOTO KE FOLDER OPD (tambahan; jalankan dari editor) ▓▓▓▓▓▓▓▓▓
// 1) cekLokasiFotoOPD()        : HANYA MEMERIKSA. Menampilkan folder FOTO yang terdaftar tiap OPD dan di folder mana
//                                foto-foto terakhirnya sebenarnya berada (hasil di Execution log).
// 2) pindahkanFotoSemuaOPD()   : menjalankan pindahkanFotoOPD(kode) untuk SEMUA OPD (aman diulang sampai "sisa: 0").
// Foto hanya DIPINDAH (ID file tetap), jadi tampilan di web & tombol "Lihat" tetap berjalan.
function cekLokasiFotoOPD() {
  _WEB_MODE = false;
  var L = [];
  _opdSemua().forEach(function (o) {
    try {
      var reg = _isoFolderCoba(o.folderId);
      L.push('[' + o.kode + '] ' + o.nama);
      L.push('   Folder FOTO terdaftar : ' + (reg ? reg.getName() + ' (' + reg.getId() + ') ' + reg.getUrl() : 'TIDAK VALID / belum ada (' + (o.folderId || 'kosong') + ')'));
      _isoDiOPD(o.kode, function () {
        var rows = _rows(CONFIG.SHEETS.FOTO), pakai = rows.slice(Math.max(0, rows.length - 100)), total = 0, benar = 0, lain = {};
        pakai.forEach(function (r) {
          var fid = String(r.DriveFileID || '').trim();
          if (!fid) return;
          total++;
          try {
            var f = DriveApp.getFileById(fid), ps = f.getParents(), ok = false, nm = [];
            while (ps.hasNext()) { var pr = ps.next(); if (reg && pr.getId() === reg.getId()) ok = true; nm.push(pr.getName() + ' (' + pr.getId() + ')'); }
            if (ok) benar++; else { var k = nm.join(', ') || '(tanpa induk)'; lain[k] = (lain[k] || 0) + 1; }
          } catch (e) { var k2 = 'TIDAK TERBACA: ' + e.message; lain[k2] = (lain[k2] || 0) + 1; }
        });
        L.push('   Foto diperiksa (maks. 100 terakhir): ' + total + ' | sudah di folder terdaftar: ' + benar);
        Object.keys(lain).forEach(function (k) { L.push('   BERADA DI FOLDER LAIN  : ' + k + '  -> ' + lain[k] + ' file'); });
      });
    } catch (e) { L.push('[' + o.kode + '] ERROR: ' + e.message); }
  });
  Logger.log(L.join('\n'));
  return L.join('\n');
}
function pindahkanFotoSemuaOPD() {
  _WEB_MODE = false;
  var mulai = new Date().getTime(), out = [];
  _opdSemua().forEach(function (o) {
    if (new Date().getTime() - mulai > 300000) { out.push(o.kode + ': dilewati (waktu habis, jalankan lagi)'); return; }
    try { out.push(pindahkanFotoOPD(o.kode)); } catch (e) { out.push(o.kode + ': ' + e.message); }
  });
  Logger.log(out.join('\n'));
  return out.join('\n');
}

// ▓▓ BAGIAN: INIT ALL UNTUK SEMUA OPD (tambahan; jalankan dari editor) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
// Pada mode multi-OPD, initAll() dari editor TIDAK tahu OPD mana yang dimaksud (error "Konteks OPD belum ditentukan").
// Fungsi ini menjalankan langkah initAll (cek sheet, migrasi, trigger, sinkron rekap) untuk SETIAP OPD terdaftar.
// Aman diulang; hasil di Execution log.
function initAllSemuaOPD() {
  _WEB_MODE = false;
  var out = [];
  _opdSemua().forEach(function (o) {
    try {
      var langkah = _isoDiOPD(o.kode, function () {
        var l = _initAllCore();
        try { var h = migrasiSyncSemuaRekap(); l.push('✅ Sinkron Rekapitulasi: ' + h.updated + ' baris'); }
        catch (e) { l.push('⚠️ Sinkron Rekapitulasi dilewati: ' + e.message); }
        return l;
      });
      out.push('[' + o.kode + '] ' + o.nama + '\n   ' + langkah.join('\n   '));
    } catch (e) { out.push('[' + o.kode + '] ERROR: ' + e.message); }
  });
  var pesan = out.join('\n\n');
  Logger.log(pesan);
  return pesan;
}

// ▓▓ BAGIAN: LACAK LOKASI FOTO (tambahan; jalankan dari editor, hanya MEMBACA) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓
// Menampilkan untuk tiap OPD: folder FOTO yang terdaftar, lalu 5 foto terakhir lengkap dengan
// PEMILIK file, JALUR folder lengkap, dan LINK folder tempat file itu benar-benar berada.
function lacakFotoTerbaru() {
  _WEB_MODE = false;
  var L = [], akun = '';
  try { akun = Session.getEffectiveUser().getEmail(); } catch (e0) {}
  L.push('Akun yang menjalankan skrip sekarang: ' + (akun || '(tidak terbaca)'));
  L.push('CATATAN: foto dari web disimpan di Drive akun "Execute as" pada Deploy. Bila itu akun lain, folder baru terlihat setelah login ke akun tersebut.');
  function jalur(folder) {
    var n = [], f = folder, g = 0;
    while (f && g < 15) { n.unshift(f.getName()); var p = f.getParents(); f = p.hasNext() ? p.next() : null; g++; }
    return n.join(' / ');
  }
  _opdSemua().forEach(function (o) {
    L.push('');
    L.push('[' + o.kode + '] ' + o.nama);
    var reg = _isoFolderCoba(o.folderId);
    L.push('  Folder FOTO terdaftar: ' + (reg ? jalur(reg) + ' | ' + reg.getUrl() : 'TIDAK VALID / kosong (' + (o.folderId || 'kosong') + ')'));
    try {
      _isoDiOPD(o.kode, function () {
        var rows = _rows(CONFIG.SHEETS.FOTO), akhir = rows.slice(Math.max(0, rows.length - 5));
        if (!akhir.length) { L.push('  (belum ada foto tercatat)'); return; }
        akhir.forEach(function (r) {
          var fid = String(r.DriveFileID || '').trim();
          if (!fid) { L.push('  - baris tanpa DriveFileID'); return; }
          try {
            var file = DriveApp.getFileById(fid), pemilik = '';
            try { pemilik = file.getOwner() ? file.getOwner().getEmail() : '(tidak diketahui)'; } catch (eo) { pemilik = '(tidak terbaca)'; }
            L.push('  - ' + file.getName() + ' | pemilik: ' + pemilik);
            var ps = file.getParents();
            if (!ps.hasNext()) L.push('      lokasi: langsung di "Drive Saya" milik pemilik (TANPA folder)');
            while (ps.hasNext()) { var pf = ps.next(); L.push('      folder: ' + jalur(pf) + ' | ' + pf.getUrl() + (reg && pf.getId() === reg.getId() ? '  ✅ sesuai terdaftar' : '  ⚠️ BUKAN folder terdaftar')); }
          } catch (e) { L.push('  - ' + fid + ' TIDAK TERBACA: ' + e.message); }
        });
      });
    } catch (e) { L.push('  ERROR: ' + e.message); }
  });
  Logger.log(L.join('\n'));
  return L.join('\n');
}

// ▓▓ BAGIAN: TETAPKAN FOLDER FOTO OPD + PINDAHKAN FOTO (tambahan; jalankan dari editor) ▓▓▓▓▓▓▓▓
// Contoh: setFolderFotoOPD('KODE', 'https://drive.google.com/drive/folders/1N5qxaP79c2f8L5Ootm9QYVa84Pm1yZiU')
// Langkah: (1) periksa folder bisa ditulis, (2) daftarkan sebagai folder foto OPD itu (registri Pemda + Config OPD),
// (3) pindahkan SEMUA foto OPD itu ke folder tersebut (ID file tidak berubah). Ulangi bila hasilnya "sisa" > 0.
// KODE OPD dapat dilihat pada hasil lacakFotoTerbaru() (tertulis di dalam tanda [ ]).
function setFolderFotoOPD(kodeOPD, folderInput) {
  if (!kodeOPD && !folderInput) return jalankanSetFolderFoto();   // dijalankan tanpa isian -> pakai nilai siap-run
  _WEB_MODE = false;
  var kode = String(kodeOPD || '').trim().toUpperCase();
  if (!kode) throw new Error("Isi kode OPD, mis. setFolderFotoOPD('KODE','https://drive.google.com/drive/folders/...')");
  var o = _opdSemua().filter(function (x) { return x.kode === kode; })[0];
  if (!o) throw new Error('OPD ' + kode + ' tidak ditemukan');
  var id = _fdAmbilId(folderInput);
  if (!id) throw new Error('Alamat / ID folder tidak valid.');
  var tolak = _fdTolak(id, kode);
  if (tolak) throw new Error(tolak);
  var f = _isoFolderCoba(id);
  if (!f) throw new Error('Folder tidak bisa dibuka oleh akun skrip (bagikan sebagai Editor) atau ada di Sampah.');
  try { var u = f.createFolder('__uji_tulis_' + new Date().getTime()); u.setTrashed(true); }
  catch (e) { throw new Error('Akun skrip hanya bisa MELIHAT folder "' + f.getName() + '". Jadikan Editor lalu coba lagi.'); }
  _isoDaftarkanFolder(o, id);
  Logger.log('Folder foto ' + kode + ' didaftarkan: ' + f.getName() + ' | ' + f.getUrl());
  return pindahkanFotoOPD(kode);
}

// ▓▓ BAGIAN: PEMBUNGKUS SIAP-RUN untuk setFolderFotoOPD (tambahan) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
// Editor Apps Script tidak punya kolom isian argumen, jadi nilainya ditulis di sini. Tinggal pilih
// jalankanSetFolderFoto lalu Run. Ubah dua nilai di bawah bila perlu.
//  - KATA_NAMA_OPD : kata yang ada pada nama OPD (tidak peduli huruf besar/kecil). Harus cocok dengan TEPAT SATU OPD.
//  - ID_FOLDER     : folder FOTO milik OPD itu.
function jalankanSetFolderFoto() {
  var KATA_NAMA_OPD = 'TRANSMIGRASI';
  var ID_FOLDER = '1N5qxaP79c2f8L5Ootm9QYVa84Pm1yZiU';
  _WEB_MODE = false;
  var cari = KATA_NAMA_OPD.toUpperCase();
  var cocok = _opdSemua().filter(function (x) { return String(x.nama || '').toUpperCase().indexOf(cari) >= 0 || x.kode === cari; });
  if (cocok.length !== 1) {
    var daftar = _opdSemua().map(function (x) { return x.kode + ' = ' + x.nama; }).join('\n');
    throw new Error('Kata "' + KATA_NAMA_OPD + '" cocok dengan ' + cocok.length + ' OPD (harus tepat 1). Daftar OPD:\n' + daftar + '\nUbah KATA_NAMA_OPD di fungsi ini.');
  }
  Logger.log('OPD terpilih: [' + cocok[0].kode + '] ' + cocok[0].nama);
  return setFolderFotoOPD(cocok[0].kode, ID_FOLDER);
}

// ▓▓ BAGIAN: LACAK SEMUA BERKAS (FOTO APEL + SURAT KETERANGAN) — hanya MEMBACA ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
// Satu kali Run menjawab: di Drive mana, di folder apa, milik siapa. Hasil di Execution log (salin & kirim bila perlu).
//   FOTO APEL        -> folder FOTO terdaftar tiap OPD
//   SURAT KETERANGAN -> <folder OPD terdaftar>/BUKTI_DUKUNG/<tahun-bulan>/<NIP>   (mode multi-OPD)
function lacakSemuaBerkas() {
  _WEB_MODE = false;
  var L = [], sp = PropertiesService.getScriptProperties(), akun = '';
  try { akun = Session.getEffectiveUser().getEmail(); } catch (e0) {}
  var sukProp = String(sp.getProperty('SUKET_ROOT_FOLDER_ID') || '').trim();
  L.push('=== PENGATURAN ===');
  L.push('Akun yang menjalankan skrip     : ' + (akun || '(tidak terbaca)'));
  L.push('PEMDA_FOLDER_ID                 : ' + (sp.getProperty('PEMDA_FOLDER_ID') || '(kosong)'));
  L.push('SUKET_ROOT_FOLDER_ID (hanya mode 1 OPD): ' + (sukProp || '(kosong)'));
  function jalur(folder) {
    var n = [], f = folder, g = 0;
    while (f && g < 15) { n.unshift(f.getName()); var p = f.getParents(); f = p.hasNext() ? p.next() : null; g++; }
    return n.join(' / ');
  }
  function diBawahFolder(folder, regId) {
    var f = folder, g = 0;
    while (f && g < 15) { if (f.getId() === regId) return true; var p = f.getParents(); f = p.hasNext() ? p.next() : null; g++; }
    return false;
  }
  function lokasiFile(fid, reg) {
    var out = [];
    try {
      var file = DriveApp.getFileById(fid), pemilik = '';
      try { pemilik = file.getOwner() ? file.getOwner().getEmail() : '(tidak diketahui)'; } catch (eo) { pemilik = '(tidak terbaca)'; }
      out.push('  - ' + file.getName() + ' | pemilik: ' + pemilik + (akun && pemilik && pemilik !== akun ? '  ⚠️ BUKAN akun skrip' : ''));
      var ps = file.getParents();
      if (!ps.hasNext()) out.push('      lokasi: langsung di "Drive Saya" pemilik (TANPA folder)');
      while (ps.hasNext()) { var pf = ps.next(); out.push('      folder: ' + jalur(pf) + ' | ' + pf.getUrl() + (reg ? (diBawahFolder(pf, reg.getId()) ? '  ✅ di dalam folder OPD terdaftar' : '  ⚠️ BUKAN di folder OPD terdaftar (kemungkinan masih di folder Pemda)') : '')); }
    } catch (e) { out.push('  - ' + fid + ' TIDAK TERBACA: ' + e.message); }
    return out;
  }
  _opdSemua().forEach(function (o) {
    L.push('');
    L.push('=== [' + o.kode + '] ' + o.nama + ' ===');
    var reg = _isoFolderCoba(o.folderId);
    L.push('Spreadsheet OPD (tempat data absen & foto OPD ini): https://docs.google.com/spreadsheets/d/' + o.ssId + (o.ssId === String(sp.getProperty('PEMDA_SPREADSHEET_ID') || '').trim() ? '  ⚠️ SAMA dengan spreadsheet INDUK Pemda' : ''));
    L.push('Folder FOTO terdaftar: ' + (reg ? jalur(reg) + ' | ' + reg.getUrl() : 'TIDAK VALID / kosong (' + (o.folderId || 'kosong') + ')'));
    try {
      _isoDiOPD(o.kode, function () {
        var foto = _rows(CONFIG.SHEETS.FOTO), fa = foto.slice(Math.max(0, foto.length - 5));
        L.push('FOTO APEL (5 terakhir dari ' + foto.length + ' baris):');
        if (!fa.length) L.push('  (belum ada)');
        fa.forEach(function (r) { var id = String(r.DriveFileID || '').trim(); if (id) lokasiFile(id, reg).forEach(function (x) { L.push(x); }); else L.push('  - baris tanpa DriveFileID'); });
        var sk = [];
        try { sk = _rows(CONFIG.SHEETS.SUKET); } catch (es) { L.push('SURAT KETERANGAN: sheet tidak terbaca (' + es.message + ')'); }
        var sa = sk.slice(Math.max(0, sk.length - 5));
        L.push('SURAT KETERANGAN / SPT (5 terakhir dari ' + sk.length + ' baris):');
        if (!sa.length) L.push('  (belum ada)');
        sa.forEach(function (r) { var id = String(r.DriveFileID || '').trim(); if (id) lokasiFile(id, reg).forEach(function (x) { L.push(x); }); else L.push('  - baris tanpa DriveFileID (status: ' + (r.Status || '?') + ')'); });
      });
    } catch (e) { L.push('ERROR: ' + e.message); }
  });
  Logger.log(L.join('\n'));
  return L.join('\n');
}

// ▓▓ BAGIAN: Code.gs (dulu file terpisah) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
// ══════════════════════════════════════════════════════
// APEL ASN — Backend Google Apps Script (VERSI LENGKAP, SUDAH DIPERBAIKI)
// ══════════════════════════════════════════════════════
// APEL ASN — Google Apps Script Backend v6.1
// FIXES dari v5.5 (lihat catatan di atas):
// ──────────────────────────────────────────────────────
// RAHASIA TIDAK LAGI DITULIS DI KODE (supaya aman diunggah ke GitHub).
// Isi di: Apps Script > Project Settings (ikon roda gigi) > Script Properties
// SPREADSHEET_ID = ID spreadsheet database
// FOLDER_ID = ID folder Google Drive untuk foto apel
// SALT = salt hash password (HARUS sama dengan yang dulu dipakai,
// kalau tidak semua password lama tidak akan cocok)
// DEFAULT_PASSWORD = password awal akun ASN baru
// ──────────────────────────────────────────────────────
// v7.5: nilai cadangan ID (bukan rahasia; akses tetap dikontrol izin Google).
// Dipakai otomatis & disimpan ke Script Properties bila propertinya masih kosong,
// sehingga initAll/login tidak lagi gagal "SPREADSHEET_ID belum diisi".
// v9.16 KEAMANAN: tidak ada lagi nilai cadangan tertanam di kode. Semua rahasia/ID dibaca dari
// Script Properties. SALT & DEFAULT_PASSWORD TIDAK dibuat diam-diam lagi (SALT hilang = semua
// password lama tidak cocok); bila kosong, login gagal dengan pesan jelas lewat _cekKonfigurasiLogin().
function _prop(key) {
  try {
    return String(PropertiesService.getScriptProperties().getProperty(key) || '').trim();
  } catch (e) {
    return '';
  }
}
function _propWajib(key) {
  var v = _prop(key);
  if (!v) {
    throw new Error('Script Property "' + key + '" belum diisi. Buka Project Settings > Script Properties lalu tambahkan.');
  }
  return v;
}
var SPREADSHEET_ID = _prop('SPREADSHEET_ID');
var FOLDER_ID = _prop('FOLDER_ID');
var CONFIG = {
  APP_NAME: 'APEL ASN',
  VERSION: '9.17',
  SESSION_EXPIRY: 21600,
  TIMEZONE: 'Asia/Makassar',
  TIMEZONE_LABEL: 'WITA', // ← TAMBAH v6.1: label zona waktu untuk pesan jendela absen
  // FIX v6.8: titik kantor & radius toleransi SEKARANG murni satu sumber, yaitu
  // sheet Config (menu Pengaturan admin -> "Titik Koordinat Lokasi Apel"). Cadangan
  // yang dulu tertanam langsung di kode (KANTOR_LAT_DEFAULT/KANTOR_LNG_DEFAULT) SUDAH
  // DIHAPUS -- dulu ada 2 sumber sekaligus (sheet + kode) yang bisa saling tumpang
  // tindih dan membingungkan admin (statusnya bisa "aktif dari cadangan kode" padahal
  // admin merasa belum mengatur apa-apa). Sekarang logikanya sederhana & satu arah:
  // selama admin BELUM menyimpan Latitude, Longitude, DAN Radius Toleransi yang valid
  // di menu Pengaturan, validasi radius GPS OTOMATIS NONAKTIF (ASN tetap bisa Absen
  // Apel/Hadir, tanpa dicek jaraknya, tidak diblokir). Begitu admin menyimpan
  // ketiganya lewat menu Pengaturan, validasi otomatis AKTIF seketika untuk semua ASN.
  // Lihat _cekLokasiApel(). RADIUS_DEFAULT_METER di bawah ini HANYA dipakai sebagai
  // nilai bawaan yang ditampilkan di kolom "Radius Toleransi" pada form Pengaturan
  // supaya admin punya titik awal yang wajar -- radius ini TIDAK pernah aktif sendiri
  // tanpa admin menekan tombol "Simpan Titik Kantor".
  RADIUS_DEFAULT_METER: 100,
  SALT: _prop('SALT'),
  // FIX: password default akun ASN yang dibuat otomatis SEBELUMNYA memakai NIP
  // masing-masing pegawai -- ini rawan karena NIP bersifat semi-publik (ada di
  // SK/dokumen kepegawaian), sehingga siapa pun yang tahu NIP seseorang bisa
  // menebak passwordnya. Sekarang diganti satu password default yang seragam
  // untuk SEMUA akun baru: nilai Script Property DEFAULT_PASSWORD. Tetap WAJIB disarankan ke ASN untuk
  // mengganti password ini setelah login pertama.
  DEFAULT_PASSWORD: _prop('DEFAULT_PASSWORD'),
  SHEETS: {
    CONFIG: 'Config',
    USERS: 'Users',
    PEGAWAI: 'Pegawai',
    APEL_PAGI: 'ApelPagi',
    APEL_SORE: 'ApelSore',
    KERJA_DILUAR: 'KerjaDiluar',
    REKAPITULASI: 'Rekapitulasi',
    FOTO: 'Foto',
    LOG: 'Log',
    HARI_LIBUR: 'HariLibur', // ← TAMBAH
    PERANGKAT: 'Perangkat', // ← TAMBAH v7.9: HP & biometrik terdaftar per-ASN
    SUKET: 'Suket', // ← TAMBAH v9.15: surat keterangan (SPT/Sakit/Izin/Cuti) yang diunggah ASN
    SUKETBUKA: 'SuketBuka', // v9.16: kunci bukti dukung yang dibuka Admin OPD
  },
  REKAP_COL: {
    ID: 0,
    BULAN: 1,
    TAHUN: 2,
    NIP: 3,
    NAMA: 4,
    UNIT: 5,
    JABATAN: 6,
    HADIR: 7,
    ALPHA: 8,
    SAKIT: 9,
    IZIN: 10,
    DL: 11,
    CUTI: 12,
    WFH: 13,
    UPDATED: 14,
  },
  HEADERS: {
    USERS: ['ID', 'Username', 'PasswordHash', 'Nama', 'Role', 'NIP', 'UnitKerja', 'Status', 'CreatedAt', 'LastLogin'],
    // ← TAMBAH: 4 kolom Status Khusus -- dipakai untuk menandai ASN yang sedang
    // Ditugaskan ke Dinas/Instansi Lain (Nota Tugas) atau sedang Cuti, supaya
    // triggerAlphaHarian TIDAK menandai mereka ALPHA secara otomatis setiap hari.
    PEGAWAI: [
      'ID',
      'NIP',
      'Nama',
      'Pangkat',
      'Golongan',
      'Jabatan',
      'UnitKerja',
      'JenjangJabatan',
      'Status',
      'CreatedAt',
      'UpdatedAt',
      'StatusKhusus',
      'TglMulaiKhusus',
      'TglSelesaiKhusus',
      'KetKhusus',
      'StatusVerifikasi',
      'DiverifikasiOleh',
      'DiverifikasiAt',
    ],
    // FIX FOTO: FotoURL & DriveFileID DIHAPUS dari ApelPagi/ApelSore — foto HANYA disimpan di sheet Foto
    APEL_PAGI: ['ID', 'Tanggal', 'Hari', 'JamApel', 'NIP', 'Nama', 'UnitKerja', 'Jabatan', 'JenisApel', 'Keterangan', 'InputBy', 'CreatedAt'],
    APEL_SORE: ['ID', 'Tanggal', 'Hari', 'JamApel', 'NIP', 'Nama', 'UnitKerja', 'Jabatan', 'JenisApel', 'Keterangan', 'InputBy', 'CreatedAt'],
    KERJA_DILUAR: ['ID', 'Tanggal', 'Hari', 'NIP', 'Nama', 'UnitKerja', 'JenisKeterangan', 'Keterangan', 'FotoURL', 'InputBy', 'CreatedAt'],
    REKAPITULASI: ['ID', 'Bulan', 'Tahun', 'NIP', 'Nama', 'UnitKerja', 'Jabatan', 'TotalHadir', 'TotalAlpha', 'TotalSakit', 'TotalIzin', 'TotalDL', 'TotalCuti', 'TotalWFH', 'UpdatedAt'],
    FOTO: ['ID', 'Tanggal', 'TipeApel', 'NIP', 'Nama', 'UnitKerja', 'FotoURL', 'DriveFileID', 'RingkasanHadir', 'RingkasanTidakHadir', 'StatusFoto', 'CreatedAt'],
    LOG: ['ID', 'Timestamp', 'User', 'Aksi', 'Detail', 'IP'],
    CONFIG: ['Key', 'Value', 'UpdatedAt'],
    HARI_LIBUR: ['ID', 'Tanggal', 'Keterangan', 'CreatedAt'],
    // v7.9: satu baris AKTIF per ASN (riwayat reset tetap tersimpan dengan Status=DIRESET)
    PERANGKAT: [
      'ID',
      'NIP',
      'Nama',
      'DeviceID',
      'DeviceKeyHash',
      'CredentialID',
      'PublicKey',
      'SignCount',
      'RpID',
      'Origin',
      'NamaPerangkat',
      'Platform',
      'Fingerprint',
      'Status',
      'RegisteredAt',
      'LastUsed',
      'ResetBy',
      'ResetAt',
    ],
    // v9.15: satu baris per surat; unggah ulang menandai baris lama Status=DIGANTI
    SUKET: ['ID', 'Tanggal', 'NIP', 'Nama', 'UnitKerja', 'Jenis', 'Keterangan', 'NamaFile', 'Mime', 'FileURL', 'DriveFileID', 'UploadedBy', 'CreatedAt', 'Status', 'DikirimAt'],
    SUKETBUKA: ['ID', 'NIP', 'Tanggal', 'Jenis', 'DibukaOleh', 'DibukaPada', 'BerlakuSampai', 'Status'],
  },
  JENJANG_JABATAN: {
    'KEPALA DINAS': 1,
    SEKRETARIS: 2,
    'KEPALA BIDANG': 3,
    'KEPALA SEKSI': 4,
    'KEPALA SUB BAGIAN': 4,
    'FUNGSIONAL AHLI MADYA': 5,
    'FUNGSIONAL AHLI MUDA': 6,
    'FUNGSIONAL AHLI PERTAMA': 7,
    'FUNGSIONAL PENYELIA': 8,
    'FUNGSIONAL MAHIR': 9,
    'FUNGSIONAL TERAMPIL': 10,
    PELAKSANA: 11,
    STAF: 12,
    HONORER: 99,
  },
};
// FIX PERFORMA: cache handle spreadsheet supaya tidak dibuka ulang
// berkali-kali (SpreadsheetApp.openById) di setiap helper function
// dalam satu eksekusi. Ini penyebab utama login/menu terasa lambat.
var _ssCache = null;
function _ss() {
  // v9.0 MULTI-OPD: bila modul Pemda aktif, spreadsheet ditentukan oleh konteks OPD sesi login.
  if (_isMulti()) {
    var t = _TENANT || _tenantEditor();
    if (!t) {
      throw new Error('Konteks OPD belum ditentukan. Silakan login ulang.');
    }
    if (!_ssCache || _ssCacheId !== t.ssId) {
      _ssCache = SpreadsheetApp.openById(t.ssId);
      _ssCacheId = t.ssId;
    }
    return _ssCache;
  }
  if (!_ssCache) {
    _ssCache = SpreadsheetApp.openById(_propWajib('SPREADSHEET_ID'));
  }
  return _ssCache;
}
// ══════════════════════════════════════════════════════
// FIX v5.5: Normalisasi nilai sel dari Google Sheets
// Google Sheets kadang mengembalikan Date object, Number, dll
// untuk kolom Tanggal yang diisi sebagai string dd/MM/yyyy
// ══════════════════════════════════════════════════════
function _normalizeCellValue(val) {
  if (val === null || val === undefined) return '';
  // Jika Date object → format dd/MM/yyyy
  if (val instanceof Date) {
    return Utilities.formatDate(val, CONFIG.TIMEZONE, 'dd/MM/yyyy');
  }
  return String(val).trim();
}
// Normalisasi tanggal ke format dd/MM/yyyy
function _normalizeTanggal(val) {
  if (!val) return '';
  if (val instanceof Date) {
    return Utilities.formatDate(val, CONFIG.TIMEZONE, 'dd/MM/yyyy');
  }
  var s = String(val).trim();
  // Jika format ISO yyyy-MM-dd → konversi
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    var p = s.split('-');
    return p[2] + '/' + p[1] + '/' + p[0];
  }
  return s;
}
// FIX KRITIS: sebelumnya semua fungsi simpan (simpanBatchApelPagi/Sore,
// submitAbsenMandiri, _autoIsiSesiLain, _syncSoreOtomatisDariPagiBatch) menulis
// kolom Tanggal sebagai STRING "dd/MM/yyyy" apa adanya ke sheet. Saat Google
// Sheets menyimpan string yang menyerupai tanggal, ia AUTO-KONVERSI ke nilai
// Date sesuai locale/regional setting spreadsheet -- kalau locale itu bukan
// dd/MM/yyyy (misalnya "United States" -> MM/dd/yyyy), tanggal dengan hari
// <=12 (mis. "03/08/2026" dibaca 3 Agustus, tapi Sheets bisa membacanya
// sebagai 8 Maret) akan TERBALIK hari & bulannya secara diam-diam. Efeknya:
// data berhasil tersimpan (tidak ada error), tapi saat dibaca ulang & dicocokkan
// dengan tanggal hari ini (_todayStr()), tidak pernah cocok -- inilah sebab
// Absen Mandiri ASN tetap menampilkan "Belum Absen" padahal admin sudah
// menginput. Solusinya: tulis objek Date JS yang eksplisit (tahun/bulan/hari
// sebagai angka), BUKAN string, supaya Sheets tidak perlu menebak format sama
// sekali. _normalizeTanggal/_normalizeTanggalSafe sudah otomatis menangani
// nilai Date dengan benar, jadi tidak ada perubahan lain yang diperlukan.
function _tglToDateObj(tglDDMMYYYY) {
  var s = String(tglDDMMYYYY || '').trim();
  var m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) {
    // Fallback: coba normalisasi dulu (misal input masih ISO yyyy-MM-dd)
    var norm = _normalizeTanggal(s);
    var m2 = String(norm).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!m2) return s; // tak dikenali -- kembalikan apa adanya, jangan sampai gagal simpan
    m = m2;
  }
  var d = parseInt(m[1], 10),
    mo = parseInt(m[2], 10) - 1,
    y = parseInt(m[3], 10);
  // Jam 12:00 siang -- aman dari pergeseran tanggal akibat zona waktu/DST
  return new Date(y, mo, d, 12, 0, 0);
}
// ══════════════════════════════════════════════════════
// TAMBAH v6.9: STATUS KHUSUS ASN (Ditugaskan ke Dinas Lain / Cuti)
// Tujuan: ASN yang sedang dinotatugaskan ke dinas/instansi lain, atau
// sedang menjalani cuti, JANGAN sampai otomatis ditandai ALPHA oleh
// triggerAlphaHarian hanya karena mereka tidak Apel di kantor asal.
// - TUGAS_LUAR -> pegawai dilewati TOTAL oleh proses Alpha harian,
// sehingga data absennya sama sekali tidak berubah/tersentuh sistem.
// - CUTI -> pegawai otomatis dicatat berstatus CUTI (bukan ALPHA)
// selama tanggal hari ini masih dalam rentang cuti yang diatur admin.
// Rentang tanggal (TglMulaiKhusus/TglSelesaiKhusus) BOLEH dikosongkan;
// jika kosong berarti status berlaku terus sampai admin menonaktifkannya
// kembali lewat menu Pengaturan > Status Khusus ASN.
// ══════════════════════════════════════════════════════
function _statusKhususAktifPadaTanggal(p, tglStr) {
  var sk = String((p && p.StatusKhusus) || '')
    .trim()
    .toUpperCase();
  if (sk !== 'TUGAS_LUAR' && sk !== 'CUTI') return '';
  var dCek = _tglToDateObj(tglStr);
  if (!(dCek instanceof Date)) return sk; // tanggal cek tak dikenali -> anggap berlaku (aman)
  var mulaiRaw = p.TglMulaiKhusus ? _normalizeTanggal(p.TglMulaiKhusus) : '';
  var selesaiRaw = p.TglSelesaiKhusus ? _normalizeTanggal(p.TglSelesaiKhusus) : '';
  var mulai = mulaiRaw ? _tglToDateObj(mulaiRaw) : null;
  var selesai = selesaiRaw ? _tglToDateObj(selesaiRaw) : null;
  if (mulai instanceof Date && dCek.getTime() < mulai.getTime()) return '';
  if (selesai instanceof Date && dCek.getTime() > selesai.getTime()) return '';
  return sk;
}
// Dipakai FE: daftar ASN AKTIF beserta status khusus mereka saat ini, untuk
// panel Pengaturan > "Status Khusus ASN (Tugas di Dinas Lain / Cuti)".
function getPegawaiStatusKhusus(token) {
  try {
    _auth(token);
    var pg = getPegawai(token, { status: 'AKTIF' }).data || [];
    var today = _todayStr();
    var data = pg.map(function (p) {
      var sk = String(p.StatusKhusus || '')
        .trim()
        .toUpperCase();
      var aktifSekarang = sk ? _statusKhususAktifPadaTanggal(p, today) : '';
      return {
        ID: p.ID,
        NIP: p.NIP,
        Nama: p.Nama,
        UnitKerja: p.UnitKerja,
        Jabatan: p.Jabatan,
        StatusKhusus: sk,
        TglMulaiKhusus: p.TglMulaiKhusus || '',
        TglSelesaiKhusus: p.TglSelesaiKhusus || '',
        KetKhusus: p.KetKhusus || '',
        AktifHariIni: !!aktifSekarang,
      };
    });
    data.sort(function (a, b) {
      var ax = a.StatusKhusus ? 0 : 1,
        bx = b.StatusKhusus ? 0 : 1;
      if (ax !== bx) return ax - bx;
      return String(a.Nama || '').localeCompare(String(b.Nama || ''));
    });
    return { success: true, data: data };
  } catch (e) {
    Logger.log('getPegawaiStatusKhusus ERROR: ' + e.message);
    return _err('Gagal ambil status khusus: ' + e.message);
  }
}
// Set/ubah/hapus status khusus satu ASN. statusKhusus: '' | 'TUGAS_LUAR' | 'CUTI'.
// tglMulai/tglSelesai format 'dd/MM/yyyy' (boleh kosong = tanpa batas tanggal).
function setStatusKhususPegawai(token, id, statusKhusus, tglMulai, tglSelesai, keterangan) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') return _err('Akses ditolak. Hanya Admin.');
    if (!id) return _err('ID/NIP pegawai tidak disertakan');
    statusKhusus = _str(statusKhusus || '').toUpperCase();
    if (statusKhusus && statusKhusus !== 'TUGAS_LUAR' && statusKhusus !== 'CUTI') {
      return _err('Status khusus tidak valid');
    }
    var sheet = _getSheet(CONFIG.SHEETS.PEGAWAI);
    var vals = sheet.getDataRange().getValues();
    var hdrs = vals[0];
    var ci = {};
    for (var h = 0; h < hdrs.length; h++) {
      ci[String(hdrs[h]).trim()] = h;
    }
    // Jaga-jaga untuk sheet lama yang belum sempat dimigrasi _ensureSheets()
    var kolomBaru = ['StatusKhusus', 'TglMulaiKhusus', 'TglSelesaiKhusus', 'KetKhusus'];
    var lastCol = sheet.getLastColumn();
    for (var n = 0; n < kolomBaru.length; n++) {
      if (ci[kolomBaru[n]] === undefined) {
        lastCol++;
        sheet.getRange(1, lastCol).setValue(kolomBaru[n]).setBackground('#0B1628').setFontColor('#F59E0B').setFontWeight('bold').setFontSize(10);
        ci[kolomBaru[n]] = lastCol - 1;
      }
    }
    var idIdx = ci['ID'] !== undefined ? ci['ID'] : 0;
    var nipIdx = ci['NIP'] !== undefined ? ci['NIP'] : 1;
    for (var i = 1; i < vals.length; i++) {
      var rowId = String(vals[i][idIdx] || '').trim();
      var rowNip = String(vals[i][nipIdx] || '').trim();
      if (rowId === String(id).trim() || rowNip === String(id).trim()) {
        var nama = String(vals[i][ci['Nama'] !== undefined ? ci['Nama'] : 2] || '');
        sheet.getRange(i + 1, ci['StatusKhusus'] + 1).setValue(statusKhusus);
        sheet.getRange(i + 1, ci['TglMulaiKhusus'] + 1).setValue(statusKhusus ? _str(tglMulai || '') : '');
        sheet.getRange(i + 1, ci['TglSelesaiKhusus'] + 1).setValue(statusKhusus ? _str(tglSelesai || '') : '');
        sheet.getRange(i + 1, ci['KetKhusus'] + 1).setValue(statusKhusus ? _str(keterangan || '') : '');
        SpreadsheetApp.flush();
        var label = statusKhusus === 'TUGAS_LUAR' ? 'Ditugaskan ke Dinas/Instansi Lain' : statusKhusus === 'CUTI' ? 'Cuti' : 'Normal (wajib Apel seperti biasa)';
        _log(sess.username, 'SET_STATUS_KHUSUS', 'Nama:' + nama + ' -> ' + label);
        return { success: true, message: 'Status ' + nama + ' diperbarui: ' + label };
      }
    }
    return _err('Data pegawai tidak ditemukan');
  } catch (e) {
    Logger.log('setStatusKhususPegawai ERROR: ' + e.message);
    return _err('Gagal mengubah status khusus: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════
// INISIALISASI SHEET
// ══════════════════════════════════════════════════════
function initSpreadsheet() {
  _ensureSheets();
  return { success: true, message: 'Spreadsheet berhasil diinisialisasi' };
}
// ══════════════════════════════════════════════════════
// TAMBAH v6.9: INIT ALL -- satu fungsi untuk menjalankan SEMUA langkah
// inisialisasi/perbaikan sekaligus (dipakai saat setup awal, saat pindah
// spreadsheet, atau saat admin curiga ada sheet/header/trigger yang belum
// lengkap). Aman dijalankan berkali-kali (idempotent) -- tidak akan
// menduplikasi data yang sudah ada.
// Langkah yang dijalankan:
// 1) _ensureSheets() -> buat sheet yang belum ada & lengkapi header
// yang kurang (termasuk kolom Status Khusus ASN
// di sheet Pegawai, kolom FotoURL, dst).
// 2) Set flag SHEETS_READY -> supaya doGet berikutnya tidak mengulang cek
// berat ini setiap kali halaman dibuka.
// 3) setupTriggers() -> pasang ulang trigger Alpha harian (23:00) &
// Rekap bulanan (tanggal 1, jam 01:00).
// 4) migrasiSyncSemuaRekap() -> hanya di versi menu (butuh UI spreadsheet),
// menyamakan Nama/UnitKerja/Jabatan di sheet
// Rekapitulasi dengan data terbaru di Pegawai.
// ══════════════════════════════════════════════════════
function _initAllCore() {
  var langkah = [];
  try {
    _ensureSheets();
    langkah.push('✅ Semua sheet & header diverifikasi/dibuat (termasuk kolom Status Khusus ASN di sheet Pegawai)');
  } catch (e) {
    langkah.push('❌ Gagal memeriksa/membuat sheet: ' + e.message);
  }
  try {
    _tprops().setProperty('SHEETS_READY', 'true');
    langkah.push('✅ Status pengecekan sheet ditandai selesai (halaman akan lebih cepat dibuka)');
  } catch (e) {
    langkah.push('❌ Gagal menyimpan status pengecekan sheet: ' + e.message);
  }
  try {
    var mg = jalankanMigrasi();
    langkah.push((mg.success ? '✅ ' : '❌ ') + mg.message);
  } catch (e) {
    langkah.push('❌ Gagal migrasi versi database: ' + e.message);
  }
  try {
    setupTriggers();
    langkah.push('✅ Trigger otomatis terpasang ulang: Hitung Alpha (setiap hari 23:00) & Rekap Bulanan (tanggal 1, jam 01:00)');
  } catch (e) {
    langkah.push('❌ Gagal memasang trigger: ' + e.message);
  }
  return langkah;
}
// Versi MENU (dijalankan admin langsung dari menu spreadsheet "⚙️ Apel ASN").
// Boleh memanggil SpreadsheetApp.getUi() karena selalu dijalankan dari dalam
// editor spreadsheet.
function initAll() {
  var langkah = _initAllCore();
  try {
    var hasil = migrasiSyncSemuaRekap();
    langkah.push('✅ Data Nama/Unit Kerja/Jabatan di sheet Rekapitulasi disamakan dengan data Pegawai terbaru (' + hasil.updated + ' baris)');
  } catch (e) {
    langkah.push('⚠️ Sinkronisasi Rekapitulasi dilewati: ' + e.message);
  }
  var pesan = 'INIT ALL selesai:\n\n' + langkah.join('\n');
  _log('SYSTEM', 'INIT_ALL_MENU', langkah.join(' | ').substring(0, 500));
  Logger.log(pesan);
  // FIX: toast tidak memblokir eksekusi (ui.alert memblokir bila dijalankan dari editor)
  try {
    SpreadsheetApp.getActive().toast(langkah.join(' • '), 'INIT ALL selesai', 15);
  } catch (eUi) {}
  return { success: true, message: pesan };
}
// Versi WEB (dipanggil dari tombol "🚀 Inisialisasi Semua" di panel Pengaturan
// pada aplikasi web). Perlu token & harus ADMIN -- TIDAK menyentuh
// SpreadsheetApp.getUi() karena konteks eksekusi web app tidak selalu punya UI.
function initAllWeb(token) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') {
      return _err('Akses ditolak. Hanya Admin yang dapat menjalankan Init All.');
    }
    var langkah = _initAllCore();
    var pesan = langkah.join('\n');
    _log(sess.username, 'INIT_ALL_WEB', langkah.join(' | ').substring(0, 500));
    return { success: true, message: pesan };
  } catch (e) {
    Logger.log('initAllWeb ERROR: ' + e.message);
    return _err('Gagal menjalankan Init All: ' + e.message);
  }
}
// FIX PERFORMA: _ensureSheets() adalah pengecekan LENGKAP semua sheet
// (buka tiap sheet, cek header, dst) — ini berat dan HANYA perlu dijalankan
// sekali (saat setup awal / saat ada sheet baru ditambahkan), BUKAN setiap
// kali halaman dibuka (setiap doGet). Sebelumnya dipanggil di setiap doGet,
// yang membuat login/menu terasa sangat lambat karena sheet dibuka & dicek
// ulang di setiap request. Sekarang pakai flag di ScriptProperties supaya
// pengecekan lengkap ini cukup jalan sekali.
function _ensureSheetsOnce() {
  var props = _tprops();
  var siap = props.getProperty('SHEETS_READY') === 'true';
  var verOk = (parseInt(props.getProperty('SCHEMA_VERSION') || '0', 10) || 0) >= SCHEMA_VERSION_TERKINI;
  if (siap && verOk) return; // sudah lengkap & skema terkini -> skip
  if (!siap) {
    _ensureSheets();
    props.setProperty('SHEETS_READY', 'true');
  }
  if (!verOk) {
    // v7.7: migrasi versi otomatis (backup dibuat dulu). Jangan retry beruntun bila gagal.
    var gagalAt = parseInt(props.getProperty('SCHEMA_GAGAL_AT') || '0', 10) || 0;
    var now = new Date().getTime();
    if (now - gagalAt > 600000) {
      var r = jalankanMigrasi();
      if (!r.success) props.setProperty('SCHEMA_GAGAL_AT', String(now));
    }
  }
}
// Jalankan fungsi ini SEKALI secara manual dari editor Apps Script kalau
// menambah sheet/kolom baru dan perlu _ensureSheets() dicek ulang.
function resetSheetCheck() {
  _tprops().deleteProperty('SHEETS_READY');
  return { success: true, message: 'Pengecekan sheet akan dijalankan ulang di request berikutnya' };
}
// Jalankan fungsi ini SEKALI secara manual dari editor Apps Script untuk menghapus
// sheet 'RekapMingguan' lama (fitur rekap mingguan sudah tidak dipakai).
// Menghapus di SEMUA spreadsheet yang dikenal: spreadsheet tempat script ini terpasang,
// spreadsheet utama (SPREADSHEET_ID), dan spreadsheet tiap OPD (mode multi-OPD).
// Aman: bila sheet berisi data (lebih dari baris header), sheet TIDAK dihapus
// kecuali dipanggil dengan paksa = true, yaitu hapusSheetRekapMingguan(true).
function hapusSheetRekapMingguan(paksa) {
  var ids = [];
  function tambah(id) { id = String(id || '').trim(); if (id && ids.indexOf(id) < 0) ids.push(id); }
  try { var aktif = SpreadsheetApp.getActiveSpreadsheet(); if (aktif) tambah(aktif.getId()); } catch (e1) {}
  try { tambah(PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID')); } catch (e2) {}
  try {
    if (typeof _opdSemua === 'function') {
      _opdSemua().forEach(function (o) { tambah(o.ssId); });
    }
  } catch (e3) { Logger.log('Daftar OPD tidak terbaca: ' + e3.message); }
  var L = [];
  ids.forEach(function (id) {
    try {
      var ss = SpreadsheetApp.openById(id);
      var sh = ss.getSheetByName('RekapMingguan');
      if (!sh) { L.push('[' + ss.getName() + '] tidak ada sheet RekapMingguan'); return; }
      if (ss.getSheets().length <= 1) { L.push('[' + ss.getName() + '] dilewati: satu-satunya sheet'); return; }
      if (sh.getLastRow() > 1 && paksa !== true) {
        L.push('[' + ss.getName() + '] TIDAK dihapus: berisi ' + (sh.getLastRow() - 1) + ' baris data (pakai hapusSheetRekapMingguan(true) bila yakin)');
        return;
      }
      ss.deleteSheet(sh);
      L.push('[' + ss.getName() + '] sheet RekapMingguan DIHAPUS');
    } catch (e4) {
      L.push('[' + id + '] gagal: ' + e4.message);
    }
  });
  Logger.log(L.join('\n'));
  return { success: true, message: L.join(' | ') };
}
function _ensureSheets() {
  var ss = _ss();
  var keys = Object.keys(CONFIG.SHEETS);
  for (var k = 0; k < keys.length; k++) {
    var key = keys[k];
    var sheetName = CONFIG.SHEETS[key];
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      var headers = CONFIG.HEADERS[key];
      if (headers && headers.length) {
        var hRange = sheet.getRange(1, 1, 1, headers.length);
        hRange.setValues([headers]);
        hRange.setBackground('#0B1628').setFontColor('#F59E0B').setFontWeight('bold').setFontSize(10);
        sheet.setFrozenRows(1);
      }
    } else {
      if (key === 'FOTO' || key === 'PEGAWAI') {
        var lastCol = sheet.getLastColumn();
        var hdrs = CONFIG.HEADERS[key];
        if (lastCol > 0 && lastCol < hdrs.length) {
          var existHdrs = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
          for (var h = lastCol; h < hdrs.length; h++) {
            if (existHdrs.indexOf(hdrs[h]) < 0) {
              sheet
                .getRange(1, h + 1)
                .setValue(hdrs[h])
                .setBackground('#0B1628')
                .setFontColor('#F59E0B')
                .setFontWeight('bold')
                .setFontSize(10);
            }
          }
        }
      }
    }
  }
  var usersSheet = ss.getSheetByName(CONFIG.SHEETS.USERS);
  if (usersSheet && usersSheet.getLastRow() <= 1) {
    _seedUsers(usersSheet);
  }
  var cfgSheet = ss.getSheetByName(CONFIG.SHEETS.CONFIG);
  _cfgMemo = null;
  if (cfgSheet && cfgSheet.getLastRow() <= 1) {
    _seedConfig(cfgSheet);
  }
}
function _seedUsers(sheet) {
  // v9.0: pada mode multi-OPD akun bawaan TIDAK dibuat -- admin OPD dibuatkan Admin Pemda.
  if (_isMulti()) {
    return;
  }
  // v9.16: akun bawaan hanya dibuat dari EDITOR (bukan dari permintaan web) dan hanya akun admin
  // dengan password ACAK yang ditampilkan sekali di log. Tidak ada lagi admin123/pimpinan123/operator123.
  if (typeof _WEB_MODE !== 'undefined' && _WEB_MODE) {
    return;
  }
  var pw = _passwordAcak(14);
  sheet.appendRow([_genID(), 'admin', _pwHashBaru(pw), 'Administrator', 'ADMIN', 'ADM001', 'Semua Unit', 'AKTIF', _nowStr(), '']);
  Logger.log('Akun awal "admin" dibuat. Password (catat, tampil sekali): ' + pw);
}
function _seedConfig(sheet) {
  var now = _nowStr();
  var _di = _defaultInstansi();
  sheet.getRange(2, 1, 15, 3).setValues([
    ['APP_NAME', CONFIG.APP_NAME, now],
    ['SPREADSHEET_ID', _tenantSsId(), now],
    ['FOLDER_ID', _tenantFolderId(), now],
    ['JAM_APEL_PAGI', '07:30', now],
    ['JAM_APEL_SORE', '16:00', now],
    ['INSTANSI_NAMA', _di.nama, now],
    ['INSTANSI_DINAS', _di.dinas, now],
    ['INSTANSI_ALAMAT', _di.alamat, now],
    ['TTD_KADIS_NAMA', 'NAMA KEPALA DINAS', now],
    ['TTD_KADIS_NIP', '', now],
    ['TTD_KADIS_PANGKAT', 'Pembina Utama Muda, Gol. IV/c', now],
    ['PELAPOR_NAMA', 'NAMA PELAPOR', now],
    ['PELAPOR_NIP', '', now],
    ['PELAPOR_PANGKAT', 'Ahli Pertama', now],
    ['LOKASI_DEFAULT', _di.lokasi, now],
  ]);
}
// ══════════════════════════════════════════════════════
// KONFIGURASI
// ══════════════════════════════════════════════════════
function getKonfigurasi(token) {
  try {
    _auth(token);
    var sheet = _getSheet(CONFIG.SHEETS.CONFIG);
    var vals = sheet.getDataRange().getValues();
    var cfg = {};
    for (var i = 1; i < vals.length; i++) {
      var k = _str(vals[i][0]);
      var v = _cfgValToStr(vals[i][1]);
      if (k) cfg[k] = v;
    }
    // FIX v6.8: sertakan info apakah validasi radius GPS SEDANG AKTIF ('menu
    // Pengaturan') atau NONAKTIF ('belum diatur') supaya admin bisa lihat langsung
    // di menu Pengaturan tanpa harus menebak-nebak kenapa ASN gagal/berhasil absen.
    // Dipakai juga cek lokasi sebenarnya lewat _cekLokasiApel supaya konsisten
    // dengan logika yang benar-benar dipakai saat ASN absen.
    var cekAktif = _cekLokasiApel(null, null);
    delete cfg['DEFAULT_PASSWORD'];
    if (_TENANT) {
      cfg._OPD_KODE = _TENANT.kode;
      cfg._OPD_NAMA = _TENANT.nama;
    }
    cfg._SUMBER_LOKASI_AKTIF = cekAktif.sumber || 'tidak ada';
    cfg._RADIUS_AKTIF = cekAktif.radius || '';
    return { success: true, data: cfg };
  } catch (e) {
    return _err('Gagal ambil konfigurasi: ' + e.message);
  }
}
// FIX: ditambahkan LockService supaya kalau ada 2 proses simpan konfigurasi
// (misal 2 admin, atau tab admin dibuka dobel) berjalan hampir bersamaan,
// tidak saling menimpa/menghilangkan nilai yang baru saja disimpan --
// termasuk JAM_APEL_PAGI / JAM_APEL_SORE.
function simpanKonfigurasi(token, data) {
  var lock = _kunciSkrip();
  try {
    lock.waitLock(10000);
  } catch (eLock) {
    return _err('Sistem sedang memproses simpanan lain, coba simpan lagi beberapa detik.');
  }
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') {
      return _err('Akses ditolak');
    }
    if (!data || typeof data !== 'object') {
      return _err('Data tidak valid');
    }
    delete data['DEFAULT_PASSWORD'];
    // v9.2: kunci sistem multi-OPD tidak boleh diubah dari menu Pengaturan (hanya oleh sistem/Admin Pemda)
    ['SPREADSHEET_ID', 'FOLDER_ID', 'SCHEMA_VERSION', 'SHEETS_READY', 'LAST_BACKUP'].forEach(function (kk) {
      delete data[kk];
    });
    // FIX v6.4: cegah admin menyimpan Titik Kantor yang koordinatnya tidak wajar
    // (Latitude/Longitude tertukar, salah ketik, atau lupa tanda minus). Sebelumnya
    // nilai apa pun diterima mentah-mentah, sehingga kalau salah ketik sekali saja,
    // SEMUA ASN akan selalu gagal absen "di luar radius" dengan jarak yang tidak
    // masuk akal (ratusan/ribuan km) sampai ada yang sadar dan mengecek konfigurasi.
    if (data.KANTOR_LAT !== undefined || data.KANTOR_LNG !== undefined) {
      var latCek = data.KANTOR_LAT !== undefined ? data.KANTOR_LAT : _getCfgVal('KANTOR_LAT', '');
      var lngCek = data.KANTOR_LNG !== undefined ? data.KANTOR_LNG : _getCfgVal('KANTOR_LNG', '');
      if (_str(latCek) !== '' && _str(lngCek) !== '') {
        var pesanErrKoor = _validasiKoordinatKantor(latCek, lngCek);
        if (pesanErrKoor) {
          return _err(
            'Titik Kantor tidak disimpan -- ' +
              pesanErrKoor +
              ' Buka Google Maps, klik-kanan/tahan titik kantor, salin angka "Latitude, Longitude" ' +
              'persis urutannya (jangan dibalik), lalu tempel ke kolom yang sesuai.',
          );
        }
      }
    }
    // v9.20: validasi jendela jam Absen Mandiri di server (jangan hanya andalkan form di browser):
    // bila salah satu jam dikirim, keempatnya harus terisi format HH:mm dan batas > mulai.
    var kJam = ['JAM_MULAI_ABSEN_PAGI', 'JAM_BATAS_ABSEN_PAGI', 'JAM_MULAI_ABSEN_SORE', 'JAM_BATAS_ABSEN_SORE'];
    var adaJam = kJam.some(function (kk) {
      return data[kk] !== undefined;
    });
    if (adaJam) {
      var jm = {};
      for (var q = 0; q < kJam.length; q++) {
        var vJam = data[kJam[q]] !== undefined ? data[kJam[q]] : _getCfgVal(kJam[q], '');
        var mnt = _menitDariJam(vJam);
        if (mnt === null) {
          return _err('Jam absen tidak disimpan: ' + kJam[q] + ' kosong atau format tidak valid (gunakan HH:mm, contoh 07:30). Isi keempat jam absen.');
        }
        jm[kJam[q]] = mnt;
      }
      if (jm.JAM_BATAS_ABSEN_PAGI <= jm.JAM_MULAI_ABSEN_PAGI) return _err('Jam absen tidak disimpan: batas Absen Pagi harus lebih besar dari jam mulai.');
      if (jm.JAM_BATAS_ABSEN_SORE <= jm.JAM_MULAI_ABSEN_SORE) return _err('Jam absen tidak disimpan: batas Absen Sore harus lebih besar dari jam mulai.');
    }
    var sheet = _getSheet(CONFIG.SHEETS.CONFIG);
    var vals = sheet.getDataRange().getValues();
    var now = _nowStr();
    for (var key in data) {
      var found = false;
      for (var i = 1; i < vals.length; i++) {
        if (_str(vals[i][0]) === _str(key)) {
          sheet.getRange(i + 1, 2).setNumberFormat('@'); // paksa kolom Value jadi teks
          sheet.getRange(i + 1, 2, 1, 2).setValues([[_str(data[key]), now]]);
          vals[i][1] = _str(data[key]);
          found = true;
          break;
        }
      }
      if (!found) {
        sheet.appendRow([_str(key), _str(data[key]), now]);
        var lastRow = sheet.getLastRow();
        sheet.getRange(lastRow, 2).setNumberFormat('@'); // paksa kolom Value baris baru jadi teks
        vals.push([_str(key), _str(data[key]), now]);
      }
    }
    SpreadsheetApp.flush();
    _log(sess.username, 'SIMPAN_KONFIGURASI', Object.keys(data).join(', '));
    return { success: true, message: 'Konfigurasi berhasil disimpan' };
  } catch (e) {
    return _err('Gagal simpan konfigurasi: ' + e.message);
  } finally {
    lock.releaseLock();
  }
}
// v9.10: memo pembacaan Config per eksekusi. Aktif HANYA untuk endpoint baca-berat (lihat
// _CFG_MEMO_FUNCS di gateway); setiap akses lain ke sheet Config lewat _getSheet() membuang memo.
var _cfgMemo = null,
  _cfgMemoAktif = false;
function _getCfgVal(key, defaultVal) {
  try {
    var vals;
    if (_cfgMemoAktif) {
      var ssX = _ss(),
        sidX = ssX.getId();
      if (!_cfgMemo || _cfgMemo.id !== sidX) {
        var shX = ssX.getSheetByName(CONFIG.SHEETS.CONFIG);
        if (!shX) {
          shX = _getSheet(CONFIG.SHEETS.CONFIG);
        }
        _cfgMemo = { id: sidX, vals: shX.getDataRange().getValues() };
      }
      vals = _cfgMemo.vals;
    } else {
      var sheet = _getSheet(CONFIG.SHEETS.CONFIG);
      vals = sheet.getDataRange().getValues();
    }
    for (var i = 1; i < vals.length; i++) {
      if (_str(vals[i][0]) === _str(key)) {
        var val = _cfgValToStr(vals[i][1]);
        return val || defaultVal;
      }
    }
  } catch (e) {}
  return defaultVal || '';
}
// BARU: konversi nilai Config yang mungkin ter-auto-convert Sheets jadi Date
// (khususnya kolom jam seperti JAM_MULAI_ABSEN_PAGI, JAM_APEL_PAGI, dll)
function _cfgValToStr(raw) {
  if (raw instanceof Date) {
    if (isNaN(raw.getTime())) return '';
    // Sheets menyimpan nilai JAM sebagai serial time dgn tanggal basis 1899 -> format HH:mm
    if (raw.getFullYear() <= 1899) {
      return Utilities.formatDate(raw, CONFIG.TIMEZONE, 'HH:mm');
    }
    return Utilities.formatDate(raw, CONFIG.TIMEZONE, 'dd/MM/yyyy');
  }
  return _str(raw);
}
// ══════════════════════════════════════════════════════
// FIX v6.1: JENDELA JAM ABSEN MANDIRI
// Admin bisa mengatur jam mulai & batas absen mandiri untuk sesi Pagi
// (mis. mulai 07:30, batas 08:00) dan sesi Sore/Pulang (mis. mulai 16:00,
// batas 17:00). Di luar jendela ini, ASN tidak bisa Absen Mandiri sendiri
// dan harus menghubungi admin untuk input manual. Pengaturan ini HANYA
// berlaku untuk Absen Mandiri individu ASN (submitAbsenMandiri) -- checklist
// admin (simpanBatchApelPagi/simpanBatchApelSore) tidak dibatasi jam ini.
// v9.20: Kalau admin OPD belum mengisi jam (kosong/tidak valid), Absen Mandiri
// DITOLAK untuk semua ASN sampai admin menyimpan jam di menu Pengaturan.
// ══════════════════════════════════════════════════════
function _menitDariJam(str) {
  str = String(str || '').trim();
  var m = str.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  var h = parseInt(m[1], 10),
    mi = parseInt(m[2], 10);
  if (isNaN(h) || isNaN(mi)) return null;
  return h * 60 + mi;
}
function _cekJendelaAbsen(sesi) {
  var mulaiKey = sesi === 'PAGI' ? 'JAM_MULAI_ABSEN_PAGI' : 'JAM_MULAI_ABSEN_SORE';
  var batasKey = sesi === 'PAGI' ? 'JAM_BATAS_ABSEN_PAGI' : 'JAM_BATAS_ABSEN_SORE';
  var mulaiStr = _getCfgVal(mulaiKey, '');
  var batasStr = _getCfgVal(batasKey, '');
  var mulaiMin = _menitDariJam(mulaiStr);
  var batasMin = _menitDariJam(batasStr);
  var namaSesi = sesi === 'PAGI' ? 'Pagi' : 'Sore';
  // v9.20: WAJIB diatur admin OPD. Jam belum diatur / tidak valid -> absen mandiri DITOLAK
  // (sebelumnya dianggap tidak dibatasi sehingga ASN bisa absen kapan saja).
  if (mulaiMin === null || batasMin === null) {
    return {
      ok: false,
      kode: 'JAM_BELUM_DIATUR',
      message: 'Absen ' + namaSesi + ' mandiri belum dapat dilakukan: jam absen belum diatur oleh admin OPD. Silakan hubungi admin OPD Anda.',
    };
  }
  if (batasMin <= mulaiMin) {
    return {
      ok: false,
      kode: 'JAM_TIDAK_VALID',
      message: 'Absen ' + namaSesi + ' mandiri belum dapat dilakukan: pengaturan jam absen tidak valid (batas harus lebih besar dari jam mulai). Silakan hubungi admin OPD Anda.',
    };
  }
  var jamSekarang = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'HH:mm');
  var nowMin = _menitDariJam(jamSekarang);
  // Jam server tidak terbaca -> tolak (gagal aman), jangan diloloskan
  if (nowMin === null) return { ok: false, kode: 'JAM_TIDAK_TERBACA', message: 'Jam server tidak dapat dibaca. Coba lagi beberapa saat.' };
  if (nowMin < mulaiMin || nowMin > batasMin) {
    return {
      ok: false,
      kode: 'DI_LUAR_JAM',
      message:
        'Absen ' +
        (sesi === 'PAGI' ? 'Pagi' : 'Sore') +
        ' mandiri hanya bisa dilakukan pukul ' +
        mulaiStr +
        ' - ' +
        batasStr +
        ' ' +
        CONFIG.TIMEZONE_LABEL +
        '. Sekarang pukul ' +
        jamSekarang +
        ' ' +
        CONFIG.TIMEZONE_LABEL +
        '. Jika di luar jam ini, hubungi admin untuk input manual.',
    };
  }
  return { ok: true };
}
// Dipakai frontend (getStatusAbsenSaya) untuk menampilkan info jendela jam.
function _getJendelaAbsenSemua() {
  function _satu(kMulai, kBatas) {
    var m = _getCfgVal(kMulai, ''),
      b = _getCfgVal(kBatas, '');
    var mm = _menitDariJam(m),
      bm = _menitDariJam(b);
    return { mulai: m, batas: b, diatur: mm !== null && bm !== null && bm > mm };
  }
  var p = _satu('JAM_MULAI_ABSEN_PAGI', 'JAM_BATAS_ABSEN_PAGI');
  var so = _satu('JAM_MULAI_ABSEN_SORE', 'JAM_BATAS_ABSEN_SORE');
  return { pagi: p, sore: so, diatur: p.diatur && so.diatur };
}
// ══════════════════════════════════════════════════════
// HARI LIBUR
// ══════════════════════════════════════════════════════
function getHariLibur(token, filter) {
  try {
    _auth(token);
    filter = filter || {};
    var data = _rows(CONFIG.SHEETS.HARI_LIBUR);
    if (filter.tahun) {
      data = data.filter(function (r) {
        var p = String(r.Tanggal || '').split('/');
        return p.length === 3 && p[2] === String(filter.tahun);
      });
    }
    data.sort(function (a, b) {
      return _parseDate(a.Tanggal) - _parseDate(b.Tanggal);
    });
    return { success: true, data: data };
  } catch (e) {
    return _err('Gagal ambil hari libur: ' + e.message);
  }
}
function tambahHariLibur(token, data) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') {
      return _err('Akses ditolak');
    }
    if (!data || !data.tanggal) {
      return _err('Tanggal wajib diisi');
    }
    var tgl = _normalizeTanggal(data.tanggal);
    var ket = _str(data.keterangan || 'Hari Libur');
    // Cegah duplikat tanggal
    var existing = _rows(CONFIG.SHEETS.HARI_LIBUR);
    for (var i = 0; i < existing.length; i++) {
      if (_normalizeTanggal(existing[i].Tanggal) === tgl) {
        return _err('Tanggal ' + tgl + ' sudah terdaftar sebagai hari libur');
      }
    }
    var sheet = _getSheet(CONFIG.SHEETS.HARI_LIBUR);
    sheet.appendRow([_genID(), tgl, ket, _nowStr()]);
    SpreadsheetApp.flush();
    _log(sess.username, 'TAMBAH_HARI_LIBUR', tgl + ' - ' + ket);
    return { success: true, message: 'Hari libur ' + tgl + ' berhasil ditambahkan' };
  } catch (e) {
    return _err('Gagal tambah hari libur: ' + e.message);
  }
}
function hapusHariLibur(token, id) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') {
      return _err('Akses ditolak');
    }
    var sheet = _getSheet(CONFIG.SHEETS.HARI_LIBUR);
    var vals = sheet.getDataRange().getValues();
    for (var i = 1; i < vals.length; i++) {
      if (String(vals[i][0]).trim() === String(id).trim()) {
        var tgl = String(vals[i][1] || '');
        sheet.deleteRow(i + 1);
        SpreadsheetApp.flush();
        _log(sess.username, 'HAPUS_HARI_LIBUR', tgl);
        return { success: true, message: 'Hari libur ' + tgl + ' berhasil dihapus' };
      }
    }
    return _err('Data hari libur tidak ditemukan');
  } catch (e) {
    return _err('Gagal hapus hari libur: ' + e.message);
  }
}
// Helper: cek apakah suatu tanggal (dd/MM/yyyy) adalah hari libur terdaftar
function _isHariLibur(tglNorm) {
  try {
    var data = _rows(CONFIG.SHEETS.HARI_LIBUR);
    for (var i = 0; i < data.length; i++) {
      if (_normalizeTanggal(data[i].Tanggal) === tglNorm) return true;
    }
    return false;
  } catch (e) {
    return false;
  }
}
// Helper: cek apakah suatu tanggal adalah weekend (Sabtu/Minggu)
function _isWeekend(tglNorm) {
  try {
    var d = _parseDate(tglNorm);
    var dy = d.getDay();
    return dy === 0 || dy === 6;
  } catch (e) {
    return false;
  }
}
// ══════════════════════════════════════════════════════
// MIGRASI: Tambah key PELAPOR_* jika belum ada di Config
// Jalankan SEKALI manual dari editor Apps Script
// ══════════════════════════════════════════════════════
function migrasiTambahPelaporConfig() {
  var sheet = _getSheet(CONFIG.SHEETS.CONFIG);
  var vals = sheet.getDataRange().getValues();
  var now = _nowStr();
  var existingKeys = {};
  for (var i = 1; i < vals.length; i++) {
    existingKeys[String(vals[i][0]).trim()] = true;
  }
  var defaults = {
    PELAPOR_NAMA: 'NAMA PELAPOR',
    PELAPOR_NIP: '',
    PELAPOR_PANGKAT: 'Ahli Pertama',
  };
  var added = [];
  for (var key in defaults) {
    if (!existingKeys[key]) {
      sheet.appendRow([key, defaults[key], now]);
      added.push(key);
    }
  }
  SpreadsheetApp.flush();
  var msg = added.length ? 'Berhasil tambah: ' + added.join(', ') : 'Semua key PELAPOR_* sudah ada, tidak ada perubahan';
  Logger.log(msg);
  try {
    SpreadsheetApp.getUi().alert(msg);
  } catch (e) {}
  return { success: true, message: msg };
}
// ══════════════════════════════════════════════════════
// AUTENTIKASI
// ══════════════════════════════════════════════════════
function _sessionCache() {
  return CacheService.getScriptCache();
}
function _auth(token) {
  if (!token) {
    throw new Error('Token tidak disertakan, silakan login ulang');
  }
  var raw = _sessionCache().get('SESS_' + token);
  if (!raw) {
    throw new Error('Sesi berakhir, silakan login kembali');
  }
  var _s = JSON.parse(raw);
  // v9.16: umur sesi MUTLAK sejak login; aktivitas tidak lagi memperpanjang tanpa batas.
  if (_s.loginAt && !_sesiMasihBerlaku(_s)) {
    _sessionCache().remove('SESS_' + token);
    throw new Error('Sesi berakhir, silakan login kembali');
  }
  _sessionCache().put('SESS_' + token, raw, CONFIG.SESSION_EXPIRY);
  // v9.0: pasang konteks OPD dari sesi (ditentukan server saat login, tidak bisa diubah dari browser)
  _terapkanSesiTenant(_s);
  return _s;
}
// ══════════════════════════════════════════════════════
// HELPER JENJANG JABATAN
// ══════════════════════════════════════════════════════
function _getJenjang(jabatan) {
  if (!jabatan) return 50;
  var j = String(jabatan).toUpperCase().trim();
  for (var key in CONFIG.JENJANG_JABATAN) {
    if (j.indexOf(key) >= 0) return CONFIG.JENJANG_JABATAN[key];
  }
  return 50;
}
function _sortByJenjang(arr) {
  return arr.sort(function (a, b) {
    var ja = _getJenjang(a.Jabatan || a.jabatan || '');
    var jb = _getJenjang(b.Jabatan || b.jabatan || '');
    if (ja !== jb) return ja - jb;
    return (a.Nama || a.nama || '').localeCompare(b.Nama || b.nama || '');
  });
}
// ══════════════════════════════════════════════════════
// GENERATE ID PEGAWAI BERURUTAN ID-Peg.001
// ══════════════════════════════════════════════════════
var _pegIdByNipCache = null;
function _getPegIdByNip(nip) {
  nip = String(nip || '').trim();
  if (!nip) return _genID();
  if (_pegIdByNipCache === null) {
    _pegIdByNipCache = {};
    try {
      var sheet = _getSheet(CONFIG.SHEETS.PEGAWAI);
      var lastRow = sheet.getLastRow();
      if (lastRow >= 2) {
        var vals = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
        for (var i = 0; i < vals.length; i++) {
          var id = String(vals[i][0] || '').trim();
          var n = String(vals[i][1] || '').trim();
          if (n) _pegIdByNipCache[n] = id || 'ID-Peg.' + String(i + 1).padStart(3, '0');
        }
      }
    } catch (e) {
      Logger.log('_getPegIdByNip cache build error: ' + e.message);
    }
  }
  if (_pegIdByNipCache[nip]) return _pegIdByNipCache[nip];
  return 'ID-Peg.UNKNOWN';
}
function _genPegawaiID() {
  try {
    return _idBerikut(CONFIG.SHEETS.PEGAWAI, 'ID-Peg.', 3);
  } catch (e) {
    Logger.log('_genPegawaiID error: ' + e.message);
    return 'ID-Peg.' + Utilities.getUuid().replace(/-/g, '').substring(0, 6).toUpperCase();
  }
}
// ══════════════════════════════════════════════════════
// PEGAWAI
// ══════════════════════════════════════════════════════
function getPegawai(token, filter) {
  try {
    _auth(token);
    filter = filter || {};
    var sheet = _getSheet(CONFIG.SHEETS.PEGAWAI);
    var lastRow = sheet.getLastRow();
    var lastCol = sheet.getLastColumn();
    if (lastRow < 2 || lastCol < 1) {
      return { success: true, data: [] };
    }
    var vals = sheet.getRange(1, 1, lastRow, lastCol).getValues();
    var hdrs = vals[0];
    var ci = {};
    for (var h = 0; h < hdrs.length; h++) {
      var hk = String(hdrs[h]).trim();
      if (hk) ci[hk] = h;
    }
    var idCol = ci['ID'] !== undefined ? ci['ID'] : 0;
    var nipCol = ci['NIP'] !== undefined ? ci['NIP'] : 1;
    var namaCol = ci['Nama'] !== undefined ? ci['Nama'] : 2;
    var data = [];
    for (var i = 1; i < vals.length; i++) {
      var row = vals[i];
      var nama = String(row[namaCol] !== undefined ? row[namaCol] : '').trim();
      var nip = String(row[nipCol] !== undefined ? row[nipCol] : '').trim();
      if (!nama && !nip) continue;
      var obj = {};
      for (var j = 0; j < hdrs.length; j++) {
        var hKey = String(hdrs[j]).trim();
        if (hKey) {
          obj[hKey] = row[j] !== undefined && row[j] !== null ? String(row[j]) : '';
        }
      }
      // Pastikan ID berformat ID-Peg.xxx, generate jika kosong/tidak valid
      if (!obj['ID'] || obj['ID'].trim() === '' || !obj['ID'].match(/^ID-Peg\./i)) {
        var newId = _genPegawaiID();
        obj['ID'] = newId;
        try {
          sheet.getRange(i + 1, idCol + 1).setValue(newId);
        } catch (ee) {}
      }
      if (!obj['Status'] || obj['Status'].trim() === '') obj['Status'] = 'AKTIF';
      if (!obj['StatusVerifikasi'] || obj['StatusVerifikasi'].trim() === '') obj['StatusVerifikasi'] = 'BELUM';
      obj['KekuranganData'] = _pegKekuranganData(obj).join(', '); // v9.17: UI Verifikasi memakai aturan yang sama dengan server
      if (!obj['JenjangJabatan']) obj['JenjangJabatan'] = String(_getJenjang(obj['Jabatan']));
      data.push(obj);
    }
    if (filter.unitKerja && filter.unitKerja.trim()) {
      var fUnit = filter.unitKerja.trim();
      data = data.filter(function (r) {
        return String(r.UnitKerja || '').trim() === fUnit;
      });
    }
    if (filter.status && filter.status.trim()) {
      var fStatus = filter.status.trim();
      data = data.filter(function (r) {
        return String(r.Status || '').trim() === fStatus;
      });
    }
    data.sort(function (a, b) {
      var ua = String(a.UnitKerja || ''),
        ub = String(b.UnitKerja || '');
      if (ua !== ub) return ua.localeCompare(ub);
      var ja = _getJenjang(a.Jabatan),
        jb = _getJenjang(b.Jabatan);
      if (ja !== jb) return ja - jb;
      return (a.Nama || '').localeCompare(b.Nama || '');
    });
    return { success: true, data: data };
  } catch (e) {
    Logger.log('getPegawai ERROR: ' + e.message);
    return _err('Gagal ambil pegawai: ' + e.message);
  }
}
function tambahPegawai(token, data) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') return _err('Akses ditolak. Hanya Admin.');
    if (!data || typeof data !== 'object') {
      return _err('Data tidak valid');
    }
    var nama = _str(data.nama || data.Nama || '');
    var nip = _str(data.nip || data.NIP || '');
    var unitKerja = _str(data.unitKerja || data.UnitKerja || data.unit || '');
    var pangkat = _str(data.pangkat || data.Pangkat || '');
    var golongan = _str(data.golongan || data.Golongan || '');
    var jabatan = _str(data.jabatan || data.Jabatan || '');
    var jenjang = String(_getJenjang(jabatan));
    var status = _str(data.status || data.Status || 'AKTIF').toUpperCase();
    if (status !== 'AKTIF' && status !== 'NONAKTIF') status = 'AKTIF';
    if (!nama) {
      return _err('Nama pegawai wajib diisi');
    }
    if (!nip) {
      return _err('NIP wajib diisi');
    }
    if (!unitKerja) {
      return _err('Unit Kerja wajib diisi');
    }
    // v10.0: NIP yang masih AKTIF di OPD lain harus lewat menu Mutasi Pegawai
    var _errLintas = typeof _mutCekNipLintasOpd === 'function' ? _mutCekNipLintasOpd(nip, _tenantKode()) : '';
    if (_errLintas) return _err(_errLintas);
    var _atasanTambah = _str(data.atasanNIP || data.AtasanNIP || '');
    var _errAt = _atasanValidasi(nip, _atasanTambah);
    if (_errAt) return _err(_errAt);
    var sheet = _getSheet(CONFIG.SHEETS.PEGAWAI);
    var lastRow = sheet.getLastRow();
    if (lastRow >= 2) {
      var checkVals = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
      for (var i = 0; i < checkVals.length; i++) {
        if (String(checkVals[i][0] || '').trim() === nip) {
          return _err('NIP ' + nip + ' sudah terdaftar');
        }
      }
    }
    var now = _nowStr();
    var newId = _genPegawaiID();
    sheet.appendRow([newId, nip, nama, pangkat, golongan, jabatan, unitKerja, jenjang, status, now, now]);
    try {
      // v9.17: pegawai baru berstatus verifikasi BELUM
      var _cv = _pegKolomPastikan(sheet, PEG_KOLOM_VERIF);
      sheet.getRange(sheet.getLastRow(), _cv['StatusVerifikasi'] + 1).setValue('BELUM');
    } catch (eV) {
      Logger.log('tambahPegawai: kolom verifikasi: ' + eV.message);
    }
    if (_atasanTambah) {
      try {
        var _ca = _pegKolomPastikan(sheet, PEG_KOLOM_ATASAN);
        sheet.getRange(sheet.getLastRow(), _ca['AtasanNIP'] + 1).setNumberFormat('@').setValue(_atasanTambah);
      } catch (eA) {
        Logger.log('tambahPegawai: kolom atasan: ' + eA.message);
      }
    }
    if (typeof _mutIndeksSet === 'function') _mutIndeksSet(nip, nama, _tenantKode(), status);
    SpreadsheetApp.flush();
    _log(sess.username, 'TAMBAH_PEGAWAI', 'ID:' + newId + ' Nama:' + nama + ' NIP:' + nip);
    return { success: true, message: 'Pegawai ' + nama + ' berhasil ditambahkan', id: newId };
  } catch (e) {
    Logger.log('tambahPegawai ERROR: ' + e.message);
    return _err('Gagal tambah pegawai: ' + e.message);
  }
}
function updatePegawai(token, id, data) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') return _err('Akses ditolak. Hanya Admin.');
    if (!data || typeof data !== 'object') {
      return _err('Data tidak valid');
    }
    if (!id) {
      return _err('ID/NIP tidak disertakan');
    }
    var nama = _str(data.nama || data.Nama || '');
    var nip = _str(data.nip || data.NIP || '');
    var unitKerja = _str(data.unitKerja || data.UnitKerja || '');
    var pangkat = _str(data.pangkat || data.Pangkat || '');
    var golongan = _str(data.golongan || data.Golongan || '');
    var jabatan = _str(data.jabatan || data.Jabatan || '');
    var jenjang = String(_getJenjang(jabatan));
    var status = _str(data.status || data.Status || 'AKTIF').toUpperCase();
    if (!nama) {
      return _err('Nama wajib diisi');
    }
    if (!nip) {
      return _err('NIP wajib diisi');
    }
    if (!unitKerja) {
      return _err('Unit Kerja wajib diisi');
    }
    if (status !== 'AKTIF' && status !== 'NONAKTIF') status = 'AKTIF';
    // v9.18: atasan langsung manual (kosong = otomatis). Tidak dikirim = tidak diubah.
    var _adaAtasan = data.atasanNIP !== undefined || data.AtasanNIP !== undefined;
    var _atasanBaru = _adaAtasan ? _str(data.atasanNIP !== undefined ? data.atasanNIP : data.AtasanNIP) : null;
    if (_adaAtasan) {
      var _errAt = _atasanValidasi(nip, _atasanBaru);
      if (_errAt) return _err(_errAt);
    }
    var sheet = _getSheet(CONFIG.SHEETS.PEGAWAI);
    var vals = sheet.getDataRange().getValues();
    var hdrs = vals[0];
    var ci = {};
    for (var h = 0; h < hdrs.length; h++) {
      ci[String(hdrs[h]).trim()] = h;
    }
    var idIdx = ci['ID'] !== undefined ? ci['ID'] : 0;
    var nipIdx = ci['NIP'] !== undefined ? ci['NIP'] : 1;
    for (var i = 1; i < vals.length; i++) {
      var rowId = String(vals[i][idIdx] || '').trim();
      var rowNip = String(vals[i][nipIdx] || '').trim();
      if (rowId === String(id).trim() || rowNip === String(id).trim()) {
        var _blkU = typeof _mutBlokUbahPegawai === 'function' ? _mutBlokUbahPegawai(vals[i], ci) : '';
        if (_blkU) return _err(_blkU);
        var createdAt = String(vals[i][ci['CreatedAt'] !== undefined ? ci['CreatedAt'] : 9] || _nowStr());
        sheet.getRange(i + 1, 2, 1, 10).setValues([[nip, nama, pangkat, golongan, jabatan, unitKerja, jenjang, status, createdAt, _nowStr()]]);
        SpreadsheetApp.flush();
        // v9.18: simpan atasan manual; bila NIP pegawai ini berubah, rujukan AtasanNIP milik bawahannya ikut diperbarui
        try {
          var _ca = null;
          if (_atasanBaru !== null) {
            _ca = _pegKolomPastikan(sheet, PEG_KOLOM_ATASAN);
            sheet.getRange(i + 1, _ca['AtasanNIP'] + 1).setNumberFormat('@').setValue(_atasanBaru);
          }
          if (rowNip && rowNip !== nip) {
            var _colA = _ca ? _ca['AtasanNIP'] : ci['AtasanNIP'];
            var _lr = sheet.getLastRow();
            if (_colA !== undefined && _lr >= 2) {
              var _rg = sheet.getRange(2, _colA + 1, _lr - 1, 1), _av = _rg.getValues(), _ubah = false;
              for (var _k = 0; _k < _av.length; _k++) {
                if (String(_av[_k][0] || '').trim() === rowNip) {
                  _av[_k][0] = nip;
                  _ubah = true;
                }
              }
              if (_ubah) {
                _rg.setNumberFormat('@');
                _rg.setValues(_av);
              }
            }
          }
        } catch (eAt) {
          Logger.log('updatePegawai: atasan: ' + eAt.message);
        }
        // v9.17: bila data kepegawaian berubah, verifikasi dikembalikan ke BELUM (perlu diverifikasi ulang)
        var _g = function (k, d) {
          return String(vals[i][ci[k] !== undefined ? ci[k] : d] || '').trim();
        };
        var _resetV = false;
        if (_g('NIP', 1) !== nip || _g('Nama', 2) !== nama || _g('Pangkat', 3) !== pangkat || _g('Golongan', 4) !== golongan || _g('Jabatan', 5) !== jabatan || _g('UnitKerja', 6) !== unitKerja) {
          try {
            var lamaV = ci['StatusVerifikasi'] !== undefined ? String(vals[i][ci['StatusVerifikasi']] || '').trim().toUpperCase() : '';
            if (lamaV === 'TERVERIFIKASI') {
              var cv = _pegKolomPastikan(sheet, PEG_KOLOM_VERIF);
              sheet.getRange(i + 1, cv['StatusVerifikasi'] + 1, 1, 3).setValues([['BELUM', '', '']]);
              _resetV = true;
            }
          } catch (eR) {
            Logger.log('updatePegawai: reset verifikasi: ' + eR.message);
          }
        }
        _syncRekapPegawai(nip, nama, unitKerja, jabatan);
        _syncApelPegawai(CONFIG.SHEETS.APEL_PAGI, nip, nama, unitKerja, jabatan);
        _syncApelPegawai(CONFIG.SHEETS.APEL_SORE, nip, nama, unitKerja, jabatan);
        if (typeof _mutIndeksSinkronStatus === 'function') _mutIndeksSinkronStatus(nip, status);
        _log(sess.username, 'UPDATE_PEGAWAI', 'ID:' + id + ' Nama:' + nama);
        return { success: true, message: 'Data pegawai ' + nama + ' berhasil diperbarui' + (_resetV ? '. Status verifikasi dikembalikan ke BELUM karena data berubah; perlu diverifikasi ulang.' : ''), verifikasiDireset: _resetV };
      }
    }
    return _err('Data pegawai tidak ditemukan');
  } catch (e) {
    Logger.log('updatePegawai ERROR: ' + e.message);
    return _err('Gagal update pegawai: ' + e.message);
  }
}
function deletePegawai(token, id) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') return _err('Akses ditolak. Hanya Admin.');
    var sheet = _getSheet(CONFIG.SHEETS.PEGAWAI);
    var vals = sheet.getDataRange().getValues();
    var hdrs = vals[0];
    var ci = {};
    for (var h = 0; h < hdrs.length; h++) {
      ci[String(hdrs[h]).trim()] = h;
    }
    var idIdx = ci['ID'] !== undefined ? ci['ID'] : 0;
    var nipIdx = ci['NIP'] !== undefined ? ci['NIP'] : 1;
    for (var i = 1; i < vals.length; i++) {
      var rowId = String(vals[i][idIdx] || '').trim();
      var rowNip = String(vals[i][nipIdx] || '').trim();
      if (rowId === String(id).trim() || rowNip === String(id).trim()) {
        var nama = String(vals[i][ci['Nama'] !== undefined ? ci['Nama'] : 2] || '');
        var _blkH = typeof _mutBlokUbahPegawai === 'function' ? _mutBlokUbahPegawai(vals[i], ci) : '';
        if (_blkH) return _err(_blkH);
        var _blkR = typeof _mutCekBolehHapus === 'function' ? _mutCekBolehHapus(rowNip) : '';
        if (_blkR) return _err(_blkR);
        sheet.deleteRow(i + 1);
        if (typeof _mutIndeksKeluar === 'function') _mutIndeksKeluar(rowNip, _tenantKode());
        SpreadsheetApp.flush();
        _log(sess.username, 'HAPUS_PEGAWAI', 'ID:' + id + ' Nama:' + nama);
        return { success: true, message: 'Pegawai ' + nama + ' berhasil dihapus' };
      }
    }
    return _err('Data pegawai tidak ditemukan');
  } catch (e) {
    Logger.log('deletePegawai ERROR: ' + e.message);
    return _err('Gagal hapus pegawai: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════
// SIMPAN APEL BATCH
// ══════════════════════════════════════════════════════
function simpanBatchApelPagi(token, payload) {
  try {
    var sess = _auth(token);
    // FIX KEAMANAN: sebelumnya fungsi ini TIDAK mengecek role, padahal ini adalah
    // endpoint checklist massal ADMIN yang sengaja TIDAK dibatasi jendela jam absen
    // (lihat komentar _cekJendelaAbsen di atas). Tanpa cek role ini, ASN mana pun
    // yang punya token login bisa memanggil fungsi ini langsung (mis. lewat console
    // browser) untuk mencatat absen kapan saja, sehingga kunci jam Absen Mandiri
    // (submitAbsenMandiri) bisa dilewati sepenuhnya. Sekarang dikunci khusus ADMIN.
    if (sess.role !== 'ADMIN') return _err('Akses ditolak. Checklist Apel Pagi hanya bisa dilakukan oleh Admin.');
    if (!payload) {
      return _err('Payload tidak ada');
    }
    if (!payload.tanggal) {
      return _err('Tanggal wajib diisi');
    }
    if (!payload.pegawai || !Array.isArray(payload.pegawai) || payload.pegawai.length === 0) {
      return _err('Tidak ada data pegawai');
    }
    var tgl = String(payload.tanggal);
    var hari = _hari(tgl);
    var jam = String(payload.jam || _jamNow());
    Logger.log('[PAGI v6.0] Mulai simpan (tanpa foto). Tanggal=' + tgl + ' Pegawai=' + payload.pegawai.length);
    // ── Reset rekap untuk tanggal ini (kurangi counter lama) ──
    try {
      _resetRekapUntukTanggal(tgl, CONFIG.SHEETS.APEL_PAGI);
    } catch (e1) {
      Logger.log('[PAGI] WARNING reset rekap: ' + e1.message);
    }
    // ── Hapus data lama untuk tanggal ini ──
    try {
      _hapusDataTanggal(CONFIG.SHEETS.APEL_PAGI, tgl);
    } catch (e2) {
      Logger.log('[PAGI] WARNING hapus data lama: ' + e2.message);
    }
    // ── Build data pegawai dari spreadsheet ──
    var pegawaiData = [];
    try {
      pegawaiData = _rows(CONFIG.SHEETS.PEGAWAI);
    } catch (epeg) {
      Logger.log('[PAGI] WARNING ambil data pegawai: ' + epeg.message);
    }
    var pegMap = {};
    pegawaiData.forEach(function (p) {
      pegMap[String(p.NIP || '').trim()] = p;
    });
    // ── Susun baris data apel pagi (TANPA FOTO) ──
    var rows = [];
    var rekapData = {};
    var daftarUntukSync = [];
    for (var i = 0; i < payload.pegawai.length; i++) {
      var p = payload.pegawai[i];
      var st = String(p.status || 'alpha')
        .toLowerCase()
        .trim();
      var jenisApel = _mapStatus(st);
      var nip = String(p.nip || '').trim();
      var namaPeg = String(p.nama || '').trim();
      var unitPeg = String(p.unitKerja || '').trim();
      var jabPeg = String(p.jabatan || (pegMap[nip] ? pegMap[nip].Jabatan : '') || '').trim();
      if (!nip) continue;
      var ketIndividu = String(p.keterangan || '').trim();
      var ketBaris = ketIndividu;
      if (payload.lokasi) {
        ketBaris = ketBaris ? ketBaris + ' | Lokasi: ' + payload.lokasi : 'Lokasi: ' + payload.lokasi;
      }
      ketBaris = ketBaris + ' | Input: ' + _nowStr();
      rows.push([
        _genApelPagiID(),
        _tglToDateObj(tgl),
        hari,
        jam,
        nip,
        namaPeg,
        unitPeg,
        jabPeg,
        jenisApel,
        ketBaris,
        sess.username,
        _nowStr(),
        // Foto TIDAK disimpan di sini -- selalu lewat simpanFotoApel() -> sheet Foto
      ]);
      var rekapJenis = _jenisToRekap(jenisApel);
      rekapData[nip] = { nama: namaPeg, unitKerja: unitPeg, jabatan: jabPeg, jenis: rekapJenis };
      daftarUntukSync.push({ nip: nip, nama: namaPeg, unitKerja: unitPeg, jabatan: jabPeg, jenisApel: jenisApel });
    }
    // ── Simpan ke sheet ApelPagi ──
    if (rows.length > 0) {
      try {
        var sheet = _getSheet(CONFIG.SHEETS.APEL_PAGI);
        var lastRow = sheet.getLastRow();
        sheet.getRange(lastRow + 1, 1, rows.length, rows[0].length).setValues(rows);
        SpreadsheetApp.flush();
      } catch (eWrite) {
        Logger.log('[PAGI] ERROR tulis ke sheet: ' + eWrite.message);
        return _err('Gagal menulis ke sheet ApelPagi: ' + eWrite.message);
      }
    }
    // ── Update rekapitulasi ──
    try {
      var _entR = [];
      for (var nip2 in rekapData) {
        var rd = rekapData[nip2];
        _entR.push({ nip: nip2, nama: rd.nama, unitKerja: rd.unitKerja, jabatan: rd.jabatan, tanggal: tgl, jenis: rd.jenis, delta: 1 });
      }
      _rekapUbah(_entR); // sekali baca/tulis (dulu: baca seluruh sheet Rekap per pegawai)
    } catch (eRekap) {
      Logger.log('[PAGI] WARNING rekap: ' + eRekap.message);
    }
    _log(sess.username, 'BATCH_APEL_PAGI', tgl + ' - ' + rows.length + ' pegawai (foto disimpan terpisah)');
    // ── FIX: sinkronkan ApelSore otomatis untuk WFH/Sakit/Cuti/DL/Alpha --
    // pegawai dengan status ini TIDAK PERLU diabsen sore lagi secara manual.
    // HADIR & IZIN tetap wajib masuk checklist Apel Sore. ──
    try {
      _syncSoreOtomatisDariPagiBatch(tgl, hari, daftarUntukSync);
    } catch (eSync) {
      Logger.log('[PAGI] WARNING sync sore otomatis: ' + eSync.message);
    }
    Logger.log('[PAGI v6.0] SELESAI. Total=' + rows.length + ' baris tersimpan');
    return {
      success: true,
      message: 'Apel Pagi ' + tgl + ' berhasil disimpan (' + rows.length + ' pegawai). Jangan lupa simpan foto dokumentasi di tombol "Simpan Foto".',
      jumlah: rows.length,
    };
  } catch (e) {
    Logger.log('simpanBatchApelPagi v6.0 ERROR: ' + e.message + '\n' + (e.stack || ''));
    return _err('Gagal simpan apel pagi: ' + e.message);
  }
}
function simpanBatchApelSore(token, payload) {
  try {
    var sess = _auth(token);
    // FIX KEAMANAN: sama seperti simpanBatchApelPagi -- endpoint checklist massal ini
    // tidak dibatasi jendela jam (memang untuk keperluan admin), tapi HARUS dikunci
    // khusus ADMIN supaya tidak jadi celah bagi ASN untuk melewati batas jam Absen
    // Mandiri Sore yang sudah dikunci di menu Pengaturan.
    if (sess.role !== 'ADMIN') return _err('Akses ditolak. Checklist Apel Sore hanya bisa dilakukan oleh Admin.');
    if (!payload) {
      return _err('Payload tidak ada');
    }
    if (!payload.tanggal) {
      return _err('Tanggal wajib diisi');
    }
    if (!payload.pegawai || !Array.isArray(payload.pegawai) || payload.pegawai.length === 0) {
      return _err('Tidak ada data pegawai');
    }
    var tgl = String(payload.tanggal);
    var hari = _hari(tgl);
    var jam = String(payload.jam || _jamNow());
    Logger.log('[SORE v6.0] Mulai simpan (tanpa foto). Tanggal=' + tgl + ' Pegawai=' + payload.pegawai.length);
    // FIX: preserveSystemAuto=true -- jangan hapus/kurangi rekap baris yang sudah
    // otomatis terisi dari status Apel Pagi (WFH/Sakit/Cuti/DL/Alpha), supaya
    // admin tidak perlu mengisi ulang orang-orang yang memang tidak wajib apel sore.
    try {
      _resetRekapUntukTanggal(tgl, CONFIG.SHEETS.APEL_SORE, true);
    } catch (e1) {
      Logger.log('[SORE] WARNING reset rekap: ' + e1.message);
    }
    try {
      _hapusDataTanggal(CONFIG.SHEETS.APEL_SORE, tgl, true);
    } catch (e2) {
      Logger.log('[SORE] WARNING hapus data lama: ' + e2.message);
    }
    var pegawaiData = [];
    try {
      pegawaiData = _rows(CONFIG.SHEETS.PEGAWAI);
    } catch (epeg) {}
    var pegMap = {};
    pegawaiData.forEach(function (p) {
      pegMap[String(p.NIP || '').trim()] = p;
    });
    var tglNormSore = _normalizeTanggalSafe(tgl);
    var rows = [];
    var dilewati = 0;
    for (var i = 0; i < payload.pegawai.length; i++) {
      var p = payload.pegawai[i];
      var st = String(p.status || 'alpha')
        .toLowerCase()
        .trim();
      var jenisApel = _mapStatus(st);
      var nip = String(p.nip || '').trim();
      var namaPeg = String(p.nama || '').trim();
      var unitPeg = String(p.unitKerja || '').trim();
      var jabPeg = String(p.jabatan || (pegMap[nip] ? pegMap[nip].Jabatan : '') || '').trim();
      if (!nip) continue;
      // FIX: kalau pegawai ini SUDAH punya baris Apel Sore otomatis (mengikuti status
      // Apel Pagi-nya WFH/Sakit/Cuti/DL/Alpha), jangan tulis baris manual lagi --
      // hindari data ganda untuk NIP+tanggal yang sama.
      var sudahOtomatis = _cariBarisApel(CONFIG.SHEETS.APEL_SORE, nip, tglNormSore);
      if (sudahOtomatis && String(sudahOtomatis.obj.InputBy) === LABEL_INPUT_OTOMATIS) {
        dilewati++;
        continue;
      }
      var ketIndividu = String(p.keterangan || '').trim();
      var ketBaris = ketIndividu;
      if (payload.lokasi) {
        ketBaris = ketBaris ? ketBaris + ' | Lokasi: ' + payload.lokasi : 'Lokasi: ' + payload.lokasi;
      }
      ketBaris = ketBaris + ' | Input: ' + _nowStr();
      rows.push([
        _genApelSoreID(),
        _tglToDateObj(tgl),
        hari,
        jam,
        nip,
        namaPeg,
        unitPeg,
        jabPeg,
        jenisApel,
        ketBaris,
        sess.username,
        _nowStr(),
        // Foto TIDAK disimpan di sini -- selalu lewat simpanFotoApel() -> sheet Foto
      ]);
    }
    if (rows.length > 0) {
      try {
        var sheetSore = _getSheet(CONFIG.SHEETS.APEL_SORE);
        var lastRowS = sheetSore.getLastRow();
        sheetSore.getRange(lastRowS + 1, 1, rows.length, rows[0].length).setValues(rows);
        SpreadsheetApp.flush();
      } catch (eWrite) {
        Logger.log('[SORE] ERROR tulis ke sheet: ' + eWrite.message);
        return _err('Gagal menulis ke sheet ApelSore: ' + eWrite.message);
      }
    }
    // NOTE: tidak memanggil _rekap() di sini secara sengaja -- rekap bulanan
    // (TotalHadir/TotalSakit/dst) sudah dihitung SEKALI per hari dari sesi
    // Apel Pagi. Memanggilnya lagi di sini akan menghitung dobel untuk hari
    // yang sama (baik untuk baris manual maupun baris otomatis).
    _log(sess.username, 'BATCH_APEL_SORE', tgl + ' - ' + rows.length + ' pegawai manual, ' + dilewati + ' otomatis (foto disimpan terpisah)');
    Logger.log('[SORE v6.0] SELESAI. Total=' + rows.length + ' baris (' + dilewati + ' dilewati krn sudah otomatis)');
    return {
      success: true,
      message:
        'Apel Sore ' +
        tgl +
        ' berhasil disimpan (' +
        rows.length +
        ' pegawai manual' +
        (dilewati > 0 ? ', ' + dilewati + ' pegawai lain sudah otomatis tercatat mengikuti status Apel Pagi' : '') +
        '). Jangan lupa simpan foto dokumentasi di tombol "Simpan Foto".',
      jumlah: rows.length,
      otomatis: dilewati,
    };
  } catch (e) {
    Logger.log('simpanBatchApelSore v6.0 ERROR: ' + e.message + '\n' + (e.stack || ''));
    return _err('Gagal simpan apel sore: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════
// SIMPAN FOTO APEL (TERPISAH DARI SIMPAN ABSEN)
// ══════════════════════════════════════════════════════
function simpanFotoApel(token, payload) {
  try {
    var sess = _auth(token);
    // v8.0: ASN yang belum verifikasi HP + sidik jari tidak boleh mengunggah foto apel
    if (!_prfSudahTerverifikasi(sess)) return { success: false, kode: 'PERANGKAT_BELUM', message: 'Verifikasi HP dan sidik jari Anda belum lengkap. Lengkapi dulu sebelum absen.' };
    if (!payload) return _err('Payload tidak ada');
    if (!payload.tanggal) return _err('Tanggal wajib diisi');
    var tipe = String(payload.tipeApel || '').toUpperCase();
    if (tipe !== 'PAGI' && tipe !== 'SORE') {
      return _err('Tipe apel tidak valid (harus PAGI atau SORE)');
    }
    if (!payload.foto || typeof payload.foto !== 'string' || payload.foto.length < 200) {
      return _err('Foto belum dipilih / data foto tidak valid');
    }
    var tgl = String(payload.tanggal);
    Logger.log('[FOTO-' + tipe + '] Mulai upload. Panjang base64: ' + payload.foto.length);
    var fotoResult;
    try {
      fotoResult = _saveFotoDriveV2(payload.foto, tipe, sess.username, tgl);
    } catch (fotoEx) {
      Logger.log('[FOTO-' + tipe + '] Exception: ' + fotoEx.message);
      return _err('Gagal upload foto: ' + fotoEx.message);
    }
    if (fotoResult.error) {
      Logger.log('[FOTO-' + tipe + '] Upload GAGAL: ' + fotoResult.error);
      return _err('Gagal upload foto: ' + fotoResult.error);
    }
    var fotoURL = fotoResult.url || '';
    var fotoFileID = fotoResult.fileId || '';
    Logger.log('[FOTO-' + tipe + '] Upload OK. URL=' + fotoURL);
    // Ringkasan hadir/tidak hadir (opsional, hanya informasi tambahan di sheet Foto)
    var hadirCount = 0,
      tidakCount = 0;
    try {
      var sheetName = tipe === 'PAGI' ? CONFIG.SHEETS.APEL_PAGI : CONFIG.SHEETS.APEL_SORE;
      var rowsTgl = _rows(sheetName).filter(function (r) {
        return String(r.Tanggal) === tgl;
      });
      hadirCount = rowsTgl.filter(function (r) {
        return r.JenisApel === 'HADIR' || r.JenisApel === 'APEL' || r.JenisApel === 'WFH';
      }).length;
      tidakCount = rowsTgl.length - hadirCount;
    } catch (eCount) {
      Logger.log('[FOTO-' + tipe + '] WARNING hitung ringkasan: ' + eCount.message);
    }
    // Ganti foto lama (jika ada) utk tanggal+tipe yg sama, lalu catat foto baru
    try {
      _denganKunci(function () {
      _hapusFotoTanggalTipe(tgl, tipe);
      var fotoSheet = _getSheet(CONFIG.SHEETS.FOTO);
      fotoSheet.appendRow([
        _genID(),
        _tglToDateObj(tgl),
        tipe,
        String(sess.nip || ''),
        String(sess.nama || ''),
        String(sess.unitKerja || ''),
        fotoURL,
        fotoFileID,
        hadirCount,
        tidakCount,
        'BERHASIL',
        _nowStr(),
      ]);
      SpreadsheetApp.flush();
      }, 20000); // file Drive sudah diunggah DI LUAR kunci; kunci hanya untuk mencatat
    } catch (eWrite) {
      Logger.log('[FOTO-' + tipe + '] ERROR tulis sheet Foto: ' + eWrite.message);
      return _err('Foto terupload tapi gagal dicatat ke sheet Foto: ' + eWrite.message);
    }
    _log(sess.username, 'SIMPAN_FOTO_' + tipe, tgl + ' - Foto tersimpan (terpisah dari absen)');
    return {
      success: true,
      message: '📷 Foto Apel ' + (tipe === 'PAGI' ? 'Pagi' : 'Sore') + ' berhasil disimpan',
      fotoURL: fotoURL,
      fotoID: fotoFileID,
    };
  } catch (e) {
    Logger.log('simpanFotoApel ERROR: ' + e.message + '\n' + (e.stack || ''));
    return _err('Gagal simpan foto: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════
// REKAP FOTO DOKUMENTASI (untuk menu admin "Monitoring Riwayat
// > Rekap Foto Dokumentasi" di Index.html)
// Dipanggil dari frontend: gas('getRekapFoto', _token, {tanggal, tipeApel})
// ══════════════════════════════════════════════════════
function getRekapFoto(token, filter) {
  try {
    _auth(token);
    filter = filter || {};
    var data = _rows(CONFIG.SHEETS.FOTO);
    // Filter tanggal (format dd/MM/yyyy, sudah dikonversi di frontend lewat isoToSheet)
    var tglFilter = filter.tanggal ? _normalizeTanggalSafe(filter.tanggal) : '';
    if (tglFilter) {
      data = data.filter(function (r) {
        return _normalizeTanggalSafe(r.Tanggal || '') === tglFilter;
      });
    }
    // Filter tipe apel: 'pagi' | 'sore' | 'semua'
    var tipeApel = String(filter.tipeApel || 'semua').toUpperCase();
    if (tipeApel === 'PAGI' || tipeApel === 'SORE') {
      data = data.filter(function (r) {
        return String(r.TipeApel || '').toUpperCase() === tipeApel;
      });
    }
    // Hanya tampilkan foto yang berhasil terupload
    data = data.filter(function (r) {
      return !r.StatusFoto || String(r.StatusFoto).toUpperCase() === 'BERHASIL';
    });
    data = data.map(function (r) {
      // FotoURL kadang kosong tapi DriveFileID ada → buat link thumbnail
      var fotoUrl = r.FotoURL || '';
      if (!fotoUrl && r.DriveFileID) {
        fotoUrl = 'https://drive.google.com/thumbnail?id=' + r.DriveFileID + '&sz=w800';
      }
      // Ambil jam dari CreatedAt ('dd/MM/yyyy HH:mm:ss')
      var jam = '';
      var createdAt = String(r.CreatedAt || '');
      var jamMatch = createdAt.match(/(\d{2}:\d{2})(:\d{2})?/);
      if (jamMatch) jam = jamMatch[1];
      var hadir = r.RingkasanHadir;
      var tidak = r.RingkasanTidakHadir;
      var keterangan = '';
      if (hadir !== undefined && hadir !== '' && tidak !== undefined && tidak !== '') {
        keterangan = 'Hadir: ' + hadir + ', Tidak Hadir: ' + tidak;
      }
      return {
        Tanggal: r.Tanggal || '',
        TipeApel: r.TipeApel || '',
        NIP: r.NIP || '',
        Nama: r.Nama || '',
        UnitKerja: r.UnitKerja || '',
        Jam: jam,
        Keterangan: keterangan,
        StatusFoto: r.StatusFoto || '',
        FotoUrl: fotoUrl,
      };
    });
    // Urutkan: Pagi dulu baru Sore, lalu berdasar nama
    data.sort(function (a, b) {
      if (a.TipeApel !== b.TipeApel) return String(a.TipeApel).localeCompare(String(b.TipeApel));
      return String(a.Nama || '').localeCompare(String(b.Nama || ''));
    });
    return { success: true, data: data };
  } catch (e) {
    Logger.log('getRekapFoto ERROR: ' + e.message + '\n' + (e.stack || ''));
    return _err('Gagal getRekapFoto: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════════════════
// TAMBAHAN: REKAP FOTO DOKUMENTASI PER BULAN (FOTO APEL PAGI & SORE)
// Dipanggil dari Index.html: gas('getRekapFotoBulanan', _token, bulan, tahun)
// Hanya MEMBACA sheet Foto -- tidak mengubah data apa pun, tidak mengubah
// fungsi lain. Gambar foto sendiri diambil per-foto oleh frontend lewat
// getFotoLaporan() yang sudah ada (supaya tidak melebihi batas ukuran
// data google.script.run).
// ══════════════════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════════════════
// REKAP FOTO DOKUMENTASI PER BULAN (FOTO APEL PAGI & SORE)  — v9.14
//
// CARA PASANG:
//   Di Code.gs, HAPUS dua fungsi lama: getRekapFotoBulanan(...) dan
//   _rekapFotoBulananCore(...), lalu TEMPEL seluruh isi file ini di tempat yang sama.
//   Setelah itu: Deploy > Manage deployments > Edit > New version.
//
// YANG BARU di v9.14 (selebihnya sama dengan v9.13):
//   - Data HARI INI dihitung langsung (live), tanpa menunggu trigger Alpha pukul 23:00.
//   - PAGI : setelah batas absen pagi lewat, pegawai aktif yang belum punya data
//            dihitung ALPHA (CUTI bila sedang cuti, dilewati bila Tugas Luar).
//   - SORE : hanya data yang benar-benar sudah masuk; bila belum ada -> kolom sore kosong (0).
//   - Tidak menulis apa pun ke sheet. Pukul 23:00 trigger tetap menulis data final.
//   - Opsional: tambah key "BATAS_ABSEN_PAGI" (mis. 08:30) di sheet Config bila ASN
//     boleh absen pagi sampai lewat jam apel. Bila kosong, dipakai JAM_APEL_PAGI.
// ══════════════════════════════════════════════════════════════════
function getRekapFotoBulanan(token, bulan, tahun) {
  try {
    _auth(token);
  } catch (eAuth) {
    return _err('Gagal getRekapFotoBulanan: ' + eAuth.message);
  }
  // v9.19: mode admin -> tampilkan SEMUA hari kerja bulan terpilih + daftar ASN yang belum absen
  return _rekapFotoBulananCore(bulan, tahun, true);
}
// Dipisah dari _auth supaya bisa dipakai juga oleh beranda publik (pubGetRekapFotoBulanan)
// dan akun PIC (picGetRekapFotoBulanan).
function _rekapFotoBulananCore(bulan, tahun, modeAdmin) {
  try {
    var bln = parseInt(bulan, 10),
      thn = parseInt(tahun, 10);
    if (!bln || bln < 1 || bln > 12 || !thn) return _err('Bulan/tahun tidak valid');
    var bStr = (bln < 10 ? '0' : '') + bln;
    var perTgl = {};
    // v9.19 (mode admin): daftar pegawai aktif untuk menentukan siapa yang BELUM melakukan absensi
    var pegAktifSemua = [];
    if (modeAdmin) {
      try {
        pegAktifSemua = _rows(CONFIG.SHEETS.PEGAWAI).filter(function (r) {
          return String(r.Status || 'AKTIF').toUpperCase() === 'AKTIF' && String(r.NIP || '').trim() !== '';
        });
        _sortByJenjang(pegAktifSemua);
      } catch (ePg) {
        Logger.log('rekapFoto pegawai aktif: ' + ePg.message);
      }
    }
    var liveSemuaPagi = false,
      tglLive = '';
    function slotKosong() {
      return { fileId: '', url: '', jam: '', hadir: '', tidakHadir: '', adaFoto: false, rekap: null };
    }
    function rekapKosong() {
      return {
        hadir: 0,
        wfh: 0,
        dl: 0,
        sakit: 0,
        izin: 0,
        cuti: 0,
        alpha: 0,
        total: 0,
        nama: { wfh: [], dl: [], sakit: [], izin: [], cuti: [], alpha: [] },
      };
    }
    function pastikanTgl(tgl) {
      if (!perTgl[tgl]) perTgl[tgl] = { tanggal: tgl, hari: _hari(tgl), pagi: null, sore: null };
      return perTgl[tgl];
    }
    // (1) Foto dokumentasi dari sheet Foto (jika ada)
    var rows = [];
    try {
      rows = _rows(CONFIG.SHEETS.FOTO);
    } catch (eF) {
      Logger.log('rekapFoto: sheet Foto: ' + eF.message);
    }
    rows.forEach(function (r) {
      var tgl = _normalizeTanggalSafe(r.Tanggal || '');
      var p = tgl.split('/');
      if (p.length !== 3 || p[1] !== bStr || p[2] !== String(thn)) return;
      var st = String(r.StatusFoto || '').toUpperCase();
      if (st && st !== 'BERHASIL') return;
      var tipe = String(r.TipeApel || '').toUpperCase();
      if (tipe !== 'PAGI' && tipe !== 'SORE') return;
      var fileId = String(r.DriveFileID || '').trim();
      var url = String(r.FotoURL || '').trim();
      if (!url && fileId) url = 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w800';
      if (!url && !fileId) return;
      var jam = '';
      var m = String(r.CreatedAt || '').match(/(\d{2}:\d{2})(:\d{2})?/);
      if (m) jam = m[1];
      var d = pastikanTgl(tgl);
      var kunci = tipe === 'PAGI' ? 'pagi' : 'sore';
      // Baris yang lebih bawah (lebih baru) menggantikan -- sama seperti getFotoLaporan().
      var slot = slotKosong();
      slot.fileId = fileId;
      slot.url = url;
      slot.jam = jam;
      slot.adaFoto = true;
      slot.hadir = String(r.RingkasanHadir === undefined ? '' : r.RingkasanHadir);
      slot.tidakHadir = String(r.RingkasanTidakHadir === undefined ? '' : r.RingkasanTidakHadir);
      d[kunci] = slot;
    });
    // (2) Rekap kehadiran ASLI per tanggal (dari sheet ApelPagi & ApelSore)
    function hitungRekapSesi(sheetName, nipPeta) {
      var out = {};
      var KUNCI = { WFH: 'wfh', SPT_DL: 'dl', SAKIT: 'sakit', IZIN: 'izin', CUTI: 'cuti', ALPHA: 'alpha' };
      try {
        var rowsBln = _rows(sheetName).filter(function (r) {
          var p = _normalizeTanggalSafe(r.Tanggal || '').split('/');
          return p.length === 3 && p[1] === bStr && p[2] === String(thn);
        });
        _sortByJenjang(rowsBln); // urut sesuai jenjang jabatan, lalu nama
        rowsBln.forEach(function (r) {
          var tgl = _normalizeTanggalSafe(r.Tanggal || '');
          var c = out[tgl] || (out[tgl] = rekapKosong());
          var j = String(r.JenisApel || '').toUpperCase();
          // v9.19: catat NIP yang SUDAH punya data absen pada tanggal ini
          var nipR = String(r.NIP || '').trim();
          if (nipPeta && nipR && j) (nipPeta[tgl] || (nipPeta[tgl] = {}))[nipR] = true;
          if (j === 'HADIR' || j === 'APEL') {
            c.hadir++;
            c.total++;
            return;
          }
          var k = KUNCI[j];
          if (!k) return;
          c[k]++;
          c.total++;
          var nm = String(r.Nama || '').trim();
          if (nm) c.nama[k].push(nm);
        });
      } catch (eRk) {
        Logger.log('hitungRekapSesi ' + sheetName + ': ' + eRk.message);
      }
      return out;
    }
    var nipPagi = {},
      nipSore = {};
    var rekapPagi = hitungRekapSesi(CONFIG.SHEETS.APEL_PAGI, nipPagi);
    var rekapSore = hitungRekapSesi(CONFIG.SHEETS.APEL_SORE, nipSore);
    // (2b) v9.14: DATA HARI INI LANGSUNG -- tanpa menunggu trigger Alpha pukul 23:00.
    //      Hanya dihitung di memori (tidak ditulis ke sheet).
    try {
      var tglHariIni = _todayStr();
      var ph = tglHariIni.split('/');
      var hariIniDiBulanIni = ph[1] === bStr && ph[2] === String(thn);
      if (hariIniDiBulanIni && !_isWeekend(tglHariIni) && !_isHariLibur(tglHariIni)) {
        var nowHM = _jamNow().substring(0, 5);
        var jamPagi = String(_getCfgVal('JAM_APEL_PAGI', '07:30')).substring(0, 5);
        var batasPagi = String(_getCfgVal('BATAS_ABSEN_PAGI', jamPagi)).substring(0, 5);
        // NIP yang sudah punya baris Apel Pagi hari ini
        var sudahPagi = {};
        _rows(CONFIG.SHEETS.APEL_PAGI).forEach(function (r) {
          if (_normalizeTanggalSafe(r.Tanggal || '') === tglHariIni) {
            sudahPagi[String(r.NIP || '').trim()] = true;
          }
        });
        // Setelah batas absen pagi lewat: yang belum absen dihitung Alpha / Cuti (sementara)
        if (nowHM >= batasPagi) {
          liveSemuaPagi = true; // semua yang belum absen sudah dihitung Alpha/Cuti di bawah
          tglLive = tglHariIni;
          var pegAktif = _rows(CONFIG.SHEETS.PEGAWAI).filter(function (r) {
            return String(r.Status || 'AKTIF').toUpperCase() === 'AKTIF' && String(r.NIP || '').trim() !== '';
          });
          _sortByJenjang(pegAktif);
          var cp = rekapPagi[tglHariIni] || (rekapPagi[tglHariIni] = rekapKosong());
          pegAktif.forEach(function (p) {
            var nip = String(p.NIP || '').trim();
            if (sudahPagi[nip]) return; // sudah punya data sungguhan
            var sk = _statusKhususAktifPadaTanggal(p, tglHariIni);
            if (sk === 'TUGAS_LUAR') return; // dilewati total
            var k = sk === 'CUTI' ? 'cuti' : 'alpha';
            cp[k]++;
            cp.total++;
            var nm = String(p.Nama || '').trim();
            if (nm) cp.nama[k].push(nm);
          });
        }
        // Sore: TIDAK ada perhitungan otomatis. Hanya data yang sudah masuk (rekapSore).
      }
    } catch (eLive) {
      Logger.log('rekapFoto live-hari-ini: ' + eLive.message);
    }
    // v9.19: nama ASN aktif yang BELUM punya data absen pada tanggal & sesi tersebut
    //        (yang sedang Cuti / Tugas Luar tidak dianggap "belum absen")
    function daftarBelum(tgl, kunci, nipPeta) {
      var out = [];
      if (kunci === 'pagi' && liveSemuaPagi && tgl === tglLive) return out;
      var ada = nipPeta[tgl] || {};
      pegAktifSemua.forEach(function (p) {
        var nip = String(p.NIP || '').trim();
        if (ada[nip]) return;
        var sk = _statusKhususAktifPadaTanggal(p, tgl);
        if (sk === 'TUGAS_LUAR' || sk === 'CUTI') return;
        var nm = String(p.Nama || '').trim();
        if (nm) out.push(nm);
      });
      return out;
    }
    function tempelRekap(peta, kunci, nipPeta) {
      Object.keys(peta).forEach(function (tgl) {
        var rk = peta[tgl];
        if (!rk || !rk.total) return; // tanggal tanpa satu pun data absen valid tidak dimunculkan
        var d = pastikanTgl(tgl);
        if (!d[kunci]) d[kunci] = slotKosong();
        if (modeAdmin) rk.belum = daftarBelum(tgl, kunci, nipPeta);
        d[kunci].rekap = rk;
      });
    }
    tempelRekap(rekapPagi, 'pagi', nipPagi);
    tempelRekap(rekapSore, 'sore', nipSore);
    // v9.14: bila pagi sudah ada tetapi sore belum punya data sama sekali -> kolom sore tampil kosong (0)
    Object.keys(perTgl).forEach(function (tgl) {
      var d = perTgl[tgl];
      if (d.pagi && d.pagi.rekap && !(d.sore && d.sore.rekap)) {
        if (!d.sore) d.sore = slotKosong();
        d.sore.rekap = rekapKosong();
      }
    });
    // v9.19 (mode admin): tampilkan SELURUH hari kerja pada bulan terpilih, walaupun belum ada
    //   satu pun data absen. Hari kerja = bukan Sabtu/Minggu dan bukan hari libur.
    //   Tanggal yang belum tiba ditandai "mendatang". Akhir pekan/libur hanya muncul bila ada datanya.
    if (modeAdmin) {
      var liburSetRk = {};
      try {
        _rows(CONFIG.SHEETS.HARI_LIBUR).forEach(function (r) {
          liburSetRk[_normalizeTanggal(r.Tanggal)] = true;
        });
      } catch (eLb) {}
      var jmlHari = new Date(thn, bln, 0).getDate();
      var pSkr = _todayStr().split('/');
      var skrNum = parseInt(pSkr[2], 10) * 10000 + parseInt(pSkr[1], 10) * 100 + parseInt(pSkr[0], 10);
      for (var hh = 1; hh <= jmlHari; hh++) {
        var tglH = (hh < 10 ? '0' : '') + hh + '/' + bStr + '/' + thn;
        var dyH = new Date(thn, bln - 1, hh).getDay();
        var hariKerjaH = dyH !== 0 && dyH !== 6 && !liburSetRk[tglH];
        if (!perTgl[tglH] && !hariKerjaH) continue;
        var dH = pastikanTgl(tglH);
        ['pagi', 'sore'].forEach(function (kk) {
          if (!dH[kk]) dH[kk] = slotKosong();
          if (!dH[kk].rekap) dH[kk].rekap = rekapKosong();
        });
        dH.mendatang = thn * 10000 + bln * 100 + hh > skrNum;
      }
    }
    var data = Object.keys(perTgl).map(function (k) {
      return perTgl[k];
    });
    data.sort(function (a, b) {
      return parseInt(a.tanggal.split('/')[0], 10) - parseInt(b.tanggal.split('/')[0], 10);
    });
    var totalPagi = 0,
      totalSore = 0,
      totalLengkap = 0,
      dataPagi = 0,
      dataSore = 0,
      hariAdaData = 0;
    data.forEach(function (d) {
      var fp = !!(d.pagi && d.pagi.adaFoto),
        fs = !!(d.sore && d.sore.adaFoto);
      if (fp) totalPagi++;
      if (fs) totalSore++;
      if (fp && fs) totalLengkap++;
      var adaPagi = !!(d.pagi && d.pagi.rekap && d.pagi.rekap.total > 0),
        adaSore = !!(d.sore && d.sore.rekap && d.sore.rekap.total > 0);
      if (adaPagi) dataPagi++;
      if (adaSore) dataSore++;
      if (fp || fs || adaPagi || adaSore) hariAdaData++;
    });
    return {
      success: true,
      bulan: bln,
      tahun: thn,
      hariKerja: _hitungHariKerja(bln, thn),
      // Jam apel resmi dari menu Pengaturan (Config) -- keterangan jam di cetakan
      jamApel: { pagi: _getCfgVal('JAM_APEL_PAGI', '07:30'), sore: _getCfgVal('JAM_APEL_SORE', '16:00') },
      zona: CONFIG.TIMEZONE_LABEL,
      // totalPagi/totalSore/totalLengkap = jumlah FOTO (tetap seperti semula)
      totalPagi: totalPagi,
      totalSore: totalSore,
      totalLengkap: totalLengkap,
      // jumlah hari yang memiliki DATA ABSEN (terlepas dari foto)
      hariAdaData: hariAdaData,
      dataPagi: dataPagi,
      dataSore: dataSore,
      data: data,
    };
  } catch (e) {
    Logger.log('getRekapFotoBulanan ERROR: ' + e.message + '\n' + (e.stack || ''));
    return _err('Gagal getRekapFotoBulanan: ' + e.message);
  }
}
function _debugCekSheetApelPagi() {
  var ui = SpreadsheetApp.getUi();
  try {
    var sheet = _getSheet(CONFIG.SHEETS.APEL_PAGI);
    var lastRow = sheet.getLastRow();
    var lastCol = sheet.getLastColumn();
    var info = '=== DEBUG Sheet ApelPagi ===\n';
    info += 'lastRow: ' + lastRow + '\n';
    info += 'lastCol: ' + lastCol + '\n\n';
    if (lastRow >= 1) {
      var header = sheet.getRange(1, 1, 1, Math.min(lastCol, 14)).getValues()[0];
      info += 'Header: ' + JSON.stringify(header) + '\n\n';
    }
    if (lastRow >= 2) {
      var sample = sheet.getRange(2, 1, Math.min(3, lastRow - 1), Math.min(lastCol, 14)).getValues();
      info += 'Sample rows:\n';
      sample.forEach(function (row, i) {
        info += ' Row ' + (i + 2) + ': Tgl=' + row[1] + ' NIP=' + row[4] + ' Jenis=' + row[8] + '\n';
      });
    } else {
      info += 'Sheet KOSONG (hanya header atau bahkan header pun tidak ada)\n';
    }
    // Cek apakah header ada
    if (lastRow === 0) {
      info += '\n⚠️ MASALAH: Sheet benar-benar kosong! Header hilang!\n';
      info += 'Solusi: Jalankan initSpreadsheet() untuk rebuild sheet';
    } else if (lastRow === 1) {
      info += '\n⚠️ MASALAH: Sheet hanya punya header, tidak ada data!\n';
    }
    ui.alert(info);
  } catch (e) {
    ui.alert('ERROR: ' + e.message);
  }
}
function _debugTestSimpanPagi() {
  var ui = SpreadsheetApp.getUi();
  try {
    // Buat token sementara
    var tok = 'DEBUG_' + _genToken();
    _sessionCache().put(
      'SESS_' + tok,
      JSON.stringify({
        username: 'debug',
        nama: 'Debug',
        role: 'ADMIN',
        nip: '',
        unitKerja: '',
        opd: _tenantKode(),
        loginAt: new Date().getTime(),
      }),
      120,
    );
    // Data test minimal
    var today = _todayStr();
    var payload = {
      tanggal: today,
      jam: '07:30',
      keterangan: 'TEST SIMPAN v5.6',
      pegawai: [{ nip: 'TEST001', nama: 'Test Pegawai', unitKerja: 'Test Unit', jabatan: 'Test', status: 'hadir' }],
    };
    Logger.log('=== DEBUG TEST SIMPAN PAGI ===');
    var result = simpanBatchApelPagi(tok, payload);
    Logger.log('Hasil: ' + JSON.stringify(result));
    var info = 'Hasil Test Simpan Apel Pagi:\n\n';
    info += 'Success: ' + result.success + '\n';
    info += 'Message: ' + result.message + '\n';
    info += 'Jumlah: ' + (result.jumlah || 0) + '\n\n';
    // Cek sheet setelah simpan
    var sheet = _getSheet(CONFIG.SHEETS.APEL_PAGI);
    var lastRow = sheet.getLastRow();
    info += 'Sheet ApelPagi lastRow sekarang: ' + lastRow + '\n';
    ui.alert(info);
  } catch (e) {
    ui.alert('ERROR: ' + e.message);
    Logger.log('_debugTestSimpanPagi ERROR: ' + e.message);
  }
}
/**
 * Fungsi untuk rebuild header sheet jika rusak.
 * Jalankan jika sheet ApelPagi ternyata benar-benar kosong.
 */
function _rebuildHeaderApelPagi() {
  var ui = SpreadsheetApp.getUi();
  try {
    var sheet = _getSheet(CONFIG.SHEETS.APEL_PAGI);
    var lastRow = sheet.getLastRow();
    if (lastRow > 0) {
      var firstRow = sheet.getRange(1, 1, 1, 5).getValues()[0];
      var isHeader = String(firstRow[0]).trim() === 'ID';
      if (isHeader) {
        ui.alert('Header sudah ada, tidak perlu rebuild.\nSheet punya ' + lastRow + ' baris.');
        return;
      }
    }
    // Insert header di baris 1
    var headers = CONFIG.HEADERS.APEL_PAGI;
    if (lastRow === 0) {
      sheet.appendRow(headers);
    } else {
      sheet.insertRowBefore(1);
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    }
    sheet.getRange(1, 1, 1, headers.length).setBackground('#0B1628').setFontColor('#F59E0B').setFontWeight('bold').setFontSize(10);
    sheet.setFrozenRows(1);
    SpreadsheetApp.flush();
    ui.alert('✅ Header ApelPagi berhasil di-rebuild!\nSheet kini siap menerima data.');
  } catch (e) {
    ui.alert('ERROR: ' + e.message);
  }
}
function _mapStatus(st) {
  if (st === 'hadir') return 'HADIR';
  if (st === 'apel') return 'APEL'; // TAMBAHAN: kategori Apel di Absen Mandiri
  if (st === 'wfh' || st === 'tb') return 'WFH';
  if (st === 'sakit') return 'SAKIT';
  if (st === 'izin') return 'IZIN';
  if (st === 'cuti') return 'CUTI';
  if (st === 'dl') return 'SPT_DL';
  return 'ALPHA';
}
// ══════════════════════════════════════════════════════
// LOGIKA ABSEN SORE OTOMATIS
// Kalau status Apel Pagi (atau Sore) seorang ASN adalah salah satu dari
// daftar ini, sesi yang satunya TIDAK PERLU diabsen manual lagi --
// sistem otomatis mencatat status yang sama. Yang WAJIB absen manual
// di kedua sesi hanyalah HADIR (apel) dan IZIN.
// ══════════════════════════════════════════════════════
var JENIS_OTOMATIS_LINTAS_SESI = { WFH: 1, SAKIT: 1, CUTI: 1, SPT_DL: 1, ALPHA: 1 };
var LABEL_INPUT_OTOMATIS = 'SYSTEM_AUTO';
// Cari satu baris (Apel Pagi/Sore) berdasarkan NIP + tanggal. Mengembalikan
// { rowIndex, headers, values, obj } kalau ketemu, null kalau tidak.
function _cariBarisApel(sheetName, nip, tanggalNorm) {
  var sheet = _getSheet(sheetName);
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  var lastCol = sheet.getLastColumn();
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var idxNip = headers.indexOf('NIP');
  var idxTgl = headers.indexOf('Tanggal');
  if (idxNip < 0 || idxTgl < 0) return null;
  var data = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
  for (var i = 0; i < data.length; i++) {
    var rowNip = String(data[i][idxNip] || '').trim();
    var rowTgl = _normalizeTanggalSafe(data[i][idxTgl]);
    if (rowNip === String(nip).trim() && rowTgl === tanggalNorm) {
      var obj = {};
      headers.forEach(function (h, hi) {
        obj[h] = data[i][hi];
      });
      return { rowIndex: i + 2, headers: headers, values: data[i], obj: obj };
    }
  }
  return null;
}
// Isi otomatis sesi yang satunya (dipakai oleh submitAbsenMandiri / absen individu).
// Hanya bertindak kalau belum ada data untuk sesi target hari itu (tidak menimpa
// entri manual), dan tidak memanggil _rekap lagi (sudah dihitung sekali di sesi sumber).
function _autoIsiSesiLain(nip, nama, unitKerja, jabatan, tanggal, hari, sesiSumber, jenisApelSheet) {
  try {
    if (!JENIS_OTOMATIS_LINTAS_SESI[jenisApelSheet]) return; // HADIR/IZIN wajib manual, tidak diotomatisasi
    var sesiTarget = sesiSumber === 'PAGI' ? 'SORE' : 'PAGI';
    var sheetTargetName = sesiTarget === 'PAGI' ? CONFIG.SHEETS.APEL_PAGI : CONFIG.SHEETS.APEL_SORE;
    var tglNorm = _normalizeTanggalSafe(tanggal);
    var ditulis = _denganKunci(function () {
      // cek + tulis satu kesatuan; tidak menimpa entri yang sudah ada (manual maupun otomatis)
      if (_cariApelHariIni(sheetTargetName, nip, tglNorm)) return false;
      var jamOtomatis = sesiTarget === 'PAGI' ? _getCfgVal('JAM_APEL_PAGI', '07:30') : _getCfgVal('JAM_APEL_SORE', '16:00');
      var sheet = _getSheet(sheetTargetName);
      var newId = sesiTarget === 'PAGI' ? _genApelPagiID() : _genApelSoreID();
      var ket = 'Otomatis mengikuti status Apel ' + (sesiSumber === 'PAGI' ? 'Pagi' : 'Sore') + ' (' + jenisApelSheet + ') -- tidak wajib absen manual | Input: ' + _nowStr();
      sheet.appendRow([newId, _tglToDateObj(tanggal), hari, jamOtomatis, nip, nama, unitKerja, jabatan, jenisApelSheet, ket, LABEL_INPUT_OTOMATIS, _nowStr()]);
      SpreadsheetApp.flush();
      return true;
    }, 20000);
    if (ditulis) _log('SYSTEM', 'AUTO_ISI_' + sesiTarget, tanggal + ' NIP ' + nip + ' ' + jenisApelSheet + ' (mengikuti sesi ' + sesiSumber + ')');
  } catch (e) {
    Logger.log('_autoIsiSesiLain ERROR: ' + e.message);
  }
}
// Sinkronisasi ApelSore otomatis berdasarkan hasil ApelPagi (dipakai oleh
// simpanBatchApelPagi / checklist admin). Untuk setiap pegawai:
// - jenis WFH/SAKIT/CUTI/DL/ALPHA -> pastikan ada baris Sore otomatis
// yang sesuai (buat baru kalau belum ada, update kalau statusnya berubah,
// JANGAN sentuh kalau baris Sore itu hasil input manual admin).
// - jenis HADIR/IZIN -> wajib absen sore manual; kalau sebelumnya ada baris
// Sore OTOMATIS (dari status lama sebelum diubah), hapus supaya pegawai
// itu kembali muncul di daftar yang wajib apel sore.
function _syncSoreOtomatisDariPagiBatch(tgl, hari, daftarPegawai) {
  try {
    _denganKunci(function () {
      var tglNorm = _normalizeTanggalSafe(tgl);
      var jamOtomatis = _getCfgVal('JAM_APEL_SORE', '16:00');
      var sheetSore = _getSheet(CONFIG.SHEETS.APEL_SORE);
      var lastRow = sheetSore.getLastRow();
      var lastCol = sheetSore.getLastColumn();
      var headers = lastRow >= 1 ? sheetSore.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h).trim(); }) : [];
      var iNip = headers.indexOf('NIP'), iTgl = headers.indexOf('Tanggal'), iJenis = headers.indexOf('JenisApel'), iKet = headers.indexOf('Keterangan'), iBy = headers.indexOf('InputBy');
      // SATU kali baca (dulu: baca seluruh sheet untuk setiap pegawai)
      var peta = {};
      if (lastRow >= 2 && iNip >= 0 && iTgl >= 0) {
        var data = sheetSore.getRange(2, 1, lastRow - 1, lastCol).getValues();
        for (var r = 0; r < data.length; r++) {
          if (_normalizeTanggalSafe(data[r][iTgl]) !== tglNorm) continue;
          var n = String(data[r][iNip] || '').trim();
          if (peta[n] === undefined) peta[n] = { rowIndex: r + 2, jenis: String(data[r][iJenis] || ''), by: String(data[r][iBy] || '') };
        }
      }
      var toAppend = [], hapus = [], ubah = [];
      daftarPegawai.forEach(function (p) {
        if (!p.nip) return;
        var existing = peta[String(p.nip).trim()];
        var otomatis = !!JENIS_OTOMATIS_LINTAS_SESI[p.jenisApel];
        if (otomatis) {
          if (!existing) {
            var ket = 'Otomatis mengikuti status Apel Pagi (' + p.jenisApel + ') -- tidak wajib absen manual | Input: ' + _nowStr();
            toAppend.push([_genApelSoreID(), _tglToDateObj(tgl), hari, jamOtomatis, p.nip, p.nama, p.unitKerja, p.jabatan, p.jenisApel, ket, LABEL_INPUT_OTOMATIS, _nowStr()]);
          } else if (existing.by === LABEL_INPUT_OTOMATIS && existing.jenis !== p.jenisApel) {
            ubah.push({ row: existing.rowIndex, jenis: p.jenisApel });
          }
          // existing MANUAL dihormati, tidak diubah.
        } else if (existing && existing.by === LABEL_INPUT_OTOMATIS) {
          hapus.push(existing.rowIndex); // HADIR/IZIN wajib manual: buang baris otomatis lama
        }
      });
      ubah.forEach(function (u) {
        sheetSore.getRange(u.row, iJenis + 1).setValue(u.jenis);
        sheetSore.getRange(u.row, iKet + 1).setValue('Otomatis mengikuti status Apel Pagi (' + u.jenis + ') -- tidak wajib absen manual | Diperbarui: ' + _nowStr());
      });
      hapus.sort(function (x, y) { return y - x; }).forEach(function (rw) { sheetSore.deleteRow(rw); }); // dari bawah ke atas
      if (toAppend.length > 0) {
        sheetSore.getRange(sheetSore.getLastRow() + 1, 1, toAppend.length, toAppend[0].length).setValues(toAppend);
      }
      SpreadsheetApp.flush();
    }, 40000);
  } catch (e) {
    Logger.log('_syncSoreOtomatisDariPagiBatch ERROR: ' + e.message);
  }
}
function _jenisToRekap(jenisApel) {
  // TAMBAHAN: APEL dihitung menyatu ke kolom rekap HADIR (tidak ada kolom terpisah
  // di sheet Rekapitulasi untuk Apel -- absen tetap bergabung, hanya kategori
  // pilihannya yang bertambah di Absen Mandiri).
  var map = { HADIR: 'HADIR', APEL: 'HADIR', WFH: 'WFH', SAKIT: 'SAKIT', IZIN: 'IZIN', CUTI: 'CUTI', SPT_DL: 'DL', ALPHA: 'ALPHA' };
  return map[jenisApel] || 'ALPHA';
}
// ══════════════════════════════════════════════════════
// FIX v5.5: _hapusDataTanggal — normalisasi tanggal
// ══════════════════════════════════════════════════════
function _hapusDataTanggal(sheetName, tanggal, preserveSystemAuto) {
  try {
    var sheet = _getSheet(sheetName);
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) {
      Logger.log('_hapusDataTanggal: Sheet ' + sheetName + ' kosong atau hanya header');
      return;
    }
    var headerRow = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    var tglCol = -1;
    for (var h = 0; h < headerRow.length; h++) {
      if (String(headerRow[h]).trim() === 'Tanggal') {
        tglCol = h + 1;
        break;
      }
    }
    if (tglCol < 0) {
      Logger.log('_hapusDataTanggal: Kolom Tanggal tidak ditemukan di ' + sheetName);
      return;
    }
    // FIX: kalau preserveSystemAuto true, baris hasil isi otomatis (InputBy = SYSTEM_AUTO)
    // TIDAK dihapus -- supaya data WFH/Sakit/Cuti/DL/Alpha yang sudah otomatis terisi
    // di ApelSore tidak hilang saat admin menyimpan ulang checklist Apel Sore.
    var inputByCol = -1;
    if (preserveSystemAuto) {
      for (var hb = 0; hb < headerRow.length; hb++) {
        if (String(headerRow[hb]).trim() === 'InputBy') {
          inputByCol = hb + 1;
          break;
        }
      }
    }
    var targetTgl = _normalizeTanggalSafe(tanggal);
    Logger.log('_hapusDataTanggal: Target=' + targetTgl + ' di ' + sheetName);
    // Ambil nilai RAW (bukan diformat) agar bisa handle Date object
    var tglValues = sheet.getRange(2, tglCol, lastRow - 1, 1).getValues();
    var inputByValues = inputByCol > 0 ? sheet.getRange(2, inputByCol, lastRow - 1, 1).getValues() : null;
    var rowsToDelete = [];
    for (var i = 0; i < tglValues.length; i++) {
      var cellTgl = _normalizeTanggalSafe(tglValues[i][0]);
      if (cellTgl === targetTgl) {
        if (inputByValues && String(inputByValues[i][0]) === LABEL_INPUT_OTOMATIS) continue; // dilindungi
        rowsToDelete.push(i + 2);
      }
    }
    Logger.log('_hapusDataTanggal: ' + rowsToDelete.length + ' baris akan dihapus');
    for (var j = rowsToDelete.length - 1; j >= 0; j--) {
      sheet.deleteRow(rowsToDelete[j]);
    }
  } catch (e) {
    Logger.log('_hapusDataTanggal ERROR di ' + sheetName + ': ' + e.message);
  }
}
function _hapusFotoTanggalTipe(tanggal, tipe) {
  try {
    var sheet = _getSheet(CONFIG.SHEETS.FOTO);
    var vals = sheet.getDataRange().getValues();
    if (vals.length < 2) return;
    var hdrs = vals[0];
    var tglCol = -1,
      tipeCol = -1;
    for (var h = 0; h < hdrs.length; h++) {
      if (String(hdrs[h]).trim() === 'Tanggal') tglCol = h;
      if (String(hdrs[h]).trim() === 'TipeApel') tipeCol = h;
    }
    if (tglCol < 0 || tipeCol < 0) return;
    var targetTgl = _normalizeTanggal(tanggal);
    for (var i = vals.length - 1; i >= 1; i--) {
      var cellTgl = _normalizeTanggal(vals[i][tglCol]);
      if (cellTgl === targetTgl && String(vals[i][tipeCol]).trim().toUpperCase() === String(tipe).toUpperCase()) {
        sheet.deleteRow(i + 1);
      }
    }
  } catch (e) {
    Logger.log('_hapusFotoTanggalTipe: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════
// SAVE FOTO KE GOOGLE DRIVE
// ══════════════════════════════════════════════════════
function _saveFotoDriveV2(base64Input, kategori, inputBy, tanggal) {
  var result = { url: '', fileId: '', error: '' };
  try {
    if (!base64Input || typeof base64Input !== 'string') {
      result.error = 'Input bukan string';
      return result;
    }
    var mimeType = 'image/jpeg';
    var b64data = base64Input;
    if (base64Input.indexOf('data:') === 0) {
      var commaIdx = base64Input.indexOf(',');
      if (commaIdx < 0) {
        result.error = 'Format data URL tidak valid';
        return result;
      }
      var header = base64Input.substring(0, commaIdx);
      b64data = base64Input.substring(commaIdx + 1);
      var m = header.match(/data:([^;]+)/);
      if (m && m[1]) mimeType = m[1].toLowerCase().trim();
    }
    b64data = b64data.replace(/[\s\r\n]/g, '');
    if (b64data.length < 100) {
      result.error = 'Data base64 terlalu pendek';
      return result;
    }
    var ext = 'jpg';
    if (mimeType === 'image/png') {
      ext = 'png';
    } else if (mimeType === 'image/webp') {
      ext = 'webp';
    } else if (mimeType === 'image/gif') {
      ext = 'gif';
    } else {
      mimeType = 'image/jpeg';
    }
    var bytes;
    try {
      bytes = Utilities.base64Decode(b64data);
    } catch (decErr) {
      result.error = 'Gagal decode base64: ' + decErr.message;
      return result;
    }
    if (!bytes || bytes.length < 10) {
      result.error = 'Bytes hasil decode terlalu kecil';
      return result;
    }
    var tglStr = String(tanggal || _todayStr()).replace(/\//g, '-');
    var ts = new Date().getTime();
    var safe = String(inputBy || 'user')
      .replace(/[^a-zA-Z0-9]/g, '_')
      .substring(0, 20);
    var fname = 'APEL_' + kategori + '_' + tglStr + '_' + safe + '_' + ts + '.' + ext;
    var blob = Utilities.newBlob(bytes, mimeType, fname);
    var folder = _getOrCreateFolder();
    if (!folder) {
      result.error = 'Folder Drive tidak dapat diakses';
      return result;
    }
    var file;
    try {
      file = folder.createFile(blob);
    } catch (uploadErr) {
      result.error = 'Gagal upload ke Drive: ' + uploadErr.message;
      return result;
    }
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (shareErr) {
      // FIX: jangan ditelan diam-diam -- banyak akun Google Workspace instansi
      // MEMBLOKIR sharing "siapa saja yang memiliki link". Kalau ini gagal,
      // link publik/thumbnail TIDAK akan bisa dibuka orang lain. Laporan tetap
      // bisa menampilkan foto karena getFotoLaporan() membaca file langsung
      // lewat DriveFileID (tidak butuh sharing publik), tapi log ini penting
      // untuk diagnosa.
      Logger.log('[FOTO] WARNING setSharing gagal utk file ' + fname + ' (' + file.getId() + '): ' + shareErr.message + ' -- kemungkinan dibatasi kebijakan Workspace.');
    }
    var fileId = file.getId();
    var fotoURL = 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w800';
    result.url = fotoURL;
    result.fileId = fileId;
    return result;
  } catch (e) {
    result.error = e.message;
    return result;
  }
}
function _getOrCreateFolder() {
  var _fid = String(_tenantFolderId() || '');
  if (_fid && _fid.trim().length >= 20) {
    try {
      var folder = DriveApp.getFolderById(_fid.trim());
      if (folder) return folder;
    } catch (fe) {}
  }
  // ISOLASI OPD: pada mode multi-OPD, folder foto selalu <folder OPD>/FOTO (tidak pernah dicari lewat nama umum).
  if (_isMulti() && _TENANT) {
    try {
      return _isolasiFolderFotoOPD();
    } catch (eF) {
      Logger.log('_getOrCreateFolder ' + _TENANT.kode + ': ' + eF.message);
      return null;
    }
  }
  var folderNames = ['APEL_ASN_FOTO', 'APEL_FOTO'];
  for (var fn = 0; fn < folderNames.length; fn++) {
    try {
      var it = DriveApp.getFoldersByName(folderNames[fn]);
      if (it.hasNext()) {
        var f = it.next();
        _updateConfigFolderID(f.getId());
        return f;
      }
    } catch (e) {}
  }
  try {
    var newFolder = DriveApp.createFolder('APEL_ASN_FOTO');
    try {
      newFolder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e) {}
    _updateConfigFolderID(newFolder.getId());
    return newFolder;
  } catch (e3) {
    return null;
  }
}
function _updateConfigFolderID(newId) {
  try {
    _cfgUpsert('FOLDER_ID', newId);
  } catch (e) {}
}
// ══════════════════════════════════════════════════════
// GET APEL — FIX v5.5: normalisasi Date object dari Sheets
// ══════════════════════════════════════════════════════
function getApelPagi(token, filter) {
  try {
    _auth(token);
    filter = filter || {};
    var sheet = _getSheet(CONFIG.SHEETS.APEL_PAGI);
    var lastRow = sheet.getLastRow();
    var lastCol = sheet.getLastColumn();
    Logger.log('[getApelPagi v5.6.1] lastRow=' + lastRow + ' filter=' + JSON.stringify(filter));
    if (lastRow < 2 || lastCol < 1) return { success: true, data: [] };
    var vals = sheet.getRange(1, 1, lastRow, lastCol).getValues();
    var hdrs = vals[0];
    var ci = {};
    for (var h = 0; h < hdrs.length; h++) ci[String(hdrs[h]).trim()] = h;
    var tglColIdx = ci['Tanggal'] !== undefined ? ci['Tanggal'] : 1;
    var nipColIdx = ci['NIP'] !== undefined ? ci['NIP'] : 4;
    // FIX KRITIS: normalisasi filter tanggal dengan _normalizeTanggalSafe
    var tglFilter = '';
    if (filter.tanggal) {
      tglFilter = _normalizeTanggalSafe(filter.tanggal);
      Logger.log('[getApelPagi] filter.tanggal input="' + filter.tanggal + '" → normalized="' + tglFilter + '"');
    }
    // Sample log untuk debugging
    if (lastRow >= 2) {
      var sampleRaw = vals[1][tglColIdx];
      var sampleNorm = _normalizeTanggalSafe(sampleRaw);
      Logger.log('[getApelPagi] Sample row[1] Tanggal raw="' + sampleRaw + '" type=' + typeof sampleRaw + ' norm="' + sampleNorm + '"');
    }
    var data = [];
    for (var i = 1; i < vals.length; i++) {
      var row = vals[i];
      // Skip baris kosong
      var hasVal = false;
      for (var j = 0; j < row.length; j++) {
        if (row[j] !== '' && row[j] !== null && row[j] !== undefined) {
          hasVal = true;
          break;
        }
      }
      if (!hasVal) continue;
      var cellTgl = _normalizeTanggalSafe(row[tglColIdx]);
      // Filter tanggal
      if (tglFilter) {
        if (cellTgl !== tglFilter) continue;
      } else if (!filter.nip) {
        if (cellTgl !== _todayStr()) continue;
      }
      // Filter NIP
      if (filter.nip && String(row[nipColIdx] || '').trim() !== String(filter.nip).trim()) continue;
      var obj = {};
      for (var k = 0; k < hdrs.length; k++) {
        var hKey = String(hdrs[k]).trim();
        if (!hKey) continue;
        if (k === tglColIdx) {
          obj[hKey] = cellTgl; // sudah dinormalisasi
        } else if (row[k] instanceof Date) {
          // Kolom lain yang mungkin Date (JamApel misalnya)
          obj[hKey] = Utilities.formatDate(row[k], CONFIG.TIMEZONE, 'HH:mm:ss');
        } else {
          obj[hKey] = row[k] !== undefined && row[k] !== null ? String(row[k]) : '';
        }
      }
      data.push(obj);
    }
    Logger.log('[getApelPagi v5.6.1] Result=' + data.length + ' rows untuk filter=' + tglFilter);
    _sortByJenjang(data);
    return { success: true, data: data };
  } catch (e) {
    Logger.log('getApelPagi ERROR: ' + e.message);
    return _err('Gagal getApelPagi: ' + e.message);
  }
}
function getApelSore(token, filter) {
  try {
    _auth(token);
    filter = filter || {};
    var sheet = _getSheet(CONFIG.SHEETS.APEL_SORE);
    var lastRow = sheet.getLastRow();
    var lastCol = sheet.getLastColumn();
    Logger.log('[getApelSore v5.6.1] lastRow=' + lastRow + ' filter=' + JSON.stringify(filter));
    if (lastRow < 2 || lastCol < 1) return { success: true, data: [] };
    var vals = sheet.getRange(1, 1, lastRow, lastCol).getValues();
    var hdrs = vals[0];
    var ci = {};
    for (var h = 0; h < hdrs.length; h++) ci[String(hdrs[h]).trim()] = h;
    var tglColIdx = ci['Tanggal'] !== undefined ? ci['Tanggal'] : 1;
    var nipColIdx = ci['NIP'] !== undefined ? ci['NIP'] : 4;
    var tglFilter = '';
    if (filter.tanggal) {
      tglFilter = _normalizeTanggalSafe(filter.tanggal);
      Logger.log('[getApelSore] filter.tanggal input="' + filter.tanggal + '" → normalized="' + tglFilter + '"');
    }
    if (lastRow >= 2) {
      var sampleRaw = vals[1][tglColIdx];
      Logger.log('[getApelSore] Sample row[1] Tanggal raw="' + sampleRaw + '" type=' + typeof sampleRaw + ' norm="' + _normalizeTanggalSafe(sampleRaw) + '"');
    }
    var data = [];
    for (var i = 1; i < vals.length; i++) {
      var row = vals[i];
      var hasVal = false;
      for (var j = 0; j < row.length; j++) {
        if (row[j] !== '' && row[j] !== null && row[j] !== undefined) {
          hasVal = true;
          break;
        }
      }
      if (!hasVal) continue;
      var cellTgl = _normalizeTanggalSafe(row[tglColIdx]);
      if (tglFilter) {
        if (cellTgl !== tglFilter) continue;
      } else if (!filter.nip) {
        if (cellTgl !== _todayStr()) continue;
      }
      if (filter.nip && String(row[nipColIdx] || '').trim() !== String(filter.nip).trim()) continue;
      var obj = {};
      for (var k = 0; k < hdrs.length; k++) {
        var hKey = String(hdrs[k]).trim();
        if (!hKey) continue;
        if (k === tglColIdx) {
          obj[hKey] = cellTgl;
        } else if (row[k] instanceof Date) {
          obj[hKey] = Utilities.formatDate(row[k], CONFIG.TIMEZONE, 'HH:mm:ss');
        } else {
          obj[hKey] = row[k] !== undefined && row[k] !== null ? String(row[k]) : '';
        }
      }
      data.push(obj);
    }
    Logger.log('[getApelSore v5.6.1] Result=' + data.length + ' rows untuk filter=' + tglFilter);
    _sortByJenjang(data);
    return { success: true, data: data };
  } catch (e) {
    Logger.log('getApelSore ERROR: ' + e.message);
    return _err('Gagal getApelSore: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════
// FIX v5.6: _normalizeTanggalSafe — versi diperkuat
// Menangani semua format input termasuk Date object dari Sheets
// yang kadang berformat "Sat Nov 06 2021 00:00:00 GMT+0800"
// ══════════════════════════════════════════════════════
function _normalizeTanggalSafe(val) {
  if (!val && val !== 0) return '';
  // 1. Date object dari Google Sheets
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return '';
    return Utilities.formatDate(val, CONFIG.TIMEZONE, 'dd/MM/yyyy');
  }
  var s = String(val).trim();
  if (!s || s === 'undefined' || s === 'null') return '';
  // 2. Format ISO: yyyy-MM-dd (dari frontend HTML date input)
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    var p = s.split('-');
    return p[2] + '/' + p[1] + '/' + p[0];
  }
  // 3. Format dd/MM/yyyy (sudah benar)
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    return s; // sudah benar
  }
  // 4. Format d/M/yyyy atau variasi tanpa padding
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) {
    var parts = s.split('/');
    return parts[0].padStart(2, '0') + '/' + parts[1].padStart(2, '0') + '/' + parts[2];
  }
  // 5. Format M/d/yyyy (US style — kadang muncul dari spreadsheet)
  // HATI-HATI: ini ambigu dengan dd/MM/yyyy untuk tanggal < 13
  // Kita skip format ini dan pakai fallback parse Date
  // 6. Angka serial date dari Sheets (misal: 46783)
  if (/^\d{5,}$/.test(s)) {
    try {
      var serial = parseInt(s);
      if (serial > 40000 && serial < 60000) {
        // Excel/Sheets serial date: hari sejak 1 Jan 1900 (dengan bug leap year 1900)
        var d = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
        if (!isNaN(d.getTime())) {
          return Utilities.formatDate(d, CONFIG.TIMEZONE, 'dd/MM/yyyy');
        }
      }
    } catch (e2) {}
  }
  // 7. String tanggal panjang, misal "Thu Jun 11 2026 00:00:00 GMT+0800"
  // Coba parse sebagai Date
  try {
    var parsed = new Date(s);
    if (!isNaN(parsed.getTime()) && parsed.getFullYear() > 2000) {
      return Utilities.formatDate(parsed, CONFIG.TIMEZONE, 'dd/MM/yyyy');
    }
  } catch (e3) {}
  // 8. Return as-is jika tidak bisa diparse
  return s;
}
// ══════════════════════════════════════════════════════
// RIWAYAT FOTO
// ══════════════════════════════════════════════════════
function getRiwayatFoto(token, filter) {
  try {
    _auth(token);
    filter = filter || {};
    var data = _rows(CONFIG.SHEETS.FOTO);
    if (filter.tanggal) {
      var tglF = _normalizeTanggal(filter.tanggal);
      data = data.filter(function (r) {
        return _normalizeTanggal(r.Tanggal || '') === tglF;
      });
    }
    if (filter.bulan && filter.tahun) {
      var bStr = String(filter.bulan).length === 1 ? '0' + filter.bulan : String(filter.bulan);
      data = data.filter(function (r) {
        var parts = String(r.Tanggal || '').split('/');
        if (parts.length !== 3) return false;
        var rBulan = parts[1].length === 1 ? '0' + parts[1] : parts[1];
        return rBulan === bStr && parts[2] === String(filter.tahun);
      });
    }
    if (filter.tipe) {
      data = data.filter(function (r) {
        return String(r.TipeApel || '').toUpperCase() === String(filter.tipe).toUpperCase();
      });
    }
    data = data.map(function (r) {
      var fotoURL = String(r.FotoURL || '').trim();
      var driveID = String(r.DriveFileID || '').trim();
      if (!fotoURL && driveID) {
        r.FotoURL = 'https://drive.google.com/thumbnail?id=' + driveID + '&sz=w800';
      }
      r.adaFoto = !!(r.FotoURL || r.DriveFileID);
      return r;
    });
    data.sort(function (a, b) {
      return String(b.Tanggal || '').localeCompare(String(a.Tanggal || ''));
    });
    return { success: true, data: data };
  } catch (e) {
    return _err('Gagal ambil riwayat foto: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════
// LAPORAN HARIAN
// ══════════════════════════════════════════════════════
function getLaporanHarian(token, tanggal) {
  try {
    _auth(token);
    var pg = getApelPagi(token, { tanggal: tanggal }).data || [];
    var sr = getApelSore(token, { tanggal: tanggal }).data || [];
    // v10.0: pegawai yang bertugas pada tanggal itu (yang sudah dimutasi tetap tampil di laporan tanggal lama)
    var peg = (getPegawai(token, {}).data || []).filter(function (p) {
      return typeof _mutAdaPadaTanggal === 'function' ? _mutAdaPadaTanggal(p, tanggal) : String(p.Status || 'AKTIF').toUpperCase() === 'AKTIF';
    });
    var fotoData = getRiwayatFoto(token, { tanggal: tanggal }).data || [];
    var fotoPagi = fotoData.filter(function (f) {
      return String(f.TipeApel || '').toUpperCase() === 'PAGI';
    });
    var fotoSore = fotoData.filter(function (f) {
      return String(f.TipeApel || '').toUpperCase() === 'SORE';
    });
    var total = peg.length;
    var hadir = pg.filter(function (r) {
      return r.JenisApel === 'HADIR' || r.JenisApel === 'APEL' || r.JenisApel === 'WFH';
    }).length;
    var hadirSr = sr.filter(function (r) {
      return r.JenisApel === 'HADIR' || r.JenisApel === 'APEL' || r.JenisApel === 'WFH';
    }).length;
    var alpha = pg.filter(function (r) {
      return r.JenisApel === 'ALPHA';
    }).length;
    var ringkasan = _hitungRingkasanDariData(tanggal, pg, peg);
    return {
      success: true,
      tanggal: tanggal,
      hari: _hari(tanggal),
      totalPegawai: total,
      hadir: hadir,
      hadirSore: hadirSr,
      alpha: alpha,
      detailPagi: pg,
      detailSore: sr,
      fotoPagi: fotoPagi.length ? fotoPagi[0].FotoURL : '',
      fotoSore: fotoSore.length ? fotoSore[0].FotoURL : '',
      fotoPagiID: fotoPagi.length ? fotoPagi[0].DriveFileID : '',
      fotoSoreID: fotoSore.length ? fotoSore[0].DriveFileID : '',
      ringkasan: ringkasan,
    };
  } catch (e) {
    return _err('Gagal laporan harian: ' + e.message);
  }
}
function _hitungRingkasanDariData(tanggal, pagiRows, pegawaiList) {
  var cnt = { hadir: 0, alpha: 0, sakit: 0, izin: 0, cuti: 0, dl: 0, wfh: 0 };
  var names = { hadir: [], alpha: [], sakit: [], izin: [], cuti: [], dl: [], wfh: [] };
  var mapJ = { HADIR: 'hadir', APEL: 'hadir', WFH: 'wfh', SAKIT: 'sakit', IZIN: 'izin', CUTI: 'cuti', SPT_DL: 'dl', ALPHA: 'alpha' };
  pagiRows.forEach(function (r) {
    var k = mapJ[r.JenisApel] || 'alpha';
    cnt[k]++;
    names[k].push(r.Nama);
  });
  var total = pegawaiList ? pegawaiList.length : pagiRows.length;
  var pct = total > 0 ? Math.round(((cnt.hadir + cnt.wfh) / total) * 100) : 0;
  return {
    success: true,
    counts: cnt,
    names: names,
    total: total,
    pct: pct,
    ringkasanTeks: _formatRingkasanTeks(cnt, names, total),
  };
}
function _formatRingkasanTeks(cnt, names, total) {
  var lines = ['📋 RINGKASAN KEHADIRAN', '━━━━━━━━━━━━━━━━━━━━'];
  if (cnt.hadir) lines.push('✅ HADIR (' + cnt.hadir + '): ' + (names.hadir || []).join(', '));
  if (cnt.wfh) lines.push('🏠 WFH (' + cnt.wfh + '): ' + (names.wfh || []).join(', '));
  if (cnt.alpha) lines.push('🔴 ALPHA (' + cnt.alpha + '): ' + (names.alpha || []).join(', '));
  if (cnt.sakit) lines.push('🏥 SAKIT (' + cnt.sakit + '): ' + (names.sakit || []).join(', '));
  if (cnt.izin) lines.push('📩 IZIN (' + cnt.izin + '): ' + (names.izin || []).join(', '));
  if (cnt.cuti) lines.push('🏖️ CUTI (' + cnt.cuti + '): ' + (names.cuti || []).join(', '));
  if (cnt.dl) lines.push('🚗 DL (' + cnt.dl + '): ' + (names.dl || []).join(', '));
  lines.push('━━━━━━━━━━━━━━━━━━━━');
  lines.push('📊 Total: ' + (cnt.hadir + cnt.wfh) + '/' + total + ' hadir (' + (total > 0 ? Math.round(((cnt.hadir + cnt.wfh) / total) * 100) : 0) + '%)');
  return lines.join('\n');
}
// ══════════════════════════════════════════════════════
// REKAPITULASI BULANAN
// ══════════════════════════════════════════════════════
function getRekapitulasi(token, filter) {
  try {
    _auth(token);
    filter = filter || {};
    var data = null;
    // v9.13: untuk satu bulan penuh (tanpa filter NIP) rekap DIHITUNG LANGSUNG dari data apel, sehingga
    // langsung tampil meskipun admin belum menekan "Generate" dan meskipun baru sebagian pegawai yang absen.
    if (filter.bulan && filter.tahun && !filter.nip && !filter.hanyaSheet) {
      try {
        data = _rekapitulasiLangsung(parseInt(filter.bulan, 10), parseInt(filter.tahun, 10));
      } catch (eLg) {
        Logger.log('getRekapitulasi langsung gagal, pakai sheet: ' + eLg.message);
        data = null;
      }
    }
    if (!data) {
      data = _rows(CONFIG.SHEETS.REKAPITULASI);
      if (filter.bulan) {
        data = data.filter(function (r) {
          return String(r.Bulan || '') === String(filter.bulan);
        });
      }
      if (filter.tahun) {
        data = data.filter(function (r) {
          return String(r.Tahun || '') === String(filter.tahun);
        });
      }
      if (filter.nip) {
        data = data.filter(function (r) {
          return String(r.NIP || '').trim() === String(filter.nip).trim();
        });
      }
    }
    _sortByJenjang(data);
    return { success: true, data: data };
  } catch (e) {
    return _err('Gagal: ' + e.message);
  }
}
// v9.13 — Rekap bulanan langsung dari data apel (bentuk baris sama dengan sheet Rekapitulasi).
// Semua pegawai AKTIF ikut (sama seperti hasil "Generate"), ditambah baris tersimpan di sheet
// Rekapitulasi milik pegawai yang sudah tidak aktif/terhapus supaya riwayat lama tidak hilang.
function _rekapitulasiLangsung(bulan, tahun) {
  if (!(bulan >= 1 && bulan <= 12) || !tahun) throw new Error('Bulan/tahun tidak valid');
  // v10.0: pegawai yang dimutasi keluar tetap ikut pada bulan-bulan masa tugasnya (riwayat tidak hilang)
  var pegAktif = typeof _mutPegawaiUntukBulan === 'function'
    ? _mutPegawaiUntukBulan(bulan, tahun)
    : _rows(CONFIG.SHEETS.PEGAWAI).filter(function (p) {
        return String(p.Status || 'AKTIF').trim().toUpperCase() === 'AKTIF';
      });
  var hasil = _hitungRekapBulanan(bulan, tahun, pegAktif);
  var sudah = {},
    out = [],
    now = _nowStr();
  hasil.forEach(function (h) {
    sudah[h.nip] = true;
    out.push({
      ID: '',
      Bulan: bulan,
      Tahun: tahun,
      NIP: h.nip,
      Nama: h.nama,
      UnitKerja: h.unitKerja,
      Jabatan: h.jabatan,
      TotalHadir: h.hadir + h.wfh,
      TotalAlpha: h.alpha,
      TotalSakit: h.sakit,
      TotalIzin: h.izin,
      TotalDL: h.dl,
      TotalCuti: h.cuti,
      TotalWFH: h.wfh,
      UpdatedAt: now,
      Langsung: true,
    });
  });
  try {
    _rows(CONFIG.SHEETS.REKAPITULASI).forEach(function (r) {
      if (String(r.Bulan || '') !== String(bulan) || String(r.Tahun || '') !== String(tahun)) return;
      var n = String(r.NIP || '').trim();
      if (!n || sudah[n]) return;
      sudah[n] = true;
      out.push(r);
    });
  } catch (eS) {}
  return out;
}
function generateRekapBulanan(token, bulan, tahun) {
  try {
    var sess0 = _auth(token);
    if (sess0.role !== 'ADMIN') return _err('Akses ditolak. Hanya Admin.'); // cek peran SEBELUM mengantre kunci
    return _denganKunci(function () {
      return _generateRekapBulananInti(token, bulan, tahun);
    }, 60000);
  } catch (e) {
    return _err('Gagal generate rekap: ' + e.message);
  }
}
function _generateRekapBulananInti(token, bulan, tahun) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') return _err('Akses ditolak. Hanya Admin.');
    bulan = parseInt(bulan, 10);
    tahun = parseInt(tahun, 10);
    if (!(bulan >= 1 && bulan <= 12) || !(tahun >= 2000 && tahun <= 2100)) {
      return _err('Bulan/tahun tidak valid');
    }
    // v10.0: ikutkan pegawai yang dimutasi pada bulan masa tugasnya
    var pegAktif = typeof _mutPegawaiUntukBulan === 'function'
      ? _mutPegawaiUntukBulan(bulan, tahun)
      : _rows(CONFIG.SHEETS.PEGAWAI).filter(function (p) {
          return String(p.Status || 'AKTIF').trim().toUpperCase() === 'AKTIF';
        });
    var hasil = _hitungRekapBulanan(bulan, tahun, pegAktif);
    var rekSheet = _getSheet(CONFIG.SHEETS.REKAPITULASI);
    var existVals = rekSheet.getDataRange().getValues();
    var RC = CONFIG.REKAP_COL;
    var existMap = {};
    for (var ei = 1; ei < existVals.length; ei++) {
      var enip = String(existVals[ei][RC.NIP]).trim();
      if (parseInt(existVals[ei][RC.BULAN], 10) === bulan && parseInt(existVals[ei][RC.TAHUN], 10) === tahun && enip) {
        existMap[enip] = ei + 1;
      }
    }
    var updateOps = [],
      newRows = [];
    _rekapIdCounter = null;
    for (var p = 0; p < hasil.length; p++) {
      var h = hasil[p];
      // Konvensi sheet: TotalHadir sudah MENCAKUP WFH (TotalWFH = bagian darinya)
      var rowData = [h.hadir + h.wfh, h.alpha, h.sakit, h.izin, h.dl, h.cuti, h.wfh, _nowStr()];
      if (existMap[h.nip]) {
        updateOps.push({ row: existMap[h.nip], data: rowData });
      } else {
        newRows.push([_nextRekapId(), bulan, tahun, h.nip, h.nama, h.unitKerja, h.jabatan].concat(rowData));
      }
    }
    for (var u = 0; u < updateOps.length; u++) {
      rekSheet.getRange(updateOps[u].row, 8, 1, 8).setValues([updateOps[u].data]);
    }
    if (newRows.length > 0) {
      rekSheet.getRange(rekSheet.getLastRow() + 1, 1, newRows.length, newRows[0].length).setValues(newRows);
    }
    SpreadsheetApp.flush();
    _log(sess.username, 'GEN_REKAP', bulan + '/' + tahun);
    return {
      success: true,
      message: 'Rekapitulasi ' + bulan + '/' + tahun + ' berhasil (' + newRows.length + ' baru, ' + updateOps.length + ' diupdate)',
    };
  } catch (e) {
    return _err('Gagal generate rekap: ' + e.message);
  }
}
// v9.10 — Penghitung rekap bulanan TERPUSAT (dipakai generateRekapBulanan & dasbor Pemda).
// Dihitung langsung dari sheet ApelPagi, tidak bergantung pada sheet Rekapitulasi.
// Perbaikan: ALPHA hanya dihitung untuk hari kerja yang SUDAH LEWAT (sampai kemarin; hari ini hanya
// bila pemicu 23:00 sudah menulis baris ALPHA). Dulu seluruh hari kerja dalam bulan (termasuk hari
// yang belum terjadi) dikurangi jumlah kehadiran sehingga alpha menggelembung.
// Hari tanpa baris: dilewati bila ASN Tugas Luar, dihitung CUTI bila Status Khusus Cuti, dan tidak
// dihitung sebelum tanggal ASN terdaftar. Mengembalikan array per pegawai:
// { nip, nama, unitKerja, jabatan, hadir (HADIR+APEL, TANPA WFH), wfh, sakit, izin, dl, cuti, alpha }
function _hitungRekapBulanan(bulan, tahun, pegList, allPagi) {
  bulan = parseInt(bulan, 10);
  tahun = parseInt(tahun, 10);
  if (!pegList) {
    pegList =
      typeof _mutPegawaiUntukBulan === 'function'
        ? _mutPegawaiUntukBulan(bulan, tahun)
        : _rows(CONFIG.SHEETS.PEGAWAI).filter(function (p) {
            return String(p.Status || 'AKTIF').trim().toUpperCase() === 'AKTIF';
          });
  }
  allPagi = allPagi || _rows(CONFIG.SHEETS.APEL_PAGI);
  var bStr = bulan < 10 ? '0' + bulan : '' + bulan;
  var akhirBulan = new Date(tahun, bulan, 0).getDate();
  var tp = _todayStr().split('/');
  var tHari = parseInt(tp[0], 10),
    tBln = parseInt(tp[1], 10),
    tThn = parseInt(tp[2], 10);
  var batas; // hari terakhir pada bulan ini yang sudah lewat
  if (tahun < tThn || (tahun === tThn && bulan < tBln)) batas = akhirBulan;
  else if (tahun === tThn && bulan === tBln) batas = Math.min(akhirBulan, tHari - 1);
  else batas = 0;
  var liburSet = {};
  try {
    _rows(CONFIG.SHEETS.HARI_LIBUR).forEach(function (r) {
      liburSet[_normalizeTanggal(r.Tanggal)] = true;
    });
  } catch (eL) {}
  function pad(n) {
    return n < 10 ? '0' + n : '' + n;
  }
  var hkLampau = [];
  for (var d = 1; d <= batas; d++) {
    var dy = new Date(tahun, bulan - 1, d).getDay();
    if (dy === 0 || dy === 6) continue;
    if (liburSet[pad(d) + '/' + bStr + '/' + tahun]) continue;
    hkLampau.push(d);
  }
  var periode = bStr + '/' + tahun;
  var perNip = {};
  allPagi.forEach(function (r) {
    if (_bulanTahun(r.Tanggal) !== periode) return;
    var n = String(r.NIP || '').trim();
    if (!n) return;
    (perNip[n] = perNip[n] || []).push(r);
  });
  return pegList.map(function (p) {
    var nip = String(p.NIP || '').trim();
    var c = { hadir: 0, wfh: 0, sakit: 0, izin: 0, dl: 0, cuti: 0, alpha: 0 };
    var hariAda = {},
      hariAlpha = {};
    (perNip[nip] || []).forEach(function (r) {
      var hr = parseInt(_normalizeTanggal(r.Tanggal).split('/')[0], 10);
      var j = String(r.JenisApel || '').toUpperCase();
      hariAda[hr] = true;
      if (j === 'HADIR' || j === 'APEL') c.hadir++;
      else if (j === 'WFH') c.wfh++;
      else if (j === 'SAKIT') c.sakit++;
      else if (j === 'IZIN') c.izin++;
      else if (j === 'SPT_DL') c.dl++;
      else if (j === 'CUTI') c.cuti++;
      else if (j === 'ALPHA') {
        if (!hariAlpha[hr]) {
          hariAlpha[hr] = true;
          c.alpha++;
        }
      }
    });
    // tanggal ASN terdaftar (hari sebelumnya tidak dihitung alpha)
    var terdaftarKe = 0; // 0 = tidak membatasi; >0 = hari ke-N pada bulan ini; 99 = terdaftar setelah bulan ini
    var mc = String(p.CreatedAt || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (mc) {
      var cy = parseInt(mc[3], 10),
        cm = parseInt(mc[2], 10),
        cd = parseInt(mc[1], 10);
      if (cy > tahun || (cy === tahun && cm > bulan)) terdaftarKe = 99;
      else if (cy === tahun && cm === bulan) terdaftarKe = cd;
    }
    // v10.0: hanya hari pada masa tugas di OPD ini (TglMulaiTugas .. TglSelesaiTugas) yang dihitung
    var _rgTugas = typeof _mutRentangHari === 'function' ? _mutRentangHari(p, bulan, tahun) : { awal: 1, akhir: 99 };
    hkLampau.forEach(function (dd) {
      if (hariAda[dd]) return;
      if (dd < _rgTugas.awal || dd > _rgTugas.akhir) return;
      if (terdaftarKe && dd < terdaftarKe) return;
      var sk = _statusKhususAktifPadaTanggal(p, pad(dd) + '/' + bStr + '/' + tahun);
      if (sk === 'TUGAS_LUAR') return;
      if (sk === 'CUTI') {
        c.cuti++;
        return;
      }
      c.alpha++;
    });
    return { nip: nip, nama: p.Nama || '', unitKerja: p.UnitKerja || '', jabatan: p.Jabatan || '', hadir: c.hadir, wfh: c.wfh, sakit: c.sakit, izin: c.izin, dl: c.dl, cuti: c.cuti, alpha: c.alpha };
  });
}
function getLaporanBulanan(token, bulan, tahun) {
  try {
    _auth(token);
    var rekap = getRekapitulasi(token, { bulan: bulan, tahun: tahun }).data || [];
    var peg = getPegawai(token, { status: 'AKTIF' }).data || [];
    var summary = { totalPegawai: peg.length, totalHadir: 0, totalAlpha: 0, totalSakit: 0, totalIzin: 0, totalDL: 0, totalCuti: 0, totalWFH: 0 };
    for (var i = 0; i < rekap.length; i++) {
      summary.totalHadir += parseInt(rekap[i].TotalHadir) || 0;
      summary.totalAlpha += parseInt(rekap[i].TotalAlpha) || 0;
      summary.totalSakit += parseInt(rekap[i].TotalSakit) || 0;
      summary.totalIzin += parseInt(rekap[i].TotalIzin) || 0;
      summary.totalDL += parseInt(rekap[i].TotalDL) || 0;
      summary.totalCuti += parseInt(rekap[i].TotalCuti) || 0;
      summary.totalWFH += parseInt(rekap[i].TotalWFH) || 0;
    }
    var hk = _hitungHariKerja(parseInt(bulan), parseInt(tahun));
    return { success: true, bulan: bulan, tahun: tahun, hariKerja: hk, summary: summary, detail: rekap };
  } catch (e) {
    return _err('Gagal laporan bulanan: ' + e.message);
  }
}
function getDataGrafik(token, bulan, tahun) {
  try {
    _auth(token);
    var allPagi = _rows(CONFIG.SHEETS.APEL_PAGI);
    var bStr = String(bulan).length === 1 ? '0' + bulan : String(bulan);
    var days = new Date(parseInt(tahun), parseInt(bulan), 0).getDate();
    var tren = [];
    for (var d = 1; d <= days; d++) {
      var dd = d < 10 ? '0' + d : '' + d;
      var tgl = dd + '/' + bStr + '/' + tahun;
      var hadir = allPagi.filter(function (r) {
        return _normalizeTanggal(r.Tanggal || '') === tgl && (r.JenisApel === 'HADIR' || r.JenisApel === 'APEL' || r.JenisApel === 'WFH');
      }).length;
      var alpha = allPagi.filter(function (r) {
        return _normalizeTanggal(r.Tanggal || '') === tgl && r.JenisApel === 'ALPHA';
      }).length;
      tren.push({ hari: d, tanggal: tgl, hadir: hadir, alpha: alpha });
    }
    return { success: true, bulan: bulan, tahun: tahun, trenHarian: tren };
  } catch (e) {
    return _err('Gagal data grafik: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════
// MANAJEMEN USER
// ══════════════════════════════════════════════════════
function getAllUsers(token) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') {
      return _err('Akses ditolak');
    }
    // v9.7: tandai ASN yang masih memakai password awal (tampilkan password awalnya);
    // password yang sudah diganti ASN tersimpan sebagai hash dan TIDAK bisa dilihat siapa pun.
    var _dpw = '',
      _hDef = '';
    try {
      _dpw = _defaultPw();
      if (_dpw) _hDef = String(_hashPw(_dpw)).toLowerCase();
    } catch (eDp) {}
    var data = _rows(CONFIG.SHEETS.USERS).map(function (u) {
      var _st = '',
        _pa = '';
      if (
        _hDef &&
        String(u.Role || '')
          .trim()
          .toUpperCase() === 'ASN'
      ) {
        var _hs = String(u.PasswordHash || '')
          .trim()
          .toLowerCase();
        if (_hs) {
          if (_hs === _hDef) {
            _st = 'AWAL';
            _pa = _dpw;
          } else {
            _st = 'DIGANTI';
          }
        }
      }
      return {
        ID: u.ID,
        Username: u.Username,
        Nama: u.Nama,
        Role: u.Role,
        NIP: u.NIP,
        UnitKerja: u.UnitKerja,
        Status: u.Status,
        CreatedAt: u.CreatedAt,
        LastLogin: u.LastLogin,
        PwStatus: _st,
        PwAwal: _pa,
      };
    });
    return { success: true, data: data };
  } catch (e) {
    return _err('Gagal: ' + e.message);
  }
}
function registerUser(token, data) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') {
      return _err('Akses ditolak');
    }
    var username = _str(data.username || '');
    var password = _str(data.password || '');
    var nama = _str(data.nama || '');
    if (!username || !password || !nama) {
      return _err('Username, password, nama wajib diisi');
    }
    if (password.length < 6) {
      return _err('Password minimal 6 karakter');
    }
    var _roleBaru = String(data.role || 'ASN')
      .trim()
      .toUpperCase();
    if (_roleBaru !== 'ADMIN' && _roleBaru !== 'ASN') {
      return _err('Role tidak valid (hanya ADMIN atau ASN)');
    }
    data.role = _roleBaru;
    if (!/^[A-Za-z0-9._@-]{3,50}$/.test(username)) {
      return _err('Username 3-50 karakter: huruf, angka, titik, @, minus, garis bawah (tanpa spasi)');
    }
    var exists = _rows(CONFIG.SHEETS.USERS).filter(function (u) {
      return String(u.Username || '').toLowerCase() === username.toLowerCase();
    });
    if (exists.length) {
      return _err('Username "' + username + '" sudah digunakan');
    }
    _getSheet(CONFIG.SHEETS.USERS).appendRow([_genID(), username, _pwHashSimpan(password), nama, data.role || 'ASN', data.nip || '', data.unitKerja || '', data.status || 'AKTIF', _nowStr(), '']);
    SpreadsheetApp.flush();
    try {
      if (data.role === 'ADMIN' && _isMulti() && _tenantKode()) _krSinkron(_tenantKode(), username, password, sess.username);
    } catch (eKr) {}
    _log(sess.username, 'TAMBAH_USER', username);
    return { success: true, message: 'User ' + username + ' berhasil ditambahkan' };
  } catch (e) {
    return _err('Gagal: ' + e.message);
  }
}
function updateUser(token, oldUsername, data) {
  try {
    var sess = _auth(token);
    var isSelf = sess.username === oldUsername;
    if (!isSelf && sess.role !== 'ADMIN') {
      return _err('Akses ditolak');
    }
    var sheet = _getSheet(CONFIG.SHEETS.USERS);
    var vals = sheet.getDataRange().getValues();
    for (var i = 1; i < vals.length; i++) {
      if (String(vals[i][1]).trim() === String(oldUsername).trim()) {
        if (data.role !== undefined) {
          var _roleUbah = String(data.role).trim().toUpperCase();
          if (_roleUbah !== 'ADMIN' && _roleUbah !== 'ASN') {
            return _err('Role tidak valid (hanya ADMIN atau ASN)');
          }
          data.role = _roleUbah;
        }
        var newPw = data.password && String(data.password).length >= 6 ? _pwHashSimpan(data.password) : vals[i][2];
        sheet
          .getRange(i + 1, 3, 1, 8)
          .setValues([
            [
              newPw,
              String(data.nama !== undefined ? data.nama : vals[i][3]),
              isSelf ? vals[i][4] : String(data.role !== undefined ? data.role : vals[i][4]),
              String(data.nip !== undefined ? data.nip : vals[i][5]),
              String(data.unitKerja !== undefined ? data.unitKerja : vals[i][6]),
              isSelf ? vals[i][7] : String(data.status !== undefined ? data.status : vals[i][7]),
              vals[i][8],
              _nowStr(),
            ],
          ]);
        SpreadsheetApp.flush();
        try {
          var _roleAkhir = String(isSelf ? vals[i][4] : data.role !== undefined ? data.role : vals[i][4])
            .trim()
            .toUpperCase();
          if (data.password && String(data.password).length >= 6 && _roleAkhir === 'ADMIN' && _isMulti() && _tenantKode()) _krSinkron(_tenantKode(), oldUsername, data.password, sess.username);
        } catch (eKr) {}
        _log(sess.username, 'UPDATE_USER', oldUsername);
        return { success: true, message: 'Data user berhasil diperbarui' };
      }
    }
    return _err('User tidak ditemukan');
  } catch (e) {
    return _err('Gagal: ' + e.message);
  }
}
function deleteUser(token, username) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') {
      return _err('Akses ditolak');
    }
    if (sess.username === username) {
      return _err('Tidak dapat menghapus akun sendiri');
    }
    var sheet = _getSheet(CONFIG.SHEETS.USERS);
    var vals = sheet.getDataRange().getValues();
    for (var i = 1; i < vals.length; i++) {
      if (String(vals[i][1]).trim() === String(username).trim()) {
        sheet.deleteRow(i + 1);
        SpreadsheetApp.flush();
        _log(sess.username, 'HAPUS_USER', username);
        return { success: true, message: 'User ' + username + ' berhasil dihapus' };
      }
    }
    return _err('User tidak ditemukan');
  } catch (e) {
    return _err('Gagal: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════
// HELPERS — REKAP
// ══════════════════════════════════════════════════════
// _rekap() kini ada di Kunci.gs (aman dari tabrakan data).
function _resetRekapUntukTanggal(tanggal, sheetName, preserveSystemAuto) {
  try {
    sheetName = sheetName || CONFIG.SHEETS.APEL_PAGI;
    var tglNorm = _normalizeTanggal(tanggal);
    if (tglNorm.split('/').length < 3) return;
    var peta = { HADIR: 'HADIR', APEL: 'HADIR', WFH: 'WFH', SAKIT: 'SAKIT', IZIN: 'IZIN', CUTI: 'CUTI', SPT_DL: 'DL', ALPHA: 'ALPHA' };
    var entries = [];
    _rows(sheetName).forEach(function (r) {
      if (_normalizeTanggal(r.Tanggal || '') !== tglNorm) return;
      // baris otomatis (SYSTEM_AUTO) tidak pernah dihitung rekap terpisah -- jangan dikurangi
      if (preserveSystemAuto && String(r.InputBy) === LABEL_INPUT_OTOMATIS) return;
      var jenis = peta[r.JenisApel];
      if (!jenis) return;
      entries.push({ nip: String(r.NIP || '').trim(), tanggal: tglNorm, jenis: jenis, delta: -1 });
    });
    _rekapUbah(entries); // satu kali baca/tulis, di dalam kunci
  } catch (e) {
    Logger.log('_resetRekapUntukTanggal: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════
// HELPERS — UMUM
// ══════════════════════════════════════════════════════
function _getSheet(name) {
  if (name === CONFIG.SHEETS.CONFIG) {
    _cfgMemo = null;
  } // v9.10: akses sheet Config = bisa menulis -> buang memo
  var s = _ss().getSheetByName(name);
  if (!s) {
    _ensureSheets();
    s = _ss().getSheetByName(name);
  }
  if (!s) {
    throw new Error('Sheet "' + name + '" tidak ditemukan');
  }
  return s;
}
// FIX v5.5: _rows() — normalisasi semua nilai dari Google Sheets
// Khususnya kolom Tanggal yang bisa berupa Date object
function _rows(sheetName) {
  var sheet = _getSheet(sheetName);
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) {
    return [];
  }
  var vals = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  var hdrs = vals[0];
  var result = [];
  // Temukan kolom Tanggal untuk normalisasi khusus
  var tglColIdx = -1;
  for (var hi = 0; hi < hdrs.length; hi++) {
    if (String(hdrs[hi]).trim() === 'Tanggal') {
      tglColIdx = hi;
      break;
    }
  }
  for (var i = 1; i < vals.length; i++) {
    var hasAnyValue = false;
    for (var j = 0; j < vals[i].length; j++) {
      if (vals[i][j] !== '' && vals[i][j] !== null && vals[i][j] !== undefined) {
        hasAnyValue = true;
        break;
      }
    }
    if (!hasAnyValue) continue;
    var obj = {};
    for (var j2 = 0; j2 < hdrs.length; j2++) {
      var key = String(hdrs[j2]).trim();
      if (key) {
        var rawVal = vals[i][j2];
        // FIX: Normalisasi kolom Tanggal → selalu string dd/MM/yyyy
        if (j2 === tglColIdx && rawVal !== undefined && rawVal !== null && rawVal !== '') {
          obj[key] = _normalizeTanggal(rawVal);
        } else {
          obj[key] = rawVal !== undefined && rawVal !== null ? String(rawVal) : '';
        }
      }
    }
    result.push(obj);
  }
  return result;
}
function _bulanTahun(tgl) {
  if (!tgl) return '';
  var tglStr = _normalizeTanggal(tgl);
  var p = tglStr.split('/');
  if (p.length < 3) return '';
  var b = String(parseInt(p[1]));
  b = b.length < 2 ? '0' + b : b;
  return b + '/' + p[2];
}
function _parseDate(tglStr) {
  var norm = _normalizeTanggal(tglStr);
  var p = norm.split('/');
  return new Date(parseInt(p[2]), parseInt(p[1]) - 1, parseInt(p[0]));
}
function _hashPw(pw) {
  if (!CONFIG.SALT) {
    throw new Error('Script Property "SALT" belum diisi.');
  }
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, pw + CONFIG.SALT, Utilities.Charset.UTF_8);
  var hex = '';
  for (var i = 0; i < bytes.length; i++) {
    var b = ((bytes[i] + 256) & 0xff).toString(16);
    hex += (b.length < 2 ? '0' : '') + b;
  }
  return hex;
}
function _str(v) {
  return v !== undefined && v !== null ? String(v).trim() : '';
}
function _genID() {
  return Utilities.getUuid().replace(/-/g, '').substring(0, 12).toUpperCase();
}
function _genToken() {
  return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
}
function _nowStr() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'dd/MM/yyyy HH:mm:ss');
}
/** Angka → dua digit: 7 → "07" */
function _pad2(n) {
  return (n < 10 ? '0' : '') + n;
}
/**
 * Baca nilai sel jam apel menjadi teks "HH:mm".
 * Sel bertipe waktu di Google Sheets dikembalikan sebagai Date bertahun 1899,
 * jadi tahun sengaja tidak divalidasi.
 */
function _jamStr(v) {
  if (v === null || v === undefined || v === '' || v === 0) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') {
    if (isNaN(v.getTime())) return '';
    return _pad2(v.getHours()) + ':' + _pad2(v.getMinutes());
  }
  if (typeof v === 'number' && isFinite(v)) {
    var frac = v < 1 ? v : v - Math.floor(v);
    var total = Math.round(frac * 1440) % 1440;
    return _pad2(Math.floor(total / 60)) + ':' + _pad2(total % 60);
  }
  var s = String(v).trim();
  var m = s.match(/^(\d{1,2}):(\d{2})/) || s.match(/\b(\d{1,2}):(\d{2})(?::\d{2})?\b/);
  if (m) {
    var h = parseInt(m[1], 10),
      mi = parseInt(m[2], 10);
    if (h <= 23 && mi <= 59) return _pad2(h) + ':' + _pad2(mi);
  }
  return '';
}
function _todayStr() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'dd/MM/yyyy');
}
function _jamNow() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'HH:mm:ss');
}
function _hari(tanggal) {
  if (!tanggal) return '';
  try {
    var norm = _normalizeTanggal(tanggal);
    var p = norm.split('/');
    if (p.length < 3) return '';
    return ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][new Date(parseInt(p[2]), parseInt(p[1]) - 1, parseInt(p[0])).getDay()];
  } catch (e) {
    return '';
  }
}
function _hitungHariKerja(bln, thn) {
  var c = 0,
    days = new Date(thn, bln, 0).getDate();
  // Ambil daftar hari libur untuk tahun ini (sekali saja, hindari query berulang)
  var liburSet = {};
  try {
    var liburData = _rows(CONFIG.SHEETS.HARI_LIBUR);
    liburData.forEach(function (r) {
      liburSet[_normalizeTanggal(r.Tanggal)] = true;
    });
  } catch (e) {}
  var bStr = bln < 10 ? '0' + bln : '' + bln;
  for (var d = 1; d <= days; d++) {
    var dy = new Date(thn, bln - 1, d).getDay();
    if (dy === 0 || dy === 6) continue; // skip weekend
    var dStr = d < 10 ? '0' + d : '' + d;
    var tglStr = dStr + '/' + bStr + '/' + thn;
    if (liburSet[tglStr]) continue; // skip hari libur
    c++;
  }
  return c;
}
function _err(msg) {
  return { success: false, message: String(msg) };
}
function _log(user, aksi, detail) {
  try {
    var sheet = _getSheet(CONFIG.SHEETS.LOG);
    sheet.appendRow([_genID(), _nowStr(), user, aksi, String(detail || '').substring(0, 500), '']);
    var lr = sheet.getLastRow();
    if (lr > 5001) {
      sheet.deleteRows(2, Math.min(lr - 5001, 100));
    }
  } catch (e) {
    /* silent */
  }
}
// ══════════════════════════════════════════════════════
// TRIGGERS
// ══════════════════════════════════════════════════════
function setupTriggers() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('triggerAlphaHarian').timeBased().everyDays(1).atHour(23).create();
  ScriptApp.newTrigger('triggerRekapBulanan').timeBased().onMonthDay(1).atHour(1).create();
  ScriptApp.newTrigger('triggerBackupBulanan').timeBased().onMonthDay(1).atHour(2).create();   // cadangan otomatis 1 bulan sekali
  // v9.0: sinkron ringkasan semua OPD ke spreadsheet induk Pemda (aktif hanya jika modul Pemda dipasang)
  if (_isMulti()) {
    ScriptApp.newTrigger('triggerSinkronPemda').timeBased().everyMinutes(30).create();
  }
  return { success: true, message: 'Triggers terpasang (alpha 23:00, rekap bulanan, cadangan otomatis tiap tanggal 1 pukul 02:00' + (_isMulti() ? ', sinkron Pemda tiap 30 menit' : '') + ')' };
}
function _triggerAlphaHarianOPDInti() {
  try {
    var today = _todayStr();
    // ── FIX: Skip jika hari ini weekend ──
    if (_isWeekend(today)) {
      _log('SYSTEM', 'TRIGGER_ALPHA_SKIP', today + ' — Weekend, tidak diproses');
      return;
    }
    // ── FIX: Skip jika hari ini hari libur terdaftar ──
    if (_isHariLibur(today)) {
      _log('SYSTEM', 'TRIGGER_ALPHA_SKIP', today + ' — Hari Libur, tidak diproses');
      return;
    }
    var tok = 'SYS_' + _genToken();
    _sessionCache().put(
      'SESS_' + tok,
      JSON.stringify({
        username: 'SYSTEM',
        nama: 'System',
        role: 'ADMIN',
        nip: '',
        unitKerja: '',
        opd: _tenantKode(),
        loginAt: new Date().getTime(),
      }),
      300,
    );
    var pegList = getPegawai(tok, { status: 'AKTIF' }).data || [];
    var allPagi = _rows(CONFIG.SHEETS.APEL_PAGI).filter(function (r) {
      return _normalizeTanggal(r.Tanggal) === today;
    });
    var hSet = {};
    allPagi.forEach(function (r) {
      hSet[String(r.NIP || '').trim()] = true;
    });
    var newAlphaRows = [];
    var sheet = _getSheet(CONFIG.SHEETS.APEL_PAGI);
    var hari = _hari(today);
    var jam = _jamNow();
    var skipTugasLuar = 0,
      autoCuti = 0;
    pegList.forEach(function (p) {
      var nip = String(p.NIP || '').trim();
      if (typeof _mutAdaPadaTanggal === 'function' && !_mutAdaPadaTanggal(p, today)) return; // v10.0: di luar masa tugas OPD ini
      if (nip && !hSet[nip]) {
        // ← TAMBAH: cek Status Khusus (Tugas di Dinas Lain / Cuti) sebelum menandai Alpha
        var skAktif = _statusKhususAktifPadaTanggal(p, today);
        if (skAktif === 'TUGAS_LUAR') {
          // Sedang dinotatugaskan ke dinas/instansi lain -- LEWATI TOTAL, jangan
          // tulis baris apa pun & jangan sentuh rekap, supaya data absennya
          // benar-benar tidak berubah selagi bertugas di tempat lain.
          skipTugasLuar++;
          return;
        }
        if (skAktif === 'CUTI') {
          // Sedang cuti sesuai rentang tanggal yang diatur admin -> catat CUTI,
          // BUKAN Alpha.
          newAlphaRows.push([
            _genApelPagiID(),
            _tglToDateObj(today),
            hari,
            jam,
            nip,
            p.Nama,
            p.UnitKerja,
            p.Jabatan || '',
            'CUTI',
            'Auto-status: sedang Cuti (Pengaturan Status Khusus ASN)',
            'SYSTEM',
            _nowStr(),
          ]);
          _rekap(nip, p.Nama, p.UnitKerja, p.Jabatan || '', today, 'CUTI');
          autoCuti++;
          return;
        }
        // SESUDAH:
        newAlphaRows.push([_genApelPagiID(), _tglToDateObj(today), hari, jam, nip, p.Nama, p.UnitKerja, p.Jabatan || '', 'ALPHA', 'Auto-trigger Alpha', 'SYSTEM', _nowStr()]);
        _rekap(nip, p.Nama, p.UnitKerja, p.Jabatan || '', today, 'ALPHA');
      }
    });
    if (newAlphaRows.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, newAlphaRows.length, newAlphaRows[0].length).setValues(newAlphaRows);
      SpreadsheetApp.flush();
    }
    _log('SYSTEM', 'TRIGGER_ALPHA', today + ' — ' + newAlphaRows.length + ' baris diproses (termasuk ' + autoCuti + ' auto-Cuti), ' + skipTugasLuar + ' ASN dilewati (Tugas di Dinas Lain)');
    // ── FIX: setelah status Apel Pagi hari ini final (termasuk yang baru
    // ditandai Alpha), sinkronkan/tutup Apel Sore hari ini juga:
    // - WFH/Sakit/Cuti/DL/Alpha -> otomatis (tidak perlu apel sore manual)
    // - Hadir/Izin yang belum apel sore -> ditandai Alpha Sore ──
    try {
      _prosesAlphaSoreHarian(today, hari);
    } catch (eSore) {
      Logger.log('triggerAlphaHarian: gagal proses sore -- ' + eSore.message);
    }
  } catch (e) {
    Logger.log('triggerAlphaHarian: ' + e.message);
  }
}
// Dipanggil di akhir triggerAlphaHarian (bukan trigger terpisah, supaya urutannya
// terjamin: status Apel Pagi hari itu sudah final sebelum Apel Sore diproses).
function _prosesAlphaSoreHarian(today, hari) {
  var jam = _jamNow();
  var allPagi = _rows(CONFIG.SHEETS.APEL_PAGI).filter(function (r) {
    return _normalizeTanggal(r.Tanggal) === today;
  });
  var allSore = _rows(CONFIG.SHEETS.APEL_SORE).filter(function (r) {
    return _normalizeTanggal(r.Tanggal) === today;
  });
  var soreSet = {};
  allSore.forEach(function (r) {
    soreSet[String(r.NIP || '').trim()] = true;
  });
  var sheetSore = _getSheet(CONFIG.SHEETS.APEL_SORE);
  var newRows = [];
  allPagi.forEach(function (rp) {
    var nip = String(rp.NIP || '').trim();
    if (!nip || soreSet[nip]) return; // sudah ada entri sore (manual/otomatis)
    if (JENIS_OTOMATIS_LINTAS_SESI[rp.JenisApel]) {
      // Jaring pengaman -- seharusnya sudah terisi otomatis sejak Apel Pagi disimpan
      newRows.push([
        _genApelSoreID(),
        _tglToDateObj(today),
        hari,
        jam,
        nip,
        rp.Nama,
        rp.UnitKerja,
        rp.Jabatan || '',
        rp.JenisApel,
        'Otomatis mengikuti status Apel Pagi (' + rp.JenisApel + ')',
        LABEL_INPUT_OTOMATIS,
        _nowStr(),
      ]);
    } else {
      // Wajib Hadir/Izin tapi tidak melakukan Apel Sore -> Alpha
      newRows.push([
        _genApelSoreID(),
        _tglToDateObj(today),
        hari,
        jam,
        nip,
        rp.Nama,
        rp.UnitKerja,
        rp.Jabatan || '',
        'ALPHA',
        'Auto-trigger Alpha Sore (tidak melakukan Apel Sore)',
        'SYSTEM',
        _nowStr(),
      ]);
      _rekap(nip, rp.Nama, rp.UnitKerja, rp.Jabatan || '', today, 'ALPHA');
    }
  });
  if (newRows.length > 0) {
    sheetSore.getRange(sheetSore.getLastRow() + 1, 1, newRows.length, newRows[0].length).setValues(newRows);
    SpreadsheetApp.flush();
  }
  _log('SYSTEM', 'TRIGGER_ALPHA_SORE', today + ' — ' + newRows.length + ' baris (alpha/otomatis)');
}
// v9.16: proses alpha harian (cek -> tulis -> rekap) satu kesatuan di dalam kunci; berjalan malam hari.
function _triggerAlphaHarianOPD() {
  try {
    _denganKunci(_triggerAlphaHarianOPDInti, 180000);
  } catch (e) {
    Logger.log('triggerAlphaHarian (kunci): ' + e.message);
    try {
      _log('SYSTEM', 'TRIGGER_ALPHA_GAGAL', e.message);
    } catch (e2) {}
  }
}
function _triggerRekapBulananOPD() {
  try {
    var now = new Date();
    var bulanLalu = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    var bulan = bulanLalu.getMonth() + 1;
    var tahun = bulanLalu.getFullYear();
    var tok = 'SYS_' + _genToken();
    _sessionCache().put(
      'SESS_' + tok,
      JSON.stringify({
        username: 'SYSTEM',
        nama: 'System',
        role: 'ADMIN',
        nip: '',
        unitKerja: '',
        opd: _tenantKode(),
        loginAt: new Date().getTime(),
      }),
      300,
    );
    var result = generateRekapBulanan(tok, bulan, tahun);
    _log('SYSTEM', 'TRIGGER_REKAP_BULANAN', bulan + '/' + tahun + ' — ' + (result.message || ''));
  } catch (e) {
    Logger.log('triggerRekapBulanan: ' + e.message);
    _log('SYSTEM', 'TRIGGER_REKAP_ERROR', e.message);
  }
}
// ══════════════════════════════════════════════════════
// MENU & DEBUG
// ══════════════════════════════════════════════════════
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('⚙️ Apel ASN v' + CONFIG.VERSION)
    .addItem('🚀 Init All (Setup/Perbaikan Lengkap)', 'initAll')
    .addItem('🚀 Inisialisasi Sheet', 'initSpreadsheet')
    .addItem('⏰ Pasang Triggers', 'setupTriggers')
    .addItem('📊 Rekap Bulan Ini', 'menuRekapBulanIni')
    .addItem('🔄 Hitung Alpha Hari Ini', 'triggerAlphaHarian')
    .addSeparator()
    .addItem('🔧 Test Simpan Pagi', '_debugTestSimpanPagi')
    .addItem('🔍 DEBUG: Format Tanggal Sheet', 'debugFormatTanggalSheet') // ← BARU
    .addItem('🔍 DEBUG: Test Upload Foto', 'debugTestUploadFoto')
    .addItem('🔍 DEBUG: Cek Folder Drive', 'debugFolderDrive')
    .addItem('🔍 DEBUG: Cek & Perbaiki Header', 'debugFixHeaders')
    .addItem('🔑 Reset Password', 'menuResetAdminPw')
    .addItem('🔍 Debug Login', 'debugLogin')
    .addItem('ℹ️ Info Sistem', 'menuInfo')
    .addToUi();
}
function menuRekapBulanIni() {
  var tok = 'MENU_' + _genToken();
  _sessionCache().put(
    'SESS_' + tok,
    JSON.stringify({
      username: 'ADMIN',
      nama: 'Admin',
      role: 'ADMIN',
      nip: '',
      unitKerja: '',
      opd: _tenantKode(),
      loginAt: new Date().getTime(),
    }),
    300,
  );
  var now = new Date();
  var result = generateRekapBulanan(tok, now.getMonth() + 1, now.getFullYear());
  SpreadsheetApp.getUi().alert(result.message || 'Selesai');
}
function menuResetAdminPw() {
  var sheet = _getSheet(CONFIG.SHEETS.USERS);
  var vals = sheet.getDataRange().getValues();
  var pw = _passwordAcak(14);
  var count = 0;
  for (var i = 1; i < vals.length; i++) {
    var uname = String(vals[i][1]).toLowerCase().trim();
    if (uname === 'admin') {
      sheet.getRange(i + 1, 3).setValue(_pwHashBaru(pw));
      count++;
    }
  }
  if (count > 0) {
    SpreadsheetApp.getUi().alert('✅ Password akun admin direset.\n\nadmin / ' + pw + '\n\nCatat sekarang, lalu segera ganti setelah login.');
  } else {
    SpreadsheetApp.getUi().alert('Akun "admin" tidak ditemukan. Jalankan setupLogin() dari editor Apps Script.');
  }
}
function debugTestUploadFoto() {
  var ui = SpreadsheetApp.getUi();
  try {
    var testBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    var result = _saveFotoDriveV2(testBase64, 'TEST', 'debug', _todayStr());
    if (result.error) {
      ui.alert('❌ Gagal Upload\n\nError: ' + result.error);
    } else {
      ui.alert('✅ Upload BERHASIL!\n\nFile ID: ' + result.fileId);
      try {
        DriveApp.getFileById(result.fileId).setTrashed(true);
      } catch (e) {}
    }
  } catch (e) {
    ui.alert('❌ Exception:\n' + e.message);
  }
}
function debugFolderDrive() {
  var ui = SpreadsheetApp.getUi();
  var info = 'FOLDER_ID: ' + _tenantFolderId() + '\n\n';
  try {
    var f1 = DriveApp.getFolderById(_tenantFolderId());
    info += '✅ Valid: ' + f1.getName();
  } catch (e) {
    info += '❌ Tidak valid: ' + e.message;
  }
  ui.alert(info);
}
function debugFixHeaders() {
  var ui = SpreadsheetApp.getUi();
  try {
    var sheet = _getSheet(CONFIG.SHEETS.FOTO);
    var expected = CONFIG.HEADERS.FOTO;
    var lastCol = sheet.getLastColumn();
    if (lastCol > 0) {
      for (var h = 0; h < expected.length; h++) {
        sheet
          .getRange(1, h + 1)
          .setValue(expected[h])
          .setBackground('#0B1628')
          .setFontColor('#F59E0B')
          .setFontWeight('bold')
          .setFontSize(10);
      }
    }
    SpreadsheetApp.flush();
    ui.alert('✅ Header diperbaiki');
  } catch (e) {
    ui.alert('Error: ' + e.message);
  }
}
function debugLogin() {
  var sheet = _getSheet(CONFIG.SHEETS.USERS);
  var vals = sheet.getDataRange().getValues();
  SpreadsheetApp.getUi().alert('Total users: ' + (vals.length - 1) + '\nLihat Logs di Apps Script.');
}
function menuInfo() {
  SpreadsheetApp.getUi().alert(
    CONFIG.APP_NAME +
      ' v' +
      CONFIG.VERSION +
      '\n\n' +
      'v5.5 FIXES:\n' +
      ' • _rows(): normalisasi Date object → dd/MM/yyyy\n' +
      ' • getApelPagi/Sore: filter tanggal pakai _normalizeTanggal()\n' +
      ' • _hapusDataTanggal: normalisasi saat hapus\n' +
      ' • _rekap & trigger: normalisasi tanggal konsisten\n' +
      ' • ID Pegawai berurutan ID-Peg.001 diperkuat\n' +
      ' • Semua fix v5.4 dipertahankan\n\n' +
      'Login: gunakan akun yang dibuat lewat setupLogin().',
  );
}
// ══════════════════════════════════════════════════════
// FUNGSI PUBLIK — Untuk Portal Monitoring (Read Only)
// Tidak memerlukan token/login
// ══════════════════════════════════════════════════════
// (doPost baru ada di bagian "GATEWAY API UNTUK GITHUB PAGES" di dekat doGet)
// PERBAIKAN v5.6: tambah dukungan ?mode=json (dipanggil Dashboard BKD via
// UrlFetchApp) dan ?mode=publik (link "Buka halaman ringkasan OPD" dari
// Dashboard BKD). Sebelumnya doGet() hanya mengenali ?page=publik dan ?fn=...,
// sehingga request dari BKD (yang memakai ?mode=json / ?mode=publik) selalu
// jatuh ke halaman login Index — itulah penyebab status "TIDAK TERHUBUNG" dan
// link OPD yang membuka halaman login, bukan halaman Publik.
// Ringkasan JSON khusus untuk Dashboard BKD (dipanggil lewat
// UrlFetchApp.fetchAll dengan URL: <exec>?mode=json&tanggal=dd/MM/yyyy).
// Bentuk respons HARUS cocok dengan yang dibaca _parseRespOPD() di Code.gs BKD:
// { success, totalPegawai, pagi:{hadir,wfh,alpha,persenHadir},
// sore:{...}, sudahInputPagi, sudahInputSore }
// ── Konfigurasi publik ──
// ── Daftar pegawai aktif ──
// ══════════════════════════════════════════════════════
// WRAPPER untuk google.script.run dari Publik.html
// ══════════════════════════════════════════════════════
function pubGetKonfig() {
  try {
    var sheet = _getSheet(CONFIG.SHEETS.CONFIG);
    var vals = sheet.getDataRange().getValues();
    var cfg = {};
    for (var i = 1; i < vals.length; i++) {
      var k = _str(vals[i][0]);
      var v = _str(vals[i][1]);
      if (k) cfg[k] = v;
    }
    return { success: true, data: cfg };
  } catch (e) {
    return _err(e.message);
  }
}
function pubGetApelPagi(params) {
  try {
    params = params || {};
    var tanggal = params.tanggal || _todayStr();
    var data = _rows(CONFIG.SHEETS.APEL_PAGI);
    var tglFilter = _normalizeTanggalSafe(tanggal);
    data = data.filter(function (r) {
      return _normalizeTanggalSafe(r.Tanggal || '') === tglFilter;
    });
    return { success: true, data: data };
  } catch (e) {
    return _err(e.message);
  }
}
function pubGetApelSore(params) {
  try {
    params = params || {};
    var tanggal = params.tanggal || _todayStr();
    var data = _rows(CONFIG.SHEETS.APEL_SORE);
    var tglFilter = _normalizeTanggalSafe(tanggal);
    data = data.filter(function (r) {
      return _normalizeTanggalSafe(r.Tanggal || '') === tglFilter;
    });
    return { success: true, data: data };
  } catch (e) {
    return _err(e.message);
  }
}
function pubGetPegawai(params) {
  try {
    params = params || {};
    var sheet = _getSheet(CONFIG.SHEETS.PEGAWAI);
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) return { success: true, data: [] };
    var vals = sheet.getRange(1, 1, lastRow, sheet.getLastColumn()).getValues();
    var hdrs = vals[0];
    var ci = {};
    hdrs.forEach(function (h, i) {
      ci[String(h).trim()] = i;
    });
    var data = [];
    for (var i = 1; i < vals.length; i++) {
      var nama = _str(vals[i][ci['Nama'] !== undefined ? ci['Nama'] : 2]);
      var nip = _str(vals[i][ci['NIP'] !== undefined ? ci['NIP'] : 1]);
      var sts = _str(vals[i][ci['Status'] !== undefined ? ci['Status'] : 8]);
      if (!nama && !nip) continue;
      if (sts && sts !== 'AKTIF') continue;
      data.push({
        NIP: nip,
        Nama: nama,
        Jabatan: _str(vals[i][ci['Jabatan'] !== undefined ? ci['Jabatan'] : 5]),
        UnitKerja: _str(vals[i][ci['UnitKerja'] !== undefined ? ci['UnitKerja'] : 6]),
        Status: sts || 'AKTIF',
      });
    }
    return { success: true, data: data };
  } catch (e) {
    return _err(e.message);
  }
}
function pubGetLapHarian(params) {
  try {
    params = params || {};
    var tanggal = params.tanggal || _todayStr();
    var tgl = _normalizeTanggal(tanggal);
    var pg = _rows(CONFIG.SHEETS.APEL_PAGI).filter(function (r) {
      return _normalizeTanggal(r.Tanggal || '') === tgl;
    });
    var sr = _rows(CONFIG.SHEETS.APEL_SORE).filter(function (r) {
      return _normalizeTanggal(r.Tanggal || '') === tgl;
    });
    var peg = pubGetPegawai({}).data || [];
    var hadir = pg.filter(function (r) {
      return r.JenisApel === 'HADIR' || r.JenisApel === 'APEL' || r.JenisApel === 'WFH';
    }).length;
    var hadirSr = sr.filter(function (r) {
      return r.JenisApel === 'HADIR' || r.JenisApel === 'APEL' || r.JenisApel === 'WFH';
    }).length;
    var alpha = pg.filter(function (r) {
      return r.JenisApel === 'ALPHA';
    }).length;
    var sakit = pg.filter(function (r) {
      return r.JenisApel === 'SAKIT';
    }).length;
    var izin = pg.filter(function (r) {
      return r.JenisApel === 'IZIN';
    }).length;
    return {
      success: true,
      totalPegawai: peg.length,
      hadir: hadir,
      hadirSore: hadirSr,
      alpha: alpha,
      sakit: sakit,
      izin: izin,
    };
  } catch (e) {
    return _err(e.message);
  }
}
// ══════════════════════════════════════════════════════
// DETAIL PEGAWAI HARIAN — daftar NAMA pegawai yang hadir dan
// yang tidak hadir untuk tanggal + tipe apel tertentu.
// Dipanggil via:
// - google.script.run dari Index OPD (params)
// - ?fn=pubGetDetailPegawaiHarian&tanggal=dd/MM/yyyy&tipe=pagi|sore
// (dipanggil oleh Dashboard BKD lewat getDetailPegawaiOPD)
// Tujuan: supaya pimpinan bisa langsung melihat siapa saja yang
// bersangkutan, bukan cuma rekap angka.
// ══════════════════════════════════════════════════════
function pubGetDetailPegawaiHarian(params) {
  try {
    params = params || {};
    var tanggal = params.tanggal || _todayStr();
    var tipe = params.tipe === 'sore' ? 'sore' : 'pagi';
    var tgl = _normalizeTanggal(tanggal);
    var sheetKey = tipe === 'sore' ? CONFIG.SHEETS.APEL_SORE : CONFIG.SHEETS.APEL_PAGI;
    var rows = _rows(sheetKey).filter(function (r) {
      return _normalizeTanggal(r.Tanggal || '') === tgl;
    });
    // Index data laporan per NIP (ambil entri terakhir jika ada duplikat)
    var byNip = {};
    rows.forEach(function (r) {
      byNip[String(r.NIP || '')] = r;
    });
    var peg = pubGetPegawai({}).data || [];
    var hadirList = [];
    var tidakHadirList = [];
    peg.forEach(function (p) {
      var r = byNip[String(p.NIP || '')];
      var jenis = r ? String(r.JenisApel || '') : '';
      if (jenis === 'HADIR' || jenis === 'APEL' || jenis === 'WFH') {
        hadirList.push({
          NIP: p.NIP,
          Nama: p.Nama,
          Jabatan: p.Jabatan,
          UnitKerja: p.UnitKerja,
          Status: jenis,
          JamApel: r.JamApel || '',
          Keterangan: r.Keterangan || '',
        });
      } else {
        // Belum lapor sama sekali dianggap ALPHA; jika ada catatan
        // SAKIT/IZIN/CUTI/SPT_DL dari KerjaDiluar, pakai status itu.
        var statusTidakHadir = jenis || 'ALPHA';
        tidakHadirList.push({
          NIP: p.NIP,
          Nama: p.Nama,
          Jabatan: p.Jabatan,
          UnitKerja: p.UnitKerja,
          Status: statusTidakHadir,
          Keterangan: r ? r.Keterangan || '' : '',
        });
      }
    });
    return {
      success: true,
      tanggal: tgl,
      tipeApel: tipe,
      totalPegawai: peg.length,
      totalHadir: hadirList.length,
      totalTidakHadir: tidakHadirList.length,
      hadir: hadirList,
      tidakHadir: tidakHadirList,
    };
  } catch (e) {
    return _err(e.message);
  }
}
function pubGetRekap(params) {
  try {
    params = params || {};
    var bulan = params.bulan;
    var tahun = params.tahun;
    var data = _rows(CONFIG.SHEETS.REKAPITULASI);
    if (bulan)
      data = data.filter(function (r) {
        return String(r.Bulan) === String(bulan);
      });
    if (tahun)
      data = data.filter(function (r) {
        return String(r.Tahun) === String(tahun);
      });
    return { success: true, data: data };
  } catch (e) {
    return _err(e.message);
  }
}
function pubGetFoto(params) {
  try {
    params = params || {};
    var bulan = params.bulan;
    var tahun = params.tahun;
    var tanggal = params.tanggal;
    var data = _rows(CONFIG.SHEETS.FOTO);
    if (tanggal) {
      // FIX: dukung filter per tanggal (dipakai cetakLaporan di Publik.html)
      var tglFilter = _normalizeTanggal(tanggal);
      data = data.filter(function (r) {
        return _normalizeTanggal(r.Tanggal || '') === tglFilter;
      });
    } else if (bulan && tahun) {
      var bStr = String(bulan).length === 1 ? '0' + bulan : String(bulan);
      data = data.filter(function (r) {
        var parts = String(r.Tanggal || '').split('/');
        if (parts.length < 3) return false;
        var rBln = parts[1].length === 1 ? '0' + parts[1] : parts[1];
        return rBln === bStr && parts[2] === String(tahun);
      });
    }
    data = data.map(function (r) {
      if (!r.FotoURL && r.DriveFileID) {
        r.FotoURL = 'https://drive.google.com/thumbnail?id=' + r.DriveFileID + '&sz=w600';
      }
      return r;
    });
    data.sort(function (a, b) {
      return String(b.Tanggal || '').localeCompare(String(a.Tanggal || ''));
    });
    return { success: true, data: data };
  } catch (e) {
    return _err(e.message);
  }
}
function testPubApel() {
  var today = _todayStr();
  Logger.log('Today: ' + today);
  var result = pubGetApelPagi({ tanggal: today });
  Logger.log('Result: ' + JSON.stringify(result));
  var result2 = pubGetLapHarian({ tanggal: today });
  Logger.log('Laporan: ' + JSON.stringify(result2));
}
// ══════════════════════════════════════════════════════
// FIX: deleteApelByTanggalNIP
// ══════════════════════════════════════════════════════
function deleteApelByTanggalNIP(token, tipe, tanggal, nip) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') return _err('Akses ditolak');
    var _blkD = typeof _mutCekUbahAbsen === 'function' ? _mutCekUbahAbsen(nip, tanggal) : '';
    if (_blkD) return _err(_blkD);
    var sheetName = tipe === 'pagi' ? CONFIG.SHEETS.APEL_PAGI : CONFIG.SHEETS.APEL_SORE;
    var sheet = _getSheet(sheetName);
    var vals = sheet.getDataRange().getValues();
    var hdrs = vals[0];
    var tglCol = -1,
      nipCol = -1;
    for (var h = 0; h < hdrs.length; h++) {
      if (String(hdrs[h]).trim() === 'Tanggal') tglCol = h;
      if (String(hdrs[h]).trim() === 'NIP') nipCol = h;
    }
    if (tglCol < 0 || nipCol < 0) return _err('Kolom tidak ditemukan');
    var targetTgl = _normalizeTanggalSafe(tanggal);
    Logger.log('[deleteApelByTanggalNIP] targetTgl="' + targetTgl + '" NIP=' + nip);
    var deleted = 0;
    var _entHapus = [];
    var _iJ = hdrs.map(function (x) { return String(x).trim(); }).indexOf('JenisApel');
    var _iB = hdrs.map(function (x) { return String(x).trim(); }).indexOf('InputBy');
    var _petaJ = { HADIR: 'HADIR', APEL: 'HADIR', WFH: 'WFH', SAKIT: 'SAKIT', IZIN: 'IZIN', CUTI: 'CUTI', SPT_DL: 'DL', ALPHA: 'ALPHA' };
    for (var i = vals.length - 1; i >= 1; i--) {
      var cellTgl = _normalizeTanggalSafe(vals[i][tglCol]);
      var cellNip = String(vals[i][nipCol] || '').trim();
      if (cellTgl === targetTgl && cellNip === String(nip).trim()) {
        if (_iJ >= 0 && _petaJ[String(vals[i][_iJ])] && !(_iB >= 0 && String(vals[i][_iB]) === LABEL_INPUT_OTOMATIS)) _entHapus.push({ nip: cellNip, tanggal: targetTgl, jenis: _petaJ[String(vals[i][_iJ])], delta: -1 });
        sheet.deleteRow(i + 1);
        deleted++;
      }
    }
    SpreadsheetApp.flush();
    try {
      _rekapUbah(_entHapus); // rekap ikut dikoreksi (dulu tidak)
    } catch (eRk) {
      Logger.log('rekap setelah hapus: ' + eRk.message);
    }
    try {
      CacheService.getScriptCache().remove('ABS_' + _ss().getId() + '_' + String(tipe).toUpperCase() + '_' + targetTgl + '_' + String(nip).trim());
    } catch (eM) {}
    _log(sess.username, 'HAPUS_APEL_ENTRY', tipe + ' ' + targetTgl + ' NIP:' + nip);
    return { success: true, message: deleted + ' baris dihapus' };
  } catch (e) {
    return _err('Gagal hapus: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════
// FUNGSI DEBUG — jalankan dari Apps Script Editor untuk
// cek format tanggal yang sebenarnya tersimpan di sheet
// ══════════════════════════════════════════════════════
function debugFormatTanggalSheet() {
  var ui = SpreadsheetApp.getUi();
  try {
    var sheet = _getSheet(CONFIG.SHEETS.APEL_PAGI);
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) {
      ui.alert('Sheet kosong');
      return;
    }
    // Ambil 5 baris pertama kolom Tanggal (kolom B = index 2)
    var sample = sheet.getRange(2, 2, Math.min(5, lastRow - 1), 1).getValues();
    var info = '=== FORMAT TANGGAL DI SHEET ===\n\n';
    sample.forEach(function (row, i) {
      var raw = row[0];
      var norm = _normalizeTanggalSafe(raw);
      var type = Object.prototype.toString.call(raw);
      info += 'Row ' + (i + 2) + ':\n';
      info += ' raw = "' + raw + '"\n';
      info += ' type = ' + type + '\n';
      info += ' isDate = ' + (raw instanceof Date) + '\n';
      info += ' norm = "' + norm + '"\n\n';
    });
    // Cek filter dengan tanggal hari ini
    var today = _todayStr();
    var todayISO = today.split('/').reverse().join('-'); // dd/MM/yyyy → yyyy-MM-dd
    info += '=== TEST FILTER ===\n';
    info += 'today (GAS) = "' + today + '"\n';
    info += 'today (ISO) = "' + todayISO + '"\n';
    info += '_normalizeTanggalSafe("' + todayISO + '") = "' + _normalizeTanggalSafe(todayISO) + '"\n\n';
    // Hitung berapa baris yang cocok dengan today
    var allTgl = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
    var cnt = 0;
    allTgl.forEach(function (r) {
      if (_normalizeTanggalSafe(r[0]) === today) cnt++;
    });
    info += 'Baris dengan tanggal hari ini (' + today + '): ' + cnt + '\n';
    ui.alert(info);
    Logger.log(info);
  } catch (e) {
    ui.alert('ERROR: ' + e.message);
    Logger.log('debugFormatTanggalSheet ERROR: ' + e.message);
  }
}
function deleteApelBatch(token, tipe, tanggal) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') return _err('Akses ditolak');
    var sheetName = tipe === 'pagi' ? CONFIG.SHEETS.APEL_PAGI : CONFIG.SHEETS.APEL_SORE;
    _hapusDataTanggal(sheetName, tanggal);
    SpreadsheetApp.flush();
    _log(sess.username, 'HAPUS_APEL_BATCH', tipe + ' ' + tanggal);
    return { success: true, message: 'Semua data apel ' + tipe + ' ' + tanggal + ' dihapus' };
  } catch (e) {
    return _err('Gagal hapus batch: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════
// KEAMANAN TAMBAHAN v5.6
// ══════════════════════════════════════════════════════
// Rate limiting login — cegah brute force
var MAX_FAILED_ATTEMPTS = 5;
var LOCKOUT_DURATION = 900; // 15 menit
function _checkLoginRateLimit(username) {
  var cache = CacheService.getScriptCache();
  var key = _loginLockKey(username);
  var raw = cache.get(key);
  var data = raw ? JSON.parse(raw) : { count: 0, lockedAt: 0 };
  // Cek apakah sedang terkunci
  var now = Math.floor(new Date().getTime() / 1000);
  if (data.lockedAt > 0 && now - data.lockedAt < LOCKOUT_DURATION) {
    var sisaDetik = LOCKOUT_DURATION - (now - data.lockedAt);
    var sisaMenit = Math.ceil(sisaDetik / 60);
    throw new Error('Akun dikunci ' + sisaMenit + ' menit lagi karena terlalu banyak percobaan gagal');
  }
  return { key: key, data: data, cache: cache };
}
function _recordFailedLogin(rateLimitObj, username) {
  var obj = rateLimitObj;
  obj.data.count++;
  if (obj.data.count >= MAX_FAILED_ATTEMPTS) {
    obj.data.lockedAt = Math.floor(new Date().getTime() / 1000);
    obj.cache.put(obj.key, JSON.stringify(obj.data), LOCKOUT_DURATION);
    _log('SYSTEM', 'ACCOUNT_LOCKED', 'Username: ' + username + ' — ' + obj.data.count + ' kali gagal');
    throw new Error('Akun dikunci 15 menit karena ' + MAX_FAILED_ATTEMPTS + ' kali percobaan gagal');
  }
  obj.cache.put(obj.key, JSON.stringify(obj.data), LOCKOUT_DURATION);
}
function _clearFailedLogin(rateLimitObj) {
  rateLimitObj.cache.remove(rateLimitObj.key);
}
// ══════════════════════════════════════════════════════
// LOGIN — VERSI DIPERBAIKI (v7.3)
// Perbaikan dibanding versi sebelumnya:
// 1) Semua error server dulu disamarkan jadi "Login gagal. Coba beberapa saat lagi."
// sehingga penyebab asli (SALT/SPREADSHEET_ID belum diisi, kolom sheet hilang, dll)
// tidak pernah kelihatan. Sekarang konfigurasi yang kurang dikatakan dengan jelas.
// 2) Login tidak lagi gagal hanya karena kolom LastLogin tidak ada / gagal ditulis.
// 3) Header sheet Users dicek; kalau ada kolom wajib yang hilang, pesannya jelas.
// 4) Status dan hash dibandingkan tanpa peduli spasi / huruf besar-kecil.
// 5) Kalau sheet Users masih kosong, akun awal (admin/admin123) dibuat otomatis.
// ══════════════════════════════════════════════════════
function _cekKonfigurasiLogin() {
  var kurang = [];
  if (!_prop('SPREADSHEET_ID')) kurang.push('SPREADSHEET_ID');
  if (!_prop('SALT')) kurang.push('SALT');
  if (kurang.length) {
    return 'Konfigurasi server belum lengkap: Script Property ' + kurang.join(' dan ') + ' belum diisi. Hubungi administrator (jalankan setupLogin() di editor Apps Script).';
  }
  return '';
}
function login(username, password, kodeOPD, jenis) {
  try {
    username = String(username === undefined || username === null ? '' : username)
      .trim()
      .toLowerCase();
    password = String(password === undefined || password === null ? '' : password);
    if (!username || !password) {
      return _err('Username dan password wajib diisi');
    }
    // Validasi panjang input — cegah injeksi
    if (username.length > 50 || password.length > 100) {
      return _err('Input tidak valid');
    }
    // Konfigurasi wajib (Script Properties) — beri pesan yang jelas, bukan "login gagal" samar
    var cfgErr = _cekKonfigurasiLogin();
    if (cfgErr) {
      return _err(cfgErr);
    }
    // v9.0 MULTI-OPD: tentukan instansi dulu. Kode PEMDA = akun Admin Pemda (spreadsheet induk).
    if (
      String(kodeOPD === undefined || kodeOPD === null ? '' : kodeOPD)
        .trim()
        .toUpperCase() === PEMDA.KODE_LOGIN &&
      !_isMulti()
    ) {
      return _err('Modul Pemda belum dipasang. Jalankan setupPemda() sekali dari editor Apps Script.');
    }
    var kodeOpd = '';
    if (_isMulti()) {
      kodeOpd = String(kodeOPD === undefined || kodeOPD === null ? '' : kodeOPD)
        .trim()
        .toUpperCase();
      if (!kodeOpd) {
        return _err('Pilih instansi / OPD terlebih dahulu');
      }
      if (kodeOpd === PEMDA.KODE_LOGIN) {
        return _loginPemda(username, password);
      }
      try {
        _setTenant(kodeOpd, 'MENUNGGU');
      } catch (eT) {
        return _err(eT.message);
      }
      _siapkanTenant();
    }
    // Cek rate limiting (bisa melempar pesan "Akun dikunci ...")
    var rl;
    try {
      rl = _checkLoginRateLimit(kodeOpd ? kodeOpd + ':' + username : username);
    } catch (le) {
      return _err(le.message);
    }
    var sheet = _getSheet(CONFIG.SHEETS.USERS);
    // Sheet Users kosong (hanya header / baru dibuat) -> isi akun awal
    if (sheet.getLastRow() <= 1) {
      return _err('Belum ada akun. Administrator: jalankan setupLogin() dari editor Apps Script.');
    }
    var vals = sheet.getDataRange().getValues();
    var headers = vals[0];
    var ci = {};
    for (var h = 0; h < headers.length; h++) {
      ci[String(headers[h]).trim()] = h;
    }
    var wajib = ['Username', 'PasswordHash', 'Status', 'Nama', 'Role'];
    var hilang = wajib.filter(function (k) {
      return ci[k] === undefined;
    });
    if (hilang.length) {
      return _err('Struktur sheet "' + CONFIG.SHEETS.USERS + '" tidak lengkap, kolom tidak ditemukan: ' + hilang.join(', ') + '. Baris pertama harus: ' + CONFIG.HEADERS.USERS.join(' | '));
    }
    var val = function (row, nama) {
      return ci[nama] === undefined ? '' : String(row[ci[nama]] === undefined || row[ci[nama]] === null ? '' : row[ci[nama]]);
    };
    var found = null,
      foundRow = -1;
    for (var i = 1; i < vals.length; i++) {
      var rowUser = val(vals[i], 'Username').trim().toLowerCase();
      if (rowUser && rowUser === username) {
        var rowStatus = val(vals[i], 'Status').trim().toUpperCase();
        if (rowStatus !== 'AKTIF') {
          return _err('Akun tidak aktif. Hubungi administrator.');
        }
        if (String(val(vals[i], 'Role')).trim().toUpperCase() === 'ADMIN_PEMDA') {
          return _err('Username atau password salah');
        }
        found = vals[i];
        foundRow = i + 1;
        break;
      }
    }
    if (!found) {
      // Tetap catat percobaan gagal meski username tidak ada (pesan sama -> cegah enumerasi username)
      try {
        _recordFailedLogin(rl, username);
      } catch (le2) {
        return _err(le2.message);
      }
      return _err('Username atau password salah');
    }
    var storedHash = val(found, 'PasswordHash').trim().toLowerCase();
    if (!_pwCocok(password, storedHash)) {
      try {
        _recordFailedLogin(rl, username);
      } catch (le3) {
        return _err(le3.message);
      }
      return _err('Username atau password salah');
    }
    // v9.2: OPD yang belum diaktifkan hanya boleh dimasuki Admin OPD (untuk mengaktifkannya)
    if (_isMulti() && _TENANT && _TENANT.status === 'MENUNGGU' && val(found, 'Role').trim().toUpperCase() !== 'ADMIN') {
      return _err('OPD ini belum diaktifkan oleh Admin OPD-nya. Hubungi Admin OPD instansi Anda.');
    }
    // v9.5: tombol login terpisah -- 'ASN' hanya untuk akun ASN, 'ADMIN' untuk akun non-ASN (Admin OPD dsb.)
    var _jenisLogin = String(jenis === undefined || jenis === null ? '' : jenis)
      .trim()
      .toUpperCase();
    var _roleAkun = val(found, 'Role').trim().toUpperCase();
    if (_jenisLogin === 'ASN' && _roleAkun !== 'ASN') {
      return _err('Akun ini bukan akun ASN. Gunakan tombol "Login Admin OPD".');
    }
    if (_jenisLogin === 'ADMIN' && _roleAkun === 'ASN') {
      return _err('Akun ini adalah akun ASN. Gunakan tombol "Login ASN".');
    }
    // Login berhasil — reset counter gagal
    try {
      _clearFailedLogin(rl);
    } catch (ce) {}
    // v9.16: tingkatkan hash lama ke v2 secara otomatis (tanpa reset massal)
    if (ci['PasswordHash'] !== undefined) _pwUpgradeAman(sheet, foundRow, ci['PasswordHash'] + 1, password, val(found, 'PasswordHash'));
    // v9.13: password Admin OPD yang valid dicatat (terenkripsi) agar tampil di "Daftar Akun & Password" Admin Pemda
    try {
      if (_isMulti() && kodeOpd && _roleAkun === 'ADMIN') _krSinkron(kodeOpd, val(found, 'Username'), password, 'LOGIN');
    } catch (eKr) {}
    var token = _genSecureToken();
    var sessionObj = {
      token: token,
      username: val(found, 'Username'),
      nama: val(found, 'Nama'),
      role: val(found, 'Role').trim().toUpperCase(),
      nip: val(found, 'NIP'),
      unitKerja: val(found, 'UnitKerja'),
      opd: kodeOpd,
      opdNama: _tenantNama(),
      loginAt: new Date().getTime(),
      userHash: _hashPw(username + CONFIG.SALT),
    };
    _sessionCache().put('SESS_' + token, JSON.stringify(sessionObj), CONFIG.SESSION_EXPIRY);
    // Mencatat LastLogin tidak boleh menggagalkan login
    try {
      if (ci['LastLogin'] !== undefined) {
        sheet.getRange(foundRow, ci['LastLogin'] + 1).setValue(_nowStr());
      }
    } catch (we) {
      Logger.log('LastLogin tidak tercatat: ' + we.message);
    }
    _log(sessionObj.username, 'LOGIN', 'Login berhasil dari ' + username);
    return {
      success: true,
      token: token,
      user: {
        username: sessionObj.username,
        nama: sessionObj.nama,
        role: sessionObj.role,
        nip: sessionObj.nip,
        unitKerja: sessionObj.unitKerja,
        opd: sessionObj.opd,
        opdNama: sessionObj.opdNama,
        opdStatus: (_TENANT && _TENANT.status) || '',
      },
    };
  } catch (e) {
    Logger.log('LOGIN ERROR: ' + e.message + '\n' + (e.stack || ''));
    try {
      _log('SYSTEM', 'LOGIN_ERROR', e.message);
    } catch (le4) {}
    if (String(e.message).indexOf('dikunci') >= 0) return _err(e.message);
    if (String(e.message).indexOf('Script Property') >= 0) return _err(e.message);
    // Jangan bocorkan detail teknis ke pengguna, tapi arahkan admin ke alat diagnosa
    return _err('Login gagal karena kesalahan server. Administrator: jalankan diagnosaLogin() di editor Apps Script untuk melihat penyebabnya.');
  }
}
// ══════════════════════════════════════════════════════
// ALAT BANTU ADMIN — jalankan MANUAL dari editor Apps Script
// (pilih nama fungsi di dropdown atas editor -> tombol "Jalankan" -> lihat "Execution log")
// ══════════════════════════════════════════════════════
// 1) DIAGNOSA: tampilkan penyebab login gagal. Aman dijalankan kapan saja (tidak mengubah data).
function diagnosaLogin() {
  var L = [];
  var ok = true;
  function say(s) {
    L.push(s);
  }
  say('===== DIAGNOSA LOGIN APEL ASN =====');
  var props = ['SPREADSHEET_ID', 'FOLDER_ID', 'SALT', 'DEFAULT_PASSWORD'];
  props.forEach(function (k) {
    var v = _prop(k);
    var wajib = k === 'SPREADSHEET_ID' || k === 'SALT';
    if (v) say('[OK] Script Property ' + k + ' terisi (' + v.length + ' karakter)');
    else {
      say((wajib ? '[GAGAL]' : '[PERIKSA]') + ' Script Property ' + k + ' KOSONG');
      if (wajib) ok = false;
    }
  });
  var sheet = null;
  if (_prop('SPREADSHEET_ID')) {
    try {
      var ss = SpreadsheetApp.openById(_prop('SPREADSHEET_ID'));
      say('[OK] Spreadsheet terbuka: "' + ss.getName() + '"');
      sheet = ss.getSheetByName(CONFIG.SHEETS.USERS);
      if (!sheet) {
        say('[GAGAL] Sheet "' + CONFIG.SHEETS.USERS + '" tidak ada. Jalankan setupLogin().');
        ok = false;
      }
    } catch (e) {
      say('[GAGAL] Spreadsheet tidak bisa dibuka (ID salah / tidak punya akses): ' + e.message);
      ok = false;
    }
  }
  if (sheet) {
    var vals = sheet.getDataRange().getValues();
    var headers = (vals[0] || []).map(function (x) {
      return String(x).trim();
    });
    say('Header sheet Users : ' + headers.join(' | '));
    ['Username', 'PasswordHash', 'Status', 'Nama', 'Role'].forEach(function (k) {
      if (headers.indexOf(k) < 0) {
        say('[GAGAL] Kolom wajib "' + k + '" tidak ditemukan');
        ok = false;
      }
    });
    if (headers.indexOf('LastLogin') < 0) say('[INFO] Kolom LastLogin tidak ada (tidak fatal)');
    say('Jumlah akun : ' + Math.max(vals.length - 1, 0));
    var iU = headers.indexOf('Username'),
      iS = headers.indexOf('Status'),
      iH = headers.indexOf('PasswordHash');
    if (_prop('SALT') && iU >= 0 && iH >= 0) {
      var cocokDefault = 0,
        aktif = 0;
      for (var r = 1; r < vals.length; r++) {
        var un = String(vals[r][iU] || '')
          .trim()
          .toLowerCase();
        var st =
          iS >= 0
            ? String(vals[r][iS] || '')
                .trim()
                .toUpperCase()
            : '';
        var hs = String(vals[r][iH] || '')
          .trim()
          .toLowerCase();
        if (!un) continue;
        if (st === 'AKTIF') aktif++;
        var tes = '';
        if (tes) {
          var cocok = hs === _hashPw(tes).toLowerCase();
          say(
            'Akun "' +
              un +
              '" (status ' +
              (st || 'KOSONG') +
              ') ' +
              (cocok ? 'COCOK dengan password bawaan "' + tes + '"' : 'TIDAK cocok dengan password bawaan "' + tes + '" (password sudah diganti, atau SALT berbeda dari saat akun dibuat)'),
          );
        }
        if (_defaultPw() && hs === _hashPw(_defaultPw()).toLowerCase()) cocokDefault++;
      }
      say('Akun berstatus AKTIF : ' + aktif);
      say('Akun yang memakai DEFAULT_PASSWORD saat ini : ' + cocokDefault);
      if (vals.length > 1 && !cocokDefault && !L.join('\n').match(/COCOK dengan password bawaan/)) {
        say('[CURIGA] Tidak ada satu pun akun yang cocok dengan password bawaan/default. Hampir pasti SALT sekarang BERBEDA dari SALT lama,');
        say(' atau password sudah diubah semua. Solusi: isi SALT lama yang benar, ATAU jalankan setupLogin() lalu resetPasswordSemuaASN().');
      }
    }
  }
  try {
    var cache = CacheService.getScriptCache();
    var kunci = cache.get(_loginLockKey('admin'));
    if (kunci) say('[INFO] Ada catatan percobaan gagal untuk "admin" di cache: ' + kunci + ' (jalankan resetKunciLogin() kalau terkunci)');
  } catch (e2) {}
  say(ok ? '===== HASIL: konfigurasi dasar OK =====' : '===== HASIL: ADA MASALAH, perbaiki baris [GAGAL] di atas =====');
  var out = L.join('\n');
  Logger.log(out);
  return out;
}
// 2) SETUP: lengkapi konfigurasi login & buat/reset akun admin. Aman dijalankan berulang.
// EDIT dua nilai di bawah SEBELUM menjalankan.
function setupLogin() {
  var SETUP_ADMIN_PASSWORD = _passwordAcak(14); // password ACAK akun "admin" setelah setup (tampil sekali di log)
  var SETUP_DEFAULT_PASSWORD = _passwordAcak(10); // password default akun ASN baru (acak; hanya dipakai jika DEFAULT_PASSWORD kosong)
  var props = _tprops();
  var L = [];
  // SPREADSHEET_ID: kalau kosong, coba ambil dari spreadsheet tempat script ini menempel
  if (!_prop('SPREADSHEET_ID')) {
    var aktif = null;
    try {
      aktif = SpreadsheetApp.getActiveSpreadsheet();
    } catch (e) {}
    if (aktif) {
      props.setProperty('SPREADSHEET_ID', aktif.getId());
      L.push('SPREADSHEET_ID diisi otomatis: ' + aktif.getId());
    } else {
      throw new Error('SPREADSHEET_ID kosong dan script ini tidak menempel di spreadsheet. Isi manual di Project Settings > Script Properties.');
    }
  }
  // SALT: kalau kosong, buat baru (password lama TIDAK akan cocok -> admin direset di bawah)
  var saltBaru = false;
  if (!String(props.getProperty('SALT') || '').trim()) {
    // v9.16: jangan buat SALT baru bila sudah ada akun -- semua password lama akan rusak diam-diam.
    var _shU = _getSheet(CONFIG.SHEETS.USERS);
    if (_shU.getLastRow() > 1) {
      throw new Error('SALT kosong tetapi sheet Users sudah berisi akun. Pulihkan SALT LAMA dari salinan Anda ke Script Properties. Membuat SALT baru akan membuat SEMUA password lama tidak berlaku.');
    }
    props.setProperty('SALT', Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''));
    saltBaru = true;
    L.push('SALT kosong dan belum ada akun -> dibuat SALT baru. SIMPAN SALT di luar Google: jalankan tampilkanSaltUntukSalinan().');
  }
  if (!String(props.getProperty('DEFAULT_PASSWORD') || '').trim()) {
    props.setProperty('DEFAULT_PASSWORD', SETUP_DEFAULT_PASSWORD);
    L.push('DEFAULT_PASSWORD kosong -> diisi: ' + SETUP_DEFAULT_PASSWORD);
  }
  // CONFIG.SALT dibaca saat script dimuat, jadi perbarui nilainya di eksekusi ini juga
  CONFIG.SALT = _prop('SALT');
  CONFIG.DEFAULT_PASSWORD = _prop('DEFAULT_PASSWORD');
  _ssCache = null;
  // Pastikan semua sheet ada
  _ensureSheets();
  props.setProperty('SHEETS_READY', 'true');
  // Pastikan akun admin ada, AKTIF, dan passwordnya sesuai
  var sheet = _getSheet(CONFIG.SHEETS.USERS);
  if (sheet.getLastRow() <= 1) {
    _seedUsers(sheet);
    L.push('Sheet Users kosong -> akun awal "admin" dibuat.');
  }
  var vals = sheet.getDataRange().getValues();
  var h = vals[0].map(function (x) {
    return String(x).trim();
  });
  var iU = h.indexOf('Username'),
    iH = h.indexOf('PasswordHash'),
    iS = h.indexOf('Status');
  var adaAdmin = false;
  for (var i = 1; i < vals.length; i++) {
    if (
      String(vals[i][iU] || '')
        .trim()
        .toLowerCase() === 'admin'
    ) {
      sheet.getRange(i + 1, iH + 1).setValue(_pwHashBaru(SETUP_ADMIN_PASSWORD));
      sheet.getRange(i + 1, iS + 1).setValue('AKTIF');
      adaAdmin = true;
      L.push('Akun "admin" direset: password = ' + SETUP_ADMIN_PASSWORD + ', status AKTIF.');
      break;
    }
  }
  if (!adaAdmin) {
    sheet.appendRow([_genID(), 'admin', _pwHashBaru(SETUP_ADMIN_PASSWORD), 'Administrator', 'ADMIN', 'ADM001', 'Semua Unit', 'AKTIF', _nowStr(), '']);
    L.push('Akun "admin" dibuat: password = ' + SETUP_ADMIN_PASSWORD);
  }
  SpreadsheetApp.flush();
  resetKunciLogin('admin');
  L.push('SELESAI. Sekarang coba login dengan: admin / ' + SETUP_ADMIN_PASSWORD + ' lalu GANTI passwordnya.');
  if (saltBaru) L.push('PENTING: SALT berubah -> jalankan resetPasswordSemuaASN() agar semua akun ASN bisa login dengan DEFAULT_PASSWORD.');
  var out = L.join('\n');
  Logger.log(out);
  return out;
}
// 3) Reset password satu akun. Contoh: ubah argumen lalu jalankan lewat fungsi pembungkus di bawah,
// atau panggil dari editor: resetPasswordUser('admin', 'PasswordBaru123')
function resetPasswordUser(username, passwordBaru) {
  username = String(username || '')
    .trim()
    .toLowerCase();
  passwordBaru = String(passwordBaru || '');
  if (!username || passwordBaru.length < 6) throw new Error('Isi username dan password baru (min 6 karakter).');
  var sheet = _getSheet(CONFIG.SHEETS.USERS);
  var vals = sheet.getDataRange().getValues();
  var h = vals[0].map(function (x) {
    return String(x).trim();
  });
  var iU = h.indexOf('Username'),
    iH = h.indexOf('PasswordHash'),
    iS = h.indexOf('Status');
  for (var i = 1; i < vals.length; i++) {
    if (
      String(vals[i][iU] || '')
        .trim()
        .toLowerCase() === username
    ) {
      sheet.getRange(i + 1, iH + 1).setValue(_pwHashSimpan(passwordBaru));
      if (iS >= 0) sheet.getRange(i + 1, iS + 1).setValue('AKTIF');
      SpreadsheetApp.flush();
      resetKunciLogin(username);
      Logger.log('Password "' + username + '" berhasil direset.');
      return { success: true, message: 'Password ' + username + ' direset' };
    }
  }
  throw new Error('Username "' + username + '" tidak ditemukan di sheet Users.');
}
// 4) Reset password SEMUA akun ber-role ASN ke DEFAULT_PASSWORD (berguna setelah SALT berubah)
function resetPasswordSemuaASN() {
  var pw = _defaultPwWajib();
  var sheet = _getSheet(CONFIG.SHEETS.USERS);
  var vals = sheet.getDataRange().getValues();
  var h = vals[0].map(function (x) {
    return String(x).trim();
  });
  var iH = h.indexOf('PasswordHash'),
    iR = h.indexOf('Role');
  var hash = _hashPw(pw),
    n = 0;
  for (var i = 1; i < vals.length; i++) {
    if (
      String(vals[i][iR] || '')
        .trim()
        .toUpperCase() === 'ASN'
    ) {
      sheet.getRange(i + 1, iH + 1).setValue(hash);
      n++;
    }
  }
  SpreadsheetApp.flush();
  Logger.log(n + ' akun ASN direset ke DEFAULT_PASSWORD.');
  return n + ' akun ASN direset ke DEFAULT_PASSWORD';
}
// 5) Buka kunci login (kena "Akun dikunci 15 menit"). Tanpa argumen = buka kunci akun admin.
function resetKunciLogin(username) {
  try {
    CacheService.getScriptCache().remove(_loginLockKey(String(username || 'admin')));
    if (_tenantKode()) {
      CacheService.getScriptCache().remove(_loginLockKey(_tenantKode() + ':' + String(username || 'admin').toLowerCase()));
    }
    Logger.log('Kunci login "' + (username || 'admin') + '" dibuka.');
    return { success: true };
  } catch (e) {
    return { success: false, message: e.message };
  }
}
function _loginLockKey(username) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(username).trim().toLowerCase(), Utilities.Charset.UTF_8);
  var hex = '';
  for (var i = 0; i < bytes.length; i++) {
    var b = ((bytes[i] + 256) & 0xff).toString(16);
    hex += (b.length < 2 ? '0' : '') + b;
  }
  return 'FAIL_' + hex;
}
// Token lebih kuat — 64 karakter hex
function _genSecureToken() {
  var t1 = Utilities.getUuid().replace(/-/g, '');
  var t2 = Utilities.getUuid().replace(/-/g, '');
  var ts = new Date().getTime().toString(16);
  return t1 + t2 + ts;
}
// ── validateToken diperkuat ──
function validateToken(token) {
  if (!token || typeof token !== 'string') {
    return { success: false, message: 'Token tidak valid' };
  }
  // Tolak token demo/debug
  if (token.indexOf('demo_') === 0 || token.indexOf('DEBUG_') === 0) {
    return { success: false, message: 'Token tidak valid' };
  }
  try {
    var raw = _sessionCache().get('SESS_' + token);
    if (!raw) {
      return { success: false, message: 'Sesi berakhir, silakan login kembali' };
    }
    var s = JSON.parse(raw);
    // Perpanjang sesi hanya jika masih dalam batas waktu
    var age = (new Date().getTime() - (s.loginAt || 0)) / 1000;
    if (age > SESSION_ABSOLUT_DETIK) {
      _sessionCache().remove('SESS_' + token);
      return { success: false, message: 'Sesi berakhir, silakan login kembali' };
    }
    _sessionCache().put('SESS_' + token, raw, CONFIG.SESSION_EXPIRY);
    return {
      success: true,
      user: {
        username: s.username,
        nama: s.nama,
        role: s.role,
        nip: s.nip,
        unitKerja: s.unitKerja,
        opd: s.opd || '',
        opdNama: s.opdNama || '',
        opdStatus: _isMulti() && s.opd ? String((_opdInfo(s.opd) || {}).status || '') : '',
        viaPemda: !!s.viaPemda,
        dev: !!s.dev,
      },
    };
  } catch (e) {
    return { success: false, message: 'Token tidak valid' };
  }
}
// Fungsi logout yang benar-benar menghapus sesi
function logout(token) {
  if (token && typeof token === 'string') {
    try {
      var raw = _sessionCache().get('SESS_' + token);
      if (raw) {
        var s = JSON.parse(raw);
        _log(s.username || 'unknown', 'LOGOUT', 'Sesi diakhiri');
      }
      _sessionCache().remove('SESS_' + token);
    } catch (e) {}
  }
  return { success: true };
}
// ══════════════════════════════════════════════════════
// FIX: updateApelEntry — normalisasi tanggal konsisten
// ══════════════════════════════════════════════════════
function updateApelEntry(token, tipe, tanggal, nip, jenisApel, ket, jamApel) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') return _err('Akses ditolak. Hanya Admin.');
    var _blkE = typeof _mutCekUbahAbsen === 'function' ? _mutCekUbahAbsen(nip, tanggal) : '';
    if (_blkE) return _err(_blkE);
    tipe = String(tipe || '')
      .trim()
      .toLowerCase();
    var sheetName = tipe === 'pagi' ? CONFIG.SHEETS.APEL_PAGI : CONFIG.SHEETS.APEL_SORE;
    var sheet = _getSheet(sheetName);
    var vals = sheet.getDataRange().getValues();
    var hdrs = vals[0];
    var tglCol = -1,
      nipCol = -1,
      jenisCol = -1,
      ketCol = -1,
      jamCol = -1;
    for (var h = 0; h < hdrs.length; h++) {
      var hk = String(hdrs[h]).trim();
      if (hk === 'Tanggal') tglCol = h;
      if (hk === 'NIP') nipCol = h;
      if (hk === 'JenisApel') jenisCol = h;
      if (hk === 'Keterangan') ketCol = h;
      if (hk === 'JamApel') jamCol = h;
    }
    if (tglCol < 0 || nipCol < 0) return _err('Kolom tidak ditemukan');
    // Validasi jam absen (opsional). Kosong = jangan diubah.
    var jamBaru = null;
    if (jamApel !== undefined && jamApel !== null && String(jamApel).trim() !== '') {
      var mJam = String(jamApel)
        .trim()
        .match(/^(\d{1,2}):(\d{2})$/);
      if (!mJam) return _err('Format jam tidak valid. Gunakan HH:mm, contoh 07:30');
      var jH = parseInt(mJam[1], 10),
        jM = parseInt(mJam[2], 10);
      if (jH > 23 || jM > 59) return _err('Jam tidak valid: ' + jamApel);
      jamBaru = _pad2(jH) + ':' + _pad2(jM);
      if (jamCol < 0) return _err('Kolom JamApel tidak ada pada sheet ' + sheetName);
    }
    // FIX KRITIS: normalisasi tanggal dari semua format
    var targetTgl = _normalizeTanggalSafe(tanggal);
    Logger.log('[updateApelEntry] tanggal input="' + tanggal + '" → targetTgl="' + targetTgl + '" NIP=' + nip + ' JenisApel=' + jenisApel + ' JamApel=' + (jamBaru || '(tidak diubah)'));
    var updated = 0;
    var jamLama = '';
    for (var i = 1; i < vals.length; i++) {
      var cellTgl = _normalizeTanggalSafe(vals[i][tglCol]);
      var cellNip = String(vals[i][nipCol] || '').trim();
      if (cellTgl === targetTgl && cellNip === String(nip).trim()) {
        if (jenisCol >= 0) sheet.getRange(i + 1, jenisCol + 1).setValue(jenisApel);
        // Jam absen: ditulis sebagai TEKS agar tidak diubah Sheets menjadi
        // Date bertahun 1899 yang menyulitkan pembacaan di sisi klien.
        if (jamBaru !== null && jamCol >= 0) {
          var cJam = sheet.getRange(i + 1, jamCol + 1);
          cJam.setNumberFormat('@');
          cJam.setValue(jamBaru);
          jamLama = _jamStr(vals[i][jamCol]);
        }
        if (ketCol >= 0 && ket) {
          var oldKet = String(vals[i][ketCol] || '');
          // Bersihkan keterangan lama yang berisi metadata sistem
          var cleanOld = oldKet
            .replace(/\s*\|\s*Input:\s*\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}:\d{2}/g, '')
            .replace(/\s*\|\s*Lokasi:\s*[^|]*/g, '')
            .replace(/^\s*\|\s*/g, '')
            .replace(/\s*\|\s*$/g, '')
            .trim();
          // Simpan keterangan baru + timestamp edit
          var newKet = ket + ' | Edit: ' + _nowStr();
          sheet.getRange(i + 1, ketCol + 1).setValue(newKet);
        }
        updated++;
        Logger.log('[updateApelEntry] Updated row ' + (i + 1));
      }
    }
    SpreadsheetApp.flush();
    _log(sess.username, 'UPDATE_APEL_ENTRY', tipe + ' ' + targetTgl + ' NIP:' + nip + ' → ' + jenisApel + (jamBaru !== null ? ' | Jam: ' + (jamLama || '-') + ' → ' + jamBaru : ''));
    var pesan = 'Status diperbarui → ' + jenisApel;
    if (jamBaru !== null) pesan += ', jam absen → ' + jamBaru;
    pesan += ' (' + updated + ' baris)';
    return updated > 0 ? { success: true, message: pesan, jamApel: jamBaru } : { success: false, message: 'Data tidak ditemukan. Format tanggal: "' + targetTgl + '", NIP: "' + nip + '"' };
  } catch (e) {
    Logger.log('updateApelEntry ERROR: ' + e.message);
    return _err('Gagal update: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════
// v9.9 — ADMIN UBAH STATUS APEL PAGI & SORE PER PEGAWAI (Monitoring Harian)
// perubahan: [{ tipe:'pagi'|'sore', nip, status }]  (status: hadir/apel/alpha/sakit/izin/cuti/dl/tb)
// Baris yang sudah ada diperbarui (jam absen tetap), yang belum ada dibuat baru.
// Perubahan status Apel Pagi ikut menyinkronkan Apel Sore otomatis seperti checklist biasa.
// ══════════════════════════════════════════════════════
function simpanStatusApelAdmin(token, tanggal, perubahan) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') return _err('Akses ditolak');
    if (!tanggal) return _err('Tanggal wajib diisi');
    if (!perubahan || !perubahan.length) return _err('Tidak ada perubahan');
    var tgl = _normalizeTanggalSafe(tanggal);
    var hari = _hari(tgl);
    var pegMap = {};
    _rows(CONFIG.SHEETS.PEGAWAI).forEach(function (p) {
      pegMap[String(p.NIP || '').trim()] = p;
    });
    var jamDef = { pagi: _getCfgVal('JAM_APEL_PAGI', '07:30'), sore: _getCfgVal('JAM_APEL_SORE', '16:00') };
    var sinkPagi = [],
      ok = 0,
      baru = 0,
      lewat = 0;
    perubahan.forEach(function (c) {
      var tipe = String(c.tipe || '').toLowerCase() === 'sore' ? 'sore' : 'pagi';
      var nip = String(c.nip || '').trim();
      if (!nip) {
        lewat++;
        return;
      }
      var jenis = _mapStatus(
        String(c.status || '')
          .toLowerCase()
          .trim(),
      );
      var sheetName = tipe === 'pagi' ? CONFIG.SHEETS.APEL_PAGI : CONFIG.SHEETS.APEL_SORE;
      var sheet = _getSheet(sheetName);
      var peg = pegMap[nip] || {};
      var ex = _cariBarisApel(sheetName, nip, tgl);
      if (ex) {
        var iJ = ex.headers.indexOf('JenisApel'),
          iK = ex.headers.indexOf('Keterangan'),
          iB = ex.headers.indexOf('InputBy');
        if (iJ >= 0) sheet.getRange(ex.rowIndex, iJ + 1).setValue(jenis);
        if (iK >= 0) {
          var lama = String(ex.obj.Keterangan || '')
            .replace(/\s*\|\s*Input:\s*\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}:\d{2}/g, '')
            .replace(/\s*\|\s*Edit:[^|]*/g, '')
            .trim();
          if (String(ex.obj.InputBy) === LABEL_INPUT_OTOMATIS) lama = '';
          sheet.getRange(ex.rowIndex, iK + 1).setValue((lama ? lama + ' | ' : '') + 'Diubah admin ' + sess.username + ': ' + _nowStr());
        }
        if (iB >= 0) sheet.getRange(ex.rowIndex, iB + 1).setValue(sess.username);
      } else {
        var id = tipe === 'pagi' ? _genApelPagiID() : _genApelSoreID();
        sheet
          .getRange(sheet.getLastRow() + 1, 1, 1, 12)
          .setValues([
            [
              id,
              _tglToDateObj(tgl),
              hari,
              jamDef[tipe],
              nip,
              String(peg.Nama || c.nama || ''),
              String(peg.UnitKerja || c.unitKerja || ''),
              String(peg.Jabatan || ''),
              jenis,
              'Diabsenkan admin ' + sess.username + ' | Input: ' + _nowStr(),
              sess.username,
              _nowStr(),
            ],
          ]);
        baru++;
      }
      if (tipe === 'pagi')
        sinkPagi.push({ nip: nip, nama: String(peg.Nama || c.nama || ''), unitKerja: String(peg.UnitKerja || c.unitKerja || ''), jabatan: String(peg.Jabatan || ''), jenisApel: jenis });
      ok++;
    });
    SpreadsheetApp.flush();
    if (sinkPagi.length) {
      try {
        _syncSoreOtomatisDariPagiBatch(tgl, hari, sinkPagi);
      } catch (eS) {
        Logger.log('sync sore: ' + eS.message);
      }
    }
    _log(sess.username, 'UBAH_STATUS_APEL_ADMIN', tgl + ' - ' + ok + ' perubahan (' + baru + ' baru)');
    // v9.10: rekap bulanan disegarkan otomatis (tidak perlu lagi menekan Generate Rekap)
    var rekapOk = false;
    try {
      var pt = tgl.split('/');
      rekapOk = !!generateRekapBulanan(token, parseInt(pt[1], 10), parseInt(pt[2], 10)).success;
    } catch (eRk) {
      Logger.log('auto-rekap: ' + eRk.message);
    }
    return {
      success: true,
      message:
        ok +
        ' status berhasil disimpan' +
        (baru ? ' (' + baru + ' entri baru)' : '') +
        (rekapOk ? '. Rekap bulanan sudah diperbarui otomatis.' : '. Jalankan "Generate Rekap" di Rekap Data Bulanan agar rekap bulanan ikut diperbarui.'),
      jumlah: ok,
    };
  } catch (e) {
    return _err('Gagal simpan status: ' + e.message);
  }
}
function debugCekFilterTanggal() {
  var ui = SpreadsheetApp.getUi();
  try {
    var today = _todayStr();
    var tglISO = '2026-06-11'; // GANTI dengan tanggal yang ingin dicek
    var tglSheet = tglISO.split('-').reverse().join('/'); // -> 11/06/2026
    Logger.log('=== DEBUG FILTER TANGGAL ===');
    Logger.log('today (GAS): ' + today);
    Logger.log('tglISO: ' + tglISO);
    Logger.log('tglSheet: ' + tglSheet);
    Logger.log('_normalizeTanggalSafe(tglISO): ' + _normalizeTanggalSafe(tglISO));
    Logger.log('_normalizeTanggalSafe(tglSheet): ' + _normalizeTanggalSafe(tglSheet));
    var allPagi = _rows(CONFIG.SHEETS.APEL_PAGI);
    Logger.log('Total baris ApelPagi: ' + allPagi.length);
    if (allPagi.length > 0) {
      Logger.log('Sample Tanggal[0]: "' + allPagi[0].Tanggal + '" -> safe: "' + _normalizeTanggalSafe(allPagi[0].Tanggal) + '"');
      Logger.log('Sample Tanggal[1]: "' + (allPagi[1] ? allPagi[1].Tanggal : 'N/A') + '"');
    }
    var filtered = allPagi.filter(function (r) {
      return _normalizeTanggalSafe(r.Tanggal || '') === _normalizeTanggalSafe(tglSheet);
    });
    Logger.log('Hasil filter (' + tglSheet + '): ' + filtered.length + ' baris');
    var info =
      'Debug Filter Tanggal:\n\n' +
      'today (GAS): ' +
      today +
      '\n' +
      'tglSheet: ' +
      tglSheet +
      '\n' +
      'Total baris ApelPagi: ' +
      allPagi.length +
      '\n' +
      'Hasil filter: ' +
      filtered.length +
      ' baris\n\n' +
      (allPagi.length > 0 ? 'Sample tanggal baris pertama: "' + allPagi[0].Tanggal + '"' : 'Sheet kosong');
    ui.alert(info);
    Logger.log('=== SELESAI DEBUG ===');
  } catch (e) {
    ui.alert('ERROR: ' + e.message);
    Logger.log('debugCekFilterTanggal ERROR: ' + e.message);
  }
}
// DEBUG — jalankan dari menu Apps Script untuk cek tanggal
function debugCekTanggal() {
  var ui = SpreadsheetApp.getUi();
  var sheet = _getSheet(CONFIG.SHEETS.APEL_PAGI);
  var lastRow = sheet.getLastRow();
  var info = 'lastRow: ' + lastRow + '\n\n';
  if (lastRow >= 2) {
    var sample = sheet.getRange(2, 1, Math.min(5, lastRow - 1), 4).getValues();
    info += 'Sample 5 baris (ID, Tanggal, Hari, JamApel):\n';
    sample.forEach(function (row, i) {
      var rawTgl = row[1];
      info += 'Row ' + (i + 2) + ': rawTgl=[' + rawTgl + '] type=' + typeof rawTgl;
      if (rawTgl instanceof Date) info += ' (Date object)';
      info += ' → norm=[' + _normalizeTanggalSafe(rawTgl) + ']\n';
    });
    // Cek berapa baris untuk tanggal tertentu
    var target = '11/06/2026';
    var allVals = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
    var cnt = 0;
    allVals.forEach(function (r) {
      if (_normalizeTanggalSafe(r[0]) === target) cnt++;
    });
    info += '\nJumlah baris tanggal ' + target + ': ' + cnt;
  }
  ui.alert(info);
}
function _syncRekapPegawai(nip, nama, unitKerja, jabatan) {
  try {
    if (!nip) return;
    var sheet = _getSheet(CONFIG.SHEETS.REKAPITULASI);
    var vals = sheet.getDataRange().getValues();
    var RC = CONFIG.REKAP_COL;
    var nipCol = RC.NIP !== undefined ? RC.NIP : 3;
    var namaCol = RC.NAMA !== undefined ? RC.NAMA : 4;
    var unitCol = RC.UNIT !== undefined ? RC.UNIT : 5;
    var jabCol = RC.JABATAN !== undefined ? RC.JABATAN : 6;
    for (var i = 1; i < vals.length; i++) {
      if (String(vals[i][nipCol] || '').trim() === String(nip).trim()) {
        sheet.getRange(i + 1, namaCol + 1).setValue(nama);
        sheet.getRange(i + 1, unitCol + 1).setValue(unitKerja);
        sheet.getRange(i + 1, jabCol + 1).setValue(jabatan);
      }
    }
  } catch (e) {
    Logger.log('_syncRekapPegawai: ' + e.message);
  }
}
function _syncApelPegawai(sheetName, nip, nama, unitKerja, jabatan) {
  try {
    if (!nip) return;
    var sheet = _getSheet(sheetName);
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) return;
    var hdrs = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    var ci = {};
    for (var h = 0; h < hdrs.length; h++) ci[String(hdrs[h]).trim()] = h;
    var nipCol = ci['NIP'] !== undefined ? ci['NIP'] : 4;
    var namaCol = ci['Nama'] !== undefined ? ci['Nama'] : 5;
    var unitCol = ci['UnitKerja'] !== undefined ? ci['UnitKerja'] : 6;
    var jabCol = ci['Jabatan'] !== undefined ? ci['Jabatan'] : 7;
    var nipVals = sheet.getRange(2, nipCol + 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < nipVals.length; i++) {
      if (String(nipVals[i][0] || '').trim() === String(nip).trim()) {
        var r = i + 2;
        sheet.getRange(r, namaCol + 1).setValue(nama);
        sheet.getRange(r, unitCol + 1).setValue(unitKerja);
        sheet.getRange(r, jabCol + 1).setValue(jabatan);
      }
    }
  } catch (e) {
    Logger.log('_syncApelPegawai: ' + e.message);
  }
}
function migrasiSyncSemuaRekap() {
  // FIX: tidak lagi memakai ui.alert() (memblokir eksekusi bila dijalankan dari
  // editor Apps Script -> "Exceeded maximum execution time"). Tulis data per kolom (batch).
  try {
    var pegList = _rows(CONFIG.SHEETS.PEGAWAI);
    var pegMap = {};
    pegList.forEach(function (p) {
      pegMap[String(p.NIP || '').trim()] = p;
    });
    var rekSheet = _getSheet(CONFIG.SHEETS.REKAPITULASI);
    var lastRow = rekSheet.getLastRow();
    if (lastRow < 2) {
      Logger.log('Sheet Rekapitulasi kosong, tidak ada yang diperbarui.');
      return { success: true, updated: 0 };
    }
    var RC = CONFIG.REKAP_COL;
    var nipCol = RC.NIP !== undefined ? RC.NIP : 3;
    var namaCol = RC.NAMA !== undefined ? RC.NAMA : 4;
    var unitCol = RC.UNIT !== undefined ? RC.UNIT : 5;
    var jabCol = RC.JABATAN !== undefined ? RC.JABATAN : 6;
    var n = lastRow - 1;
    var nipVals = rekSheet.getRange(2, nipCol + 1, n, 1).getValues();
    var namaVals = rekSheet.getRange(2, namaCol + 1, n, 1).getValues();
    var unitVals = rekSheet.getRange(2, unitCol + 1, n, 1).getValues();
    var jabVals = rekSheet.getRange(2, jabCol + 1, n, 1).getValues();
    var updated = 0;
    for (var i = 0; i < n; i++) {
      var nip = String(nipVals[i][0] || '').trim();
      var peg = pegMap[nip];
      if (!nip || !peg) continue;
      namaVals[i][0] = peg.Nama || '';
      unitVals[i][0] = peg.UnitKerja || '';
      jabVals[i][0] = peg.Jabatan || '';
      updated++;
    }
    rekSheet.getRange(2, namaCol + 1, n, 1).setValues(namaVals);
    rekSheet.getRange(2, unitCol + 1, n, 1).setValues(unitVals);
    rekSheet.getRange(2, jabCol + 1, n, 1).setValues(jabVals);
    SpreadsheetApp.flush();
    Logger.log('✅ Selesai! ' + updated + ' baris diperbarui.');
    return { success: true, updated: updated };
  } catch (e) {
    Logger.log('❌ migrasiSyncSemuaRekap error: ' + e.message);
    throw e;
  }
}
// ══════════════════════════════════════════════════════
// GENERATE ID BERURUTAN UNTUK APEL PAGI, SORE, DAN REKAP
// ══════════════════════════════════════════════════════
function _genApelPagiID() {
  try {
    return _idBerikut(CONFIG.SHEETS.APEL_PAGI, 'AP-', 5);
  } catch (e) {
    return 'AP-' + _genID();
  }
}
function _genApelSoreID() {
  try {
    return _idBerikut(CONFIG.SHEETS.APEL_SORE, 'AS-', 5);
  } catch (e) {
    return 'AS-' + _genID();
  }
}
// ID rekap berurutan untuk banyak baris sekaligus (satu kali baca sheet, lalu naik di memori)
var _rekapIdCounter = null;
function _nextRekapId() {
  if (_rekapIdCounter === null) {
    var m = _genRekapID().match(/^RK-(\d+)$/);
    _rekapIdCounter = m ? parseInt(m[1], 10) : 1;
  } else {
    _rekapIdCounter++;
  }
  var s = String(_rekapIdCounter);
  while (s.length < 5) s = '0' + s;
  return 'RK-' + s;
}
function _genRekapID() {
  try {
    return _idBerikut(CONFIG.SHEETS.REKAPITULASI, 'RK-', 5);
  } catch (e) {
    return 'RK-' + _genID();
  }
}
// ════════════════════════════════════════════════════════════════
// TAMBAHAN v5.6 — Dukungan ?mode=json & ?mode=publik untuk Dashboard BKD
// Tempel blok ini di Code.gs OPD, GANTIKAN function doGet(e) yang lama.
// CATATAN: sesuaikan title "Dinas Transmigrasi dan Tenaga Kerja" di bagian
// (4) dengan nama OPD masing-masing jika kode ini dipakai di OPD lain.
// ════════════════════════════════════════════════════════════════
// ════════════════════════════════════════════════════════════════
// GATEWAY API UNTUK GITHUB PAGES (v7.2)
// Frontend sekarang di-hosting di GitHub Pages, jadi TIDAK lagi memakai
// google.script.run. Frontend memanggil Web App ini lewat fetch():
//
// POST <URL /exec> body (text/plain): {"fn":"login","args":["user","pass"]}
// balasan JSON : persis nilai kembalian fungsi (success, data, dst.)
//
// Kenapa Content-Type text/plain? Supaya browser memperlakukannya sebagai
// "simple request" -> TIDAK ada preflight OPTIONS (Apps Script tidak bisa
// menjawab OPTIONS), sehingga CORS dari github.io tetap lolos.
// Deploy WAJIB: Execute as = Me, Who has access = Anyone.
// Keamanan: hanya fungsi di whitelist API_FUNCS yang bisa dipanggil; semua
// fungsi admin tetap divalidasi token sesi di dalamnya (_auth).
// ════════════════════════════════════════════════════════════════
var API_FUNCS = [
  'login',
  'logout',
  'validateToken',
  'getKonfigurasi',
  'simpanKonfigurasi',
  'initAllWeb',
  'getStatusBackup',
  'buatBackupWeb',
  'getDaftarBackup',
  'ambilIsiBackup',
  'pulihkanBackupDrive',
  'pulihkanBackupUpload',
  'hapusBackup',
  'jalankanMigrasiWeb',
  'getPegawai',
  'tambahPegawai',
  'updatePegawai',
  'deletePegawai',
  'previewImportPegawai',
  'importPegawaiBatch',
  'getPegawaiStatusKhusus',
  'setStatusKhususPegawai',
  'getApelPagi',
  'getApelSore',
  'updateApelEntry',
  'deleteApelByTanggalNIP',
  'deleteApelBatch',
  'simpanFotoApel',
  'getRekapFoto',
  'getRekapFotoBulanan',
  'getFotoLaporan',
  'getLaporanHarian',
  'getLaporanBulanan',
  'getRekapitulasi',
  'generateRekapBulanan',
  'getDataGrafik',
  'getAllUsers',
  'registerUser',
  'updateUser',
  'deleteUser',
  'getPegawaiTanpaAkun',
  'buatAkunASN',
  'buatAkunASNBatch',
  'getStatusAbsenSaya',
  'getSuketSaya',
  'getSuketBulan',
  'uploadSuket',
  'getFileSuket',
  'getSuketAdmin',
  'kirimSuket',
  'bukaKunciSuket',
  'tutupKunciSuket',
  'simpanSuketAdmin',
  'hapusSuketAdmin',
  'submitAbsenMandiri',
  'getAtasanASN',
  'verifikasiPegawai',
  'getListJabatan',
  'getLaporanAbsenSaya',
  'getStatusPerangkat',
  'gantiPasswordSaya',
  'mintaChallengeBiometrik',
  'daftarPerangkat',
  'getDaftarPerangkat',
  'resetPerangkatPegawai',
  'getInfoPasswordUser',
  'resetPasswordKeAwal',
  'masukSebagaiASN',
  'getInfoPasswordDefault',
  'setPasswordDefaultASN',
  'simpanBatchApelPagi',
  'simpanBatchApelSore',
  'pubGetRekapFotoBulanan',
  'pubGetFotoData',
  // v9.0 Pemda
  'pubGetDaftarOPD',
  'pemdaGetDaftarOPD',
  'pemdaTambahOPD',
  'pemdaUpdateOPD',
  'pemdaPeriksaFolderDrive',
  'pemdaSiapkanDriveOPD',
  'pemdaGetAdminOPD',
  'pemdaTambahAdminOPD',
  'pemdaUbahAdminOPD',
  'masukSebagaiAdminOPD',
  'pemdaGetUsers',
  'pemdaTambahUser',
  'pemdaUbahUser',
  'pemdaGantiPasswordSaya',
  'pemdaGetDashboard',
  'pemdaGetRekapBulanan',
  'pemdaGetLog',
  'pemdaHapusOPD',
  'pemdaLihatPasswordAdminOPD',
  // v9.2
  'opdStatusAktivasi',
  'opdAktifkan',
  'pemdaGetDetailOPD',
  'pemdaGetUserOPD',
  'pemdaResetPasswordASN',
  'pemdaMasukSebagaiASN',
  'simpanStatusApelAdmin',
  // v9.11 PIC (Tim Koordinator Pengawasan Absen)
  'loginPIC',
  'pemdaGetPIC',
  'pemdaTambahPIC',
  'pemdaUbahPIC',
  'picGetOPDSaya',
  'picGetRekapFotoBulanan',
  'picGetFotoData',
  'picGetDetailOPD',
  'picGetRekapBulanan',
  'picGantiPasswordSaya',
  // v9.12
  'pemdaMasukSebagaiPIC',
  'pemdaDaftarKredensial',
  'devGetAkunPemda',
  'bupatiPantauUser',
  'bupatiGetLog',
  'bupatiMasukSebagaiAdminPemda',
  'devRingkasan',
  'devPantauSistem',
  'devPantauOPD',
  'devGetLokasiSuket',
  'devSimpanLokasiSuket',
  'devDaftarPerbaikan',
  'devJalankanPerbaikan',
  'devGantiPasswordSaya',
  // v10.0 — Mutasi pegawai antar-OPD (Mutasi.gs)
  'mutasiDaftarOPD',
  'mutasiDaftarPegawai',
  'mutasiAjukan',
  'mutasiDaftar',
  'mutasiTolak',
  'mutasiBatalkan',
  'mutasiTerima',
  'mutasiRiwayat',
  'mutasiRiwayatBulanan',
  'mutasiBangunIndeks',
  'pemdaRiwayatAbsensiPegawai',
];
// Endpoint yang hanya MEMBACA Config (aman memakai memo per eksekusi)
var _CFG_MEMO_FUNCS = ['submitAbsenMandiri', 'getStatusAbsenSaya', 'getStatusPerangkat', 'getLaporanAbsenSaya', 'mintaChallengeBiometrik'];
function _apiMap() {
  // Referensi fungsi dibuat saat dipanggil (bukan global) supaya aman urutan muat file.
  return {
    login: login,
    logout: logout,
    validateToken: validateToken,
    getKonfigurasi: getKonfigurasi,
    simpanKonfigurasi: simpanKonfigurasi,
    initAllWeb: initAllWeb,
    getStatusBackup: getStatusBackup,
    buatBackupWeb: buatBackupWeb,
    getDaftarBackup: getDaftarBackup,
    ambilIsiBackup: ambilIsiBackup,
    pulihkanBackupDrive: pulihkanBackupDrive,
    pulihkanBackupUpload: pulihkanBackupUpload,
    hapusBackup: hapusBackup,
    jalankanMigrasiWeb: jalankanMigrasiWeb,
    getPegawai: getPegawai,
    tambahPegawai: tambahPegawai,
    updatePegawai: updatePegawai,
    deletePegawai: deletePegawai,
    previewImportPegawai: previewImportPegawai,
    importPegawaiBatch: importPegawaiBatch,
    getPegawaiStatusKhusus: getPegawaiStatusKhusus,
    setStatusKhususPegawai: setStatusKhususPegawai,
    getApelPagi: getApelPagi,
    getApelSore: getApelSore,
    updateApelEntry: updateApelEntry,
    deleteApelByTanggalNIP: deleteApelByTanggalNIP,
    deleteApelBatch: deleteApelBatch,
    simpanFotoApel: simpanFotoApel,
    getRekapFoto: getRekapFoto,
    getRekapFotoBulanan: getRekapFotoBulanan,
    getFotoLaporan: getFotoLaporan,
    getLaporanHarian: getLaporanHarian,
    getLaporanBulanan: getLaporanBulanan,
    getRekapitulasi: getRekapitulasi,
    generateRekapBulanan: generateRekapBulanan,
    getDataGrafik: getDataGrafik,
    getAllUsers: getAllUsers,
    registerUser: registerUser,
    updateUser: updateUser,
    deleteUser: deleteUser,
    getPegawaiTanpaAkun: getPegawaiTanpaAkun,
    buatAkunASN: buatAkunASN,
    buatAkunASNBatch: buatAkunASNBatch,
    getStatusAbsenSaya: getStatusAbsenSaya,
    getSuketSaya: getSuketSaya,
    getSuketBulan: getSuketBulan,
    uploadSuket: uploadSuket,
    getFileSuket: getFileSuket,
    getSuketAdmin: getSuketAdmin,
    kirimSuket: kirimSuket,
    bukaKunciSuket: bukaKunciSuket,
    tutupKunciSuket: tutupKunciSuket,
    simpanSuketAdmin: simpanSuketAdmin,
    hapusSuketAdmin: hapusSuketAdmin,
    submitAbsenMandiri: submitAbsenMandiri,
    getAtasanASN: getAtasanASN,
    verifikasiPegawai: verifikasiPegawai,
    getListJabatan: getListJabatan,
    getLaporanAbsenSaya: getLaporanAbsenSaya,
    getStatusPerangkat: getStatusPerangkat,
    gantiPasswordSaya: gantiPasswordSaya,
    mintaChallengeBiometrik: mintaChallengeBiometrik,
    daftarPerangkat: daftarPerangkat,
    getDaftarPerangkat: getDaftarPerangkat,
    resetPerangkatPegawai: resetPerangkatPegawai,
    getInfoPasswordUser: getInfoPasswordUser,
    resetPasswordKeAwal: resetPasswordKeAwal,
    masukSebagaiASN: masukSebagaiASN,
    getInfoPasswordDefault: getInfoPasswordDefault,
    setPasswordDefaultASN: setPasswordDefaultASN,
    simpanBatchApelPagi: simpanBatchApelPagi,
    simpanBatchApelSore: simpanBatchApelSore,
    pubGetRekapFotoBulanan: pubGetRekapFotoBulanan,
    pubGetFotoData: pubGetFotoData,
    pubGetDaftarOPD: pubGetDaftarOPD,
    pemdaGetDaftarOPD: pemdaGetDaftarOPD,
    pemdaTambahOPD: pemdaTambahOPD,
    pemdaUpdateOPD: pemdaUpdateOPD,
    pemdaPeriksaFolderDrive: pemdaPeriksaFolderDrive,
    pemdaSiapkanDriveOPD: pemdaSiapkanDriveOPD,
    pemdaGetAdminOPD: pemdaGetAdminOPD,
    pemdaTambahAdminOPD: pemdaTambahAdminOPD,
    pemdaUbahAdminOPD: pemdaUbahAdminOPD,
    masukSebagaiAdminOPD: masukSebagaiAdminOPD,
    pemdaGetUsers: pemdaGetUsers,
    pemdaTambahUser: pemdaTambahUser,
    pemdaUbahUser: pemdaUbahUser,
    pemdaLihatPasswordAdminOPD: pemdaLihatPasswordAdminOPD,
    pemdaGantiPasswordSaya: pemdaGantiPasswordSaya,
    pemdaGetDashboard: pemdaGetDashboard,
    pemdaGetRekapBulanan: pemdaGetRekapBulanan,
    pemdaGetLog: pemdaGetLog,
    pemdaHapusOPD: pemdaHapusOPD,
    opdStatusAktivasi: opdStatusAktivasi,
    opdAktifkan: opdAktifkan,
    pemdaGetDetailOPD: pemdaGetDetailOPD,
    pemdaGetUserOPD: pemdaGetUserOPD,
    pemdaResetPasswordASN: pemdaResetPasswordASN,
    pemdaMasukSebagaiASN: pemdaMasukSebagaiASN,
    simpanStatusApelAdmin: simpanStatusApelAdmin,
    loginPIC: loginPIC,
    pemdaGetPIC: pemdaGetPIC,
    pemdaTambahPIC: pemdaTambahPIC,
    pemdaUbahPIC: pemdaUbahPIC,
    picGetOPDSaya: picGetOPDSaya,
    picGetRekapFotoBulanan: picGetRekapFotoBulanan,
    picGetFotoData: picGetFotoData,
    picGetDetailOPD: picGetDetailOPD,
    picGetRekapBulanan: picGetRekapBulanan,
    picGantiPasswordSaya: picGantiPasswordSaya,
    pemdaMasukSebagaiPIC: pemdaMasukSebagaiPIC,
    pemdaDaftarKredensial: pemdaDaftarKredensial,
    devGetAkunPemda: devGetAkunPemda,
    bupatiPantauUser: bupatiPantauUser,
    bupatiGetLog: bupatiGetLog,
    bupatiMasukSebagaiAdminPemda: bupatiMasukSebagaiAdminPemda,
    devRingkasan: devRingkasan,
    devPantauSistem: devPantauSistem,
    devPantauOPD: devPantauOPD,
    devGetLokasiSuket: devGetLokasiSuket,
    devSimpanLokasiSuket: devSimpanLokasiSuket,
    devDaftarPerbaikan: devDaftarPerbaikan,
    devJalankanPerbaikan: devJalankanPerbaikan,
    devGantiPasswordSaya: devGantiPasswordSaya,
    // v10.0 — Mutasi pegawai antar-OPD (Mutasi.gs)
    mutasiDaftarOPD: mutasiDaftarOPD,
    mutasiDaftarPegawai: mutasiDaftarPegawai,
    mutasiAjukan: mutasiAjukan,
    mutasiDaftar: mutasiDaftar,
    mutasiTolak: mutasiTolak,
    mutasiBatalkan: mutasiBatalkan,
    mutasiTerima: mutasiTerima,
    mutasiRiwayat: mutasiRiwayat,
    mutasiRiwayatBulanan: mutasiRiwayatBulanan,
    mutasiBangunIndeks: mutasiBangunIndeks,
    pemdaRiwayatAbsensiPegawai: pemdaRiwayatAbsensiPegawai,
  };
}
function _jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function _handleApiRequest(req) {
  var result;
  try {
    var fn = String(req.fn || '');
    var args = req.args && req.args.constructor === Array ? req.args : [];
    if (!fn) {
      result = { success: false, message: 'Parameter fn tidak ada' };
    } else if (API_FUNCS.indexOf(fn) < 0) {
      result = { success: false, message: 'Fungsi tidak diizinkan: ' + fn };
    } else {
      _WEB_MODE = true;
      _cfgMemoAktif = _CFG_MEMO_FUNCS.indexOf(fn) >= 0;
      _cfgMemo = null;
      // Pengecekan sheet cukup sekali (di-cache) -- dulu dilakukan doGet saat halaman dibuka.
      // v9.0: pada mode multi-OPD pengecekan dilakukan setelah konteks OPD diketahui (lihat _auth/login/_prepPubTenant).
      if (!_isMulti()) {
        try {
          _ensureSheetsOnce();
        } catch (errEnsure) {
          /* lanjut meski gagal */
        }
      }
      if (fn.indexOf('pub') === 0) {
        _prepPubTenant(fn, args[0] && typeof args[0] === 'object' ? args[0] : {});
      }
      var _jalankan = function () {
        return _apiMap()[fn].apply(null, args);
      };
      // v9.16: fungsi tulis admin dijalankan di dalam kunci (satu per satu). Dibaca ulang di dalam kunci oleh masing-masing fungsi.
      var out = API_TULIS_TERKUNCI.indexOf(fn) >= 0 && _perluKunciDispatcher(fn, args[0]) ? _denganKunci(_jalankan, 25000) : _jalankan();
      _tandaiKotor(fn);
      result = out === undefined ? { success: true } : out;
    }
  } catch (ex) {
    Logger.log('_handleApiRequest ERROR [' + (req && req.fn) + ']: ' + ex.message);
    result = { success: false, message: 'Server error: ' + ex.message };
  }
  return _jsonOut(result);
}
function doPost(e) {
  _WEB_MODE = true;
  var raw = e && e.postData && e.postData.contents ? String(e.postData.contents) : '';
  // Request dari frontend GitHub Pages: body JSON {"fn":..., "args":[...]}
  if (raw && raw.charAt(0) === '{') {
    var req = null;
    try {
      req = JSON.parse(raw);
    } catch (errParse) {
      return _jsonOut({ success: false, message: 'Body bukan JSON yang valid' });
    }
    if (req && req.fn) return _handleApiRequest(req);
  }
  // Kompatibilitas lama: POST form dengan parameter ?fn=pubGet...
  return _handlePublicRequest(e);
}
function doGet(e) {
  _WEB_MODE = true;
  var p = e && e.parameter ? e.parameter : {};
  // (1) Dashboard BKD (UrlFetchApp): ringkasan JSON
  if (p.mode === 'json') {
    return _handleModeJsonBKD(e);
  }
  // (2) API publik (JSONP / fetch dengan ?fn=...)
  if (p.fn) {
    return _handlePublicRequest(e);
  }
  // (3) Cek kesehatan API: <exec>?mode=ping
  if (p.mode === 'ping') {
    return _jsonOut({ success: true, app: CONFIG.APP_NAME, version: CONFIG.VERSION, message: 'API aktif.', waktuServer: _nowStr() });
  }
  // (4) Halaman Publik lama (hanya jika file Publik.html ada di proyek)
  if (p.mode === 'publik' || p.page === 'publik') {
    try {
      return HtmlService.createHtmlOutputFromFile('Publik')
        .setTitle('APEL ASN — Monitoring Pimpinan')
        .addMetaTag('viewport', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    } catch (errPub) {
      return _jsonOut({ success: false, message: 'Halaman Publik tidak ada di proyek ini.' });
    }
  }
  // (5) DEFAULT: pilih salah satu dari DUA UI
  var mauPemda = String(p.pemda || '') === '1' || String(p.halaman || '').toLowerCase() === 'pemda';
  // v9.11: satu halaman utama (Index) untuk semua jenis login; ?pemda=1 hanya memilih tab Login Pemda.
  var namaFile = 'Index';
  try {
    try {
      _ensureSheetsOnce();
    } catch (errEnsure) {}
    var _boot = _bootHalaman(p); // { opd, pemda, judul }
    var _html = HtmlService.createHtmlOutputFromFile(namaFile).getContent();
    var _hd = _html.indexOf('<head>');
    var _as = String(p.as || '').toUpperCase();
    var _bootObj = { opd: mauPemda ? '' : _boot.opd, pemda: mauPemda, base: _alamatApp(), jenis: _as === 'ASN' || _as === 'ADMIN' || _as === 'PIC' || _as === 'PEMDA' ? _as : mauPemda ? 'PEMDA' : '' };
    if (_hd >= 0) {
      _html = _html.substring(0, _hd + 6) + '<script>window.__APEL_BOOT=' + JSON.stringify(_bootObj) + ';</script>' + _html.substring(_hd + 6);
    }
    var judul = mauPemda ? 'APEL ASN — Super Admin Pemda' : _boot.judul || (_isMulti() ? 'APEL ASN — Pemerintah Kabupaten Muna Barat' : 'APEL ASN — Dinas Transmigrasi dan Tenaga Kerja');
    return HtmlService.createHtmlOutput(_html)
      .setTitle(judul)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  } catch (errIdx) {
    return _jsonOut({
      success: true,
      app: CONFIG.APP_NAME,
      version: CONFIG.VERSION,
      message:
        'API aktif, tetapi file HTML "' +
        namaFile +
        '" tidak ditemukan di proyek Apps Script. ' +
        'Pastikan file ' +
        namaFile +
        '.html sudah ditambahkan dengan nama persis sama. Detail error: ' +
        (errIdx && errIdx.message ? errIdx.message : errIdx),
      waktuServer: _nowStr(),
    });
  }
}
// Ringkasan JSON khusus untuk Dashboard BKD (dipanggil lewat
// UrlFetchApp.fetchAll dengan URL: <exec>?mode=json&tanggal=dd/MM/yyyy).
// Bentuk respons HARUS cocok dengan yang dibaca _parseRespOPD() di Code.gs BKD:
// { success, totalPegawai, pagi:{hadir,wfh,alpha,persenHadir},
// sore:{...}, sudahInputPagi, sudahInputSore }
function _handleModeJsonBKD(e) {
  var result;
  try {
    var p = e && e.parameter ? e.parameter : {};
    if (_isMulti()) {
      _setTenant(p.opd ? p.opd : _kodeOPDLama());
      _siapkanTenant();
    }
    var tanggal = p.tanggal ? _normalizeTanggalSafe(p.tanggal) : _todayStr();
    var pg = _rows(CONFIG.SHEETS.APEL_PAGI).filter(function (r) {
      return _normalizeTanggalSafe(r.Tanggal || '') === tanggal;
    });
    var sr = _rows(CONFIG.SHEETS.APEL_SORE).filter(function (r) {
      return _normalizeTanggalSafe(r.Tanggal || '') === tanggal;
    });
    var peg = pubGetPegawai({}).data || [];
    var total = peg.length;
    var ringkas = function (rows) {
      var hadir = rows.filter(function (r) {
        return r.JenisApel === 'HADIR' || r.JenisApel === 'APEL';
      }).length;
      var wfh = rows.filter(function (r) {
        return r.JenisApel === 'WFH';
      }).length;
      var alpha = rows.filter(function (r) {
        return r.JenisApel === 'ALPHA';
      }).length;
      var persenHadir = total > 0 ? Math.round(((hadir + wfh) / total) * 100) : 0;
      return { hadir: hadir, wfh: wfh, alpha: alpha, persenHadir: persenHadir };
    };
    result = {
      success: true,
      tanggal: tanggal,
      totalPegawai: total,
      pagi: ringkas(pg),
      sore: ringkas(sr),
      sudahInputPagi: pg.length > 0,
      sudahInputSore: sr.length > 0,
    };
  } catch (ex) {
    Logger.log('_handleModeJsonBKD ERROR: ' + ex.message);
    result = { success: false, error: 'Server error: ' + ex.message };
  }
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}
// CEK: apakah fungsi-fungsi di bawah ini SUDAH ADA di Code.gs kamu?
// Kalau SUDAH ADA, JANGAN ditempel ulang (akan bentrok "duplicate function").
// Kalau BELUM ADA, tempel juga blok _handlePublicRequest & _callPubFn berikut:
// _handlePublicRequest & _callPubFn DIAKTIFKAN (v7.2): di versi sebelumnya keduanya
// hanya ada di dalam komentar sehingga doPost/?fn= akan error 'not defined'.
function _handlePublicRequest(e) {
  var result = { success: false, message: 'Fungsi tidak dikenal' };
  try {
    var params = e ? e.parameter || {} : {};
    var fn = params.fn || '';
    var allowed = [
      'pubGetApelPagi',
      'pubGetApelSore',
      'pubGetPegawai',
      'pubGetRekap',
      'pubGetFoto',
      'pubGetLapHarian',
      'pubGetKonfig',
      'pubGetDetailPegawaiHarian',
      'pubGetRekapFotoBulanan',
      'pubGetFotoData',
      'pubGetDaftarOPD',
    ];
    if (!fn) {
      result = { success: false, message: 'Parameter fn tidak ada' };
    } else if (allowed.indexOf(fn) < 0) {
      result = { success: false, message: 'Akses ditolak: ' + fn };
    } else {
      _prepPubTenant(fn, params);
      result = _callPubFn(fn, params);
    }
  } catch (ex) {
    Logger.log('_handlePublicRequest ERROR: ' + ex.message);
    result = { success: false, message: 'Server error: ' + ex.message };
  }
  var callback = e && e.parameter && e.parameter.callback;
  if (callback) {
    var jsonpBody = String(callback) + '(' + JSON.stringify(result) + ');';
    return ContentService.createTextOutput(jsonpBody).setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}
function _callPubFn(fn, params) {
  if (fn === 'pubGetDaftarOPD') return pubGetDaftarOPD();
  if (fn === 'pubGetKonfig') return pubGetKonfig();
  if (fn === 'pubGetPegawai') return pubGetPegawai(params);
  if (fn === 'pubGetApelPagi') return pubGetApelPagi(params);
  if (fn === 'pubGetApelSore') return pubGetApelSore(params);
  if (fn === 'pubGetLapHarian') return pubGetLapHarian(params);
  if (fn === 'pubGetRekap') return pubGetRekap(params);
  if (fn === 'pubGetFoto') return pubGetFoto(params);
  if (fn === 'pubGetDetailPegawaiHarian') return pubGetDetailPegawaiHarian(params);
  if (fn === 'pubGetRekapFotoBulanan') return pubGetRekapFotoBulanan(params);
  if (fn === 'pubGetFotoData') return pubGetFotoData(params);
  return { success: false, message: 'Fungsi tidak ditemukan: ' + fn };
}
// ══════════════════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════════════════
// MODUL BARU v6.0 — APEL MANDIRI PER-INDIVIDU (ASN)
// Setiap ASN login sendiri (username/password dari admin) dan
// menginput Apel Pagi & Apel Sore-nya sendiri berdasarkan NIP.
// Admin cukup: (1) setting akun & password ASN, (2) setting lokasi
// apel (radius GPS). Admin tetap bisa menambah/mengubah status
// (kebijakan pimpinan) lewat fungsi admin yang sudah ada
// (tambahPegawai, updatePegawai, updateApelEntry, simpanBatchApelPagi/Sore).
// Rekap otomatis ter-update lewat _rekap() setiap kali ada input,
// sehingga admin tinggal cetak di menu Rekapitulasi/Cetak Laporan.
// ══════════════════════════════════════════════════════════════════
// ── Hitung jarak 2 titik koordinat (meter) — rumus Haversine ──
function _haversineMeter(lat1, lng1, lat2, lng2) {
  var R = 6371000;
  var toRad = function (d) {
    return (d * Math.PI) / 180;
  };
  var dLat = toRad(lat2 - lat1);
  var dLng = toRad(lng2 - lng1);
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
// ── Validasi kewajaran koordinat titik kantor (Indonesia) ──
// FIX v6.4: kalau Latitude/Longitude di menu Pengaturan tertukar posisinya, salah
// ketik, atau lupa tanda minus (Indonesia ada di lintang selatan), _cekLokasiApel
// SEBELUMNYA tetap menghitung jarak Haversine terhadap titik yang salah itu --
// hasilnya SEMUA ASN ditolak "di luar radius" dengan jarak ratusan/ribuan km,
// padahal mereka sudah berdiri di kantor. Pesannya membingungkan karena terlihat
// seperti masalah GPS ASN, padahal akar masalahnya ada di konfigurasi kantor.
// Fungsi ini mendeteksi itu lebih awal dan kasih pesan yang mengarah ke akar
// masalah sebenarnya. Rentang wilayah Indonesia dipakai sebagai sanity check:
// Latitude sekitar -11..6, Longitude sekitar 95..141.
function _validasiKoordinatKantor(lat, lng) {
  var la = parseFloat(lat),
    lo = parseFloat(lng);
  if (isNaN(la) || isNaN(lo)) return 'Latitude/Longitude bukan angka yang valid.';
  if (la < -90 || la > 90) return 'Latitude di luar rentang -90..90 (kemungkinan Latitude & Longitude tertukar).';
  if (lo < -180 || lo > 180) return 'Longitude di luar rentang -180..180 (kemungkinan Latitude & Longitude tertukar).';
  if (la < -11 || la > 6 || lo < 95 || lo > 141) {
    return (
      'koordinat tampak di luar wilayah Indonesia (Latitude biasanya -11..6, Longitude 95..141). ' +
      'Kemungkinan Latitude & Longitude tertukar posisinya, atau tanda minus pada Latitude terlewat/tertulis salah.'
    );
  }
  return null; // dianggap wajar
}
// ── Cek apakah koordinat pegawai berada dalam radius lokasi apel ──
// Lokasi apel disimpan di sheet Config lewat key: KANTOR_LAT, KANTOR_LNG, RADIUS_ABSEN_METER
// (key ini yang dipakai form "Titik Koordinat Lokasi Apel" di menu Pengaturan --
// lihat saveGPSKantor() di Index.html).
// FIX v6.8: disederhanakan supaya sesuai satu aturan yang jelas --
// SATU-SATUNYA sumber titik kantor & radius toleransi adalah sheet Config (menu
// Pengaturan admin). Tidak ada lagi cadangan tertanam di kode (versi sebelumnya
// punya jaring pengaman KANTOR_LAT_DEFAULT/KANTOR_LNG_DEFAULT yang bisa membuat
// validasi "aktif" tanpa admin sadar telah mengaturnya -- ini yang membuat
// logikanya membingungkan). Aturannya sekarang:
// - Kalau Latitude, Longitude, dan Radius Toleransi BELUM disimpan (kosong) DI
// MENU PENGATURAN, atau nilainya tidak wajar (di luar wilayah Indonesia / bukan
// angka), validasi radius GPS OTOMATIS NONAKTIF -- ASN tetap bisa Absen
// Apel/Hadir tanpa dicek jaraknya (fail-open, tidak mengunci ASN).
// - Begitu admin menyimpan ketiganya lewat menu Pengaturan, validasi otomatis
// AKTIF seketika untuk semua ASN, tanpa perlu deploy ulang kode.
function _cekLokasiApel(lat, lng) {
  var latSheet = _getCfgVal('KANTOR_LAT', '');
  var lngSheet = _getCfgVal('KANTOR_LNG', '');
  var radSheet = parseFloat(_getCfgVal('RADIUS_ABSEN_METER', '')) || 0;
  var belumDiatur = !latSheet || !lngSheet || !radSheet;
  var tidakWajar = !belumDiatur && !!_validasiKoordinatKantor(latSheet, lngSheet);
  if (belumDiatur || tidakWajar) {
    // Validasi lokasi dimatikan (fail-open) supaya ASN tetap bisa absen Hadir/Apel,
    // bukan malah terkunci semua, sampai admin mengatur/membetulkan titik kantor.
    if (tidakWajar) {
      try {
        _log(
          'SYSTEM',
          'LOKASI_KANTOR_TIDAK_WAJAR',
          'Sheet Config KANTOR_LAT/LNG tersimpan tapi tidak wajar (' + latSheet + ', ' + lngSheet + ') -- validasi radius GPS dimatikan sementara sampai admin membetulkan di menu Pengaturan.',
        );
      } catch (eLog) {}
    } else {
      try {
        _log('SYSTEM', 'LOKASI_KANTOR_BELUM_DIATUR', 'KANTOR_LAT/LNG/RADIUS_ABSEN_METER belum lengkap diisi di menu Pengaturan -- validasi radius GPS dimatikan sementara.');
      } catch (eLog) {}
    }
    return { aktif: false, ok: true, jarak: null, radius: radSheet || CONFIG.RADIUS_DEFAULT_METER, sumber: 'belum diatur' };
  }
  var latC = latSheet,
    lngC = lngSheet,
    radC = radSheet,
    sumber = 'menu Pengaturan';
  if (lat === undefined || lat === null || lat === '' || lng === undefined || lng === null || lng === '') {
    return {
      aktif: true,
      ok: false,
      jarak: null,
      radius: radC,
      sumber: sumber,
      message: 'Lokasi GPS tidak terdeteksi. Aktifkan GPS/izin lokasi pada browser lalu coba lagi.',
    };
  }
  var jarak = _haversineMeter(parseFloat(latC), parseFloat(lngC), parseFloat(lat), parseFloat(lng));
  return {
    aktif: true,
    ok: jarak <= radC,
    jarak: Math.round(jarak),
    radius: radC,
    sumber: sumber,
    message:
      jarak <= radC
        ? ''
        : 'Anda berada di luar radius lokasi apel (jarak ' +
          Math.round(jarak) +
          ' m, maksimal ' +
          radC +
          ' m). ' +
          'Koordinat Anda: ' +
          parseFloat(lat).toFixed(6) +
          ', ' +
          parseFloat(lng).toFixed(6) +
          ' | ' +
          'Koordinat kantor (' +
          sumber +
          '): ' +
          parseFloat(latC).toFixed(6) +
          ', ' +
          parseFloat(lngC).toFixed(6) +
          '. ' +
          'Silakan mendekat ke lokasi apel, atau hubungi admin bila kehadiran perlu dicatat manual (misal Dinas Luar/WFH).',
  };
}
// ── Status apel hari ini untuk pegawai yang sedang login (dipakai di dashboard ASN) ──
// FIX: nama fungsi ini SEBELUMNYA "getStatusApelSaya", padahal Index.html memanggil
// google.script.run dengan nama "getStatusAbsenSaya" — beda nama = google.script.run
// tidak menemukan fungsi ini sama sekali (properti undefined), sehingga baris
// `r[fn].apply(r, args.slice(1))` di Index.html gagal dengan error
// "Cannot read properties of undefined (reading 'apply')". Disamakan namanya di sini.
// FIX: field hasil pagi/sore SEBELUMNYA bernama "status", padahal seluruh kode di
// Index.html (amBuatTombol, amRenderRekap, loadAbsenMandiri) membaca field "jenis".
// Akibatnya walau berhasil dipanggil, UI tidak pernah bisa mengenali jenis absen yang
// sudah tercatat (selalu dianggap kosong) — inilah salah satu penyebab data yang
// tampil di menu Absen Mandiri (individu ASN) tidak sinkron dengan data di menu Admin.
// Field "status" tetap disertakan (alias) untuk kompatibilitas ke belakang.
function getStatusAbsenSaya(token) {
  try {
    var sess = _auth(token);
    if (!sess.nip) {
      return _err('Akun Anda belum terhubung ke data pegawai (NIP kosong). Hubungi admin untuk melengkapi NIP pada akun Anda.');
    }
    var pegList = _rows(CONFIG.SHEETS.PEGAWAI);
    var peg = null;
    for (var i = 0; i < pegList.length; i++) {
      if (String(pegList[i].NIP || '').trim() === String(sess.nip).trim()) {
        peg = pegList[i];
        break;
      }
    }
    var today = _todayStr();
    var pagiRows = _rows(CONFIG.SHEETS.APEL_PAGI).filter(function (r) {
      return _normalizeTanggalSafe(r.Tanggal) === today && String(r.NIP || '').trim() === String(sess.nip).trim();
    });
    var soreRows = _rows(CONFIG.SHEETS.APEL_SORE).filter(function (r) {
      return _normalizeTanggalSafe(r.Tanggal) === today && String(r.NIP || '').trim() === String(sess.nip).trim();
    });
    return {
      success: true,
      pegawai: peg
        ? { Nama: peg.Nama, NIP: peg.NIP, UnitKerja: peg.UnitKerja, Jabatan: peg.Jabatan, Status: peg.Status }
        : { Nama: sess.nama, NIP: sess.nip, UnitKerja: sess.unitKerja, Jabatan: '', Status: '' },
      tanggal: today,
      hari: _hari(today),
      isLibur: _isWeekend(today) || _isHariLibur(today),
      jamPagiSet: _getCfgVal('JAM_APEL_PAGI', '07:30'),
      jamSoreSet: _getCfgVal('JAM_APEL_SORE', '16:00'),
      jendela: _getJendelaAbsenSemua(), // FIX v6.1: info jam mulai/batas absen mandiri untuk ditampilkan di UI
      pagi: pagiRows.length ? { sudah: true, jam: pagiRows[0].JamApel, jenis: pagiRows[0].JenisApel, status: pagiRows[0].JenisApel } : { sudah: false },
      sore: soreRows.length ? { sudah: true, jam: soreRows[0].JamApel, jenis: soreRows[0].JenisApel, status: soreRows[0].JenisApel } : { sudah: false },
      lokasi: {
        lat: _getCfgVal('KANTOR_LAT', ''),
        lng: _getCfgVal('KANTOR_LNG', ''),
        radius: _getCfgVal('RADIUS_ABSEN_METER', ''),
        nama: _getCfgVal('LOKASI_DEFAULT', ''),
        dinas: _getCfgVal('INSTANSI_DINAS', ''),
        alamat: _getCfgVal('INSTANSI_ALAMAT', ''),
      },
    };
  } catch (e) {
    return _err('Gagal ambil status apel: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════
// TAMBAHAN v6.3: cari atasan langsung ASN untuk kolom
// "Mengetahui" pada Laporan Absen Individu.
// Aturan (mengikuti CONFIG.JENJANG_JABATAN yang sudah ada):
// Staf / Fungsional / Pelaksana -> Kasubag / Kepala Seksi (unit sama)
// Kasubag / Kepala Seksi -> Kepala Bidang (unit sama)
// Kepala Bidang / Sekretaris -> Kepala Dinas
// Kepala Dinas -> tidak ada atasan internal
// ══════════════════════════════════════════════════════
function getAtasanASN(token) {
  try {
    var sess = _auth(token);
    if (!sess.nip) {
      return _err('Akun Anda belum terhubung ke data pegawai (NIP kosong). Hubungi admin untuk melengkapi NIP pada akun Anda.');
    }
    var pegList = _rows(CONFIG.SHEETS.PEGAWAI).filter(function (r) {
      return String(r.Status || '').toUpperCase() === 'AKTIF';
    });
    var me = null;
    for (var i = 0; i < pegList.length; i++) {
      if (String(pegList[i].NIP || '').trim() === String(sess.nip).trim()) {
        me = pegList[i];
        break;
      }
    }
    var myUnit = me ? String(me.UnitKerja || '').trim() : String(sess.unitKerja || '').trim();
    var myLevel = me ? _getJenjang(me.Jabatan) : 12;
    // Cari kandidat atasan dengan level jenjang tertentu,
    // opsional dibatasi harus di unit kerja yang sama.
    function cari(level, sameUnit) {
      var kandidat = pegList.filter(function (r) {
        if (String(r.NIP || '').trim() === String(sess.nip).trim()) return false; // bukan diri sendiri
        if (_getJenjang(r.Jabatan) !== level) return false;
        if (sameUnit && String(r.UnitKerja || '').trim() !== myUnit) return false;
        return true;
      });
      return kandidat.length ? kandidat[0] : null;
    }
    var atasan = null;
    var _am = me ? _atasanManual(pegList, me) : null; // v9.18: pilihan manual admin didahulukan
    if (_am) {
      atasan = _am;
    } else if (myLevel <= 1) {
      // Kepala Dinas -- tidak ada atasan internal di sistem ini
      atasan = null;
    } else if (myLevel === 2 || myLevel === 3) {
      // Sekretaris / Kepala Bidang -> Kepala Dinas
      atasan = cari(1, false);
    } else if (myLevel === 4) {
      // Kasubag / Kepala Seksi -> Kepala Bidang unit yang sama
      atasan = cari(3, true) || cari(3, false) || cari(1, false);
    } else {
      // Staf / fungsional / pelaksana -> Kasubag/Kasi unit sama,
      // fallback Kepala Bidang unit sama, fallback Kepala Dinas
      atasan = cari(4, true) || cari(3, true) || cari(1, false);
    }
    return {
      success: true,
      pegawai: me ? { Nama: me.Nama, NIP: me.NIP, Jabatan: me.Jabatan, UnitKerja: me.UnitKerja } : null,
      atasan: atasan
        ? {
            nama: atasan.Nama,
            nip: atasan.NIP,
            jabatan: atasan.Jabatan,
            unitKerja: atasan.UnitKerja,
          }
        : null,
    };
  } catch (e) {
    return _err('Gagal mengambil data atasan: ' + e.message);
  }
}
// ── ASN input Apel Pagi/Sore untuk dirinya sendiri ──
// FIX (bug utama penyebab data individu ASN != data Admin):
// 1) Nama fungsi ini SEBELUMNYA "simpanApelMandiri(token, jenisApel, data)", padahal
// Index.html memanggil google.script.run dengan nama "submitAbsenMandiri" dan HANYA
// mengirim 1 objek payload (bukan 2 argumen terpisah). Karena nama fungsi tidak
// ditemukan, google.script.run.submitAbsenMandiri bernilai undefined, sehingga
// Index.html gagal dengan "Cannot read properties of undefined (reading 'apply')"
// setiap kali ASN menekan "Simpan Absen".
// 2) SEBELUMNYA jenis absen yang benar-benar dipilih ASN (WFH/Sakit/Izin/Cuti/Dinas
// Luar) TIDAK PERNAH dipakai — kode lama selalu menulis 'HADIR' ke sheet apa pun
// tombol yang diklik. Akibatnya walau proses "berhasil", data yang muncul di menu
// Admin (Apel Pagi/Sore, Monitoring, Rekapitulasi) selalu tercatat HADIR walaupun
// ASN sebenarnya memilih Sakit/Izin/Cuti/WFH/Dinas Luar — inilah sumber utama
// ketidaksesuaian data individu ASN vs data di menu Admin. Sekarang jenis yang
// dipilih ASN (payload.jenis) dipetakan lewat _mapStatus() dan ditulis apa adanya.
// 3) Validasi radius GPS SEBELUMNYA dijalankan untuk SEMUA jenis absen, padahal sesuai
// keterangan di UI ("Absen Hadir hanya bisa dilakukan di lokasi kantor. Absen
// Cuti/Dinas Luar/Sakit/Izin/WFH bisa dilakukan di mana saja"), validasi lokasi
// seharusnya hanya berlaku untuk jenis 'hadir'. Sekarang dibuat kondisional.
//
// payload yang dikirim dari Index.html (lihat amSimpanAbsen()):
// { sesi:'PAGI'|'SORE', jenis:'apel'|'hadir'|'wfh'|'sakit'|'izin'|'cuti'|'dl',
// lat, lng, akurasiMeter, alamat, keterangan }
// v9.20: cek ringan (hanya kolom Tanggal & NIP) apakah ASN sudah punya baris absen pada tanggal tsb di sheet apel.
function _absenAdaDiSheet(sheetName, tglStr, nip) {
  try {
    var sh = _getSheet(sheetName);
    var lastRow = sh.getLastRow();
    var lastCol = sh.getLastColumn();
    if (lastRow < 2 || lastCol < 1) return false;
    var hdr = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (x) {
      return String(x).trim();
    });
    var cT = hdr.indexOf('Tanggal') + 1,
      cN = hdr.indexOf('NIP') + 1;
    if (!cT || !cN) return true; // struktur tak dikenal -> jangan ubah perilaku lama
    var tgl = sh.getRange(2, cT, lastRow - 1, 1).getValues();
    var nips = sh.getRange(2, cN, lastRow - 1, 1).getValues();
    var target = String(nip).trim();
    for (var i = tgl.length - 1; i >= 0; i--) {
      if (String(nips[i][0]).trim() === target && _normalizeTanggal(tgl[i][0]) === tglStr) return true;
    }
    return false;
  } catch (e) {
    return true; // gagal baca -> pertahankan perilaku lama (aman)
  }
}
function submitAbsenMandiri(token, payload) {
  try {
    var sess = _auth(token);
    var proksi = !!sess.impersonasi; // v8.3: admin mengabsenkan ASN/pimpinan (dicatat sebagai 'diabsenkan admin')
    if (!sess.nip) {
      return _err('Akun Anda belum terhubung ke data pegawai (NIP kosong). Hubungi admin untuk melengkapi NIP pada akun Anda.');
    }
    payload = payload || {};
    var sesi = String(payload.sesi || '').toUpperCase();
    if (sesi !== 'PAGI' && sesi !== 'SORE') return _err('Sesi apel tidak valid');
    var jenisKey = String(payload.jenis || '').toLowerCase();
    var JENIS_VALID = { hadir: 1, apel: 1, wfh: 1, sakit: 1, izin: 1, cuti: 1, dl: 1 };
    if (!JENIS_VALID[jenisKey]) return _err('Jenis absen tidak valid');
    var jenisApelSheet = _mapStatus(jenisKey); // -> HADIR/WFH/SAKIT/IZIN/CUTI/SPT_DL
    var today = _todayStr();
    var hari = _hari(today);
    if (_isWeekend(today)) return _err('Hari ini akhir pekan, apel mandiri tidak tersedia');
    if (_isHariLibur(today)) return _err('Hari ini hari libur, apel mandiri tidak tersedia');
    // FIX v6.1: validasi jendela jam absen mandiri (diatur admin di menu Pengaturan) --
    // di luar jam yang ditentukan, ASN tidak bisa absen sendiri, harus lewat admin.
    var jendela = _cekJendelaAbsen(sesi);
    if (!proksi && !jendela.ok) return _err(jendela.message);
    // v7.9: WAJIB dari HP terdaftar milik ASN ini + verifikasi biometrik (bila diaktifkan admin).
    // Mencegah ASN lain mengabsenkan ASN ini dari HP/akun lain.
    sess.token = token; // v8.0 FIX: sesi tidak menyimpan token; dibutuhkan untuk mencocokkan tantangan biometrik saat absen
    if (!proksi) {
      var cekPrf = _cekPerangkatAbsen(sess, payload);
      if (!cekPrf.ok) return { success: false, kode: cekPrf.kode, message: cekPrf.message };
    }
    var sheetName = sesi === 'PAGI' ? CONFIG.SHEETS.APEL_PAGI : CONFIG.SHEETS.APEL_SORE;
    // ── Pra-cek cepat di luar kunci: ketukan ulang/retry dalam 2 menit dijawab "sudah tercatat" ──
    var oleh = proksi ? sess.impersonasi : sess.username;
    var _cacheAbs = CacheService.getScriptCache();
    var _kAbs = 'ABS_' + _ss().getId() + '_' + sesi + '_' + today + '_' + String(sess.nip).trim();
    var _tandaAbs = null;
    try {
      _tandaAbs = JSON.parse(_cacheAbs.get(_kAbs) || 'null');
    } catch (eT) {}
    // v9.20: tanda cache hanya dipercaya bila barisnya MASIH ADA di sheet. Bila baris dihapus manual
    // dari sheet, cache dibuang supaya UI/absen tidak lagi menjawab "sudah tercatat" untuk data yang sudah tidak ada.
    if (_tandaAbs && !_absenAdaDiSheet(sheetName, today, sess.nip)) {
      try {
        _cacheAbs.remove(_kAbs);
      } catch (eRm) {}
      _tandaAbs = null;
    }
    if (_tandaAbs && _tandaAbs.oleh === oleh && _tandaAbs.jenis === jenisApelSheet) {
      return { success: true, ulang: true, message: 'Apel ' + (sesi === 'PAGI' ? 'Pagi' : 'Sore') + ' (' + jenisApelSheet + ') sudah tercatat pukul ' + _tandaAbs.jam + '.', jam: _tandaAbs.jam, jarakMeter: _tandaAbs.jarak == null ? null : _tandaAbs.jarak };
    }
    // ── Ambil data pegawai ──
    var pegList = _rows(CONFIG.SHEETS.PEGAWAI);
    var peg = null;
    for (var i = 0; i < pegList.length; i++) {
      if (String(pegList[i].NIP || '').trim() === String(sess.nip).trim()) {
        peg = pegList[i];
        break;
      }
    }
    if (peg && String(peg.Status || '').toUpperCase() === 'NONAKTIF') {
      return _err('Data pegawai Anda berstatus non-aktif. Hubungi admin.');
    }
    var nama = peg ? peg.Nama : sess.nama;
    var unitKerja = peg ? peg.UnitKerja : sess.unitKerja;
    var jabatan = peg ? peg.Jabatan : '';
    // ── Validasi lokasi (radius GPS) — HANYA untuk jenis 'hadir' & 'apel' ──
    // (TAMBAHAN: 'apel' ikut divalidasi karena sama-sama kehadiran fisik di lokasi apel)
    // FIX v6.6: v6.3 kemarin menambahkan gerbang "tolak kalau akurasi > 300m" yang
    // independen dari radius toleransi. Ini SALAH: radius toleransi yang diatur admin
    // di menu Pengaturan (mis. 500m) adalah satu-satunya acuan sah -- kalau jarak ASN
    // ke kantor 380m dan radius 500m, itu WAJIB berhasil, berapa pun angka akurasi
    // GPS-nya. Gerbang akurasi kemarin menolak absen yang sebenarnya sah (banyak
    // laptop/HP wajar melaporkan akurasi 300-800m tanpa GPS chip asli, padahal
    // jaraknya ke kantor tetap valid). Dicabut -- validasi sekarang murni jarak vs
    // radius lewat _cekLokasiApel(). Akurasi tetap dicatat ke kolom Keterangan
    // (di bawah) untuk keperluan audit admin, tapi TIDAK PERNAH memblokir absen.
    var lok = { aktif: false, ok: true, jarak: null };
    if (!proksi && (jenisKey === 'hadir' || jenisKey === 'apel')) {
      lok = _cekLokasiApel(payload.lat, payload.lng);
      if (lok.aktif && !lok.ok) {
        return _err(lok.message);
      }
    }
    var jam = _jamNow();
    var ket = proksi ? 'Diabsenkan admin ' + sess.impersonasi + ' atas nama ASN (tanpa validasi HP/lokasi)' : 'Absen mandiri';
    if (lok.aktif && lok.jarak !== null) ket += ' | Jarak lokasi: ' + lok.jarak + 'm';
    if (payload.akurasiMeter) ket += ' | Akurasi GPS: \u00B1' + Math.round(payload.akurasiMeter) + 'm';
    if (payload.alamat) ket += ' | Lokasi: ' + String(payload.alamat).trim();
    if (payload.keterangan) ket += ' | ' + String(payload.keterangan).trim();
    ket += ' | Input: ' + _nowStr();
    // ── BAGIAN KRITIS (satu per satu): cek dobel + tulis + rekap + isi otomatis. Semua dibaca ulang di dalam kunci.
    // Validasi jam/GPS/biometrik sudah selesai di luar kunci; `jam` = waktu ketukan tiba (antrean tidak membuat terlambat).
    var hasilTulis = _denganKunci(function () {
      var ada = _cariApelHariIni(sheetName, sess.nip, today);
      if (ada) return { dobel: true, jam: ada.obj.JamApel };
      var sheet = _getSheet(sheetName);
      var newId = sesi === 'PAGI' ? _genApelPagiID() : _genApelSoreID();
      sheet.appendRow([newId, _tglToDateObj(today), hari, jam, sess.nip, nama, unitKerja, jabatan, jenisApelSheet, ket, oleh, _nowStr()]);
      SpreadsheetApp.flush();
      // ── Rekap otomatis, langsung tersedia untuk admin cetak (pakai kode rekap yang benar) ──
      _rekap(sess.nip, nama, unitKerja, jabatan, today, _jenisToRekap(jenisApelSheet));
      // ── WFH/Sakit/Cuti/DL tidak perlu absen sesi satunya lagi -- diisi otomatis. HADIR & IZIN tetap manual. ──
      _autoIsiSesiLain(sess.nip, nama, unitKerja, jabatan, today, hari, sesi, jenisApelSheet);
      return { dobel: false };
    }, 20000);
    if (hasilTulis.dobel) {
      return _err('Anda sudah melakukan Apel ' + (sesi === 'PAGI' ? 'Pagi' : 'Sore') + ' hari ini pukul ' + hasilTulis.jam + '. Jika ada kesalahan, hubungi admin untuk perbaikan data.');
    }
    try {
      _cacheAbs.put(_kAbs, JSON.stringify({ oleh: oleh, jenis: jenisApelSheet, jam: jam, jarak: lok.aktif && lok.jarak !== null ? lok.jarak : null }), 120);
    } catch (eC) {}
    _log(
      proksi ? sess.impersonasi : sess.username,
      (proksi ? 'ABSEN_ADMIN_ATAS_NAMA_' : 'ABSEN_MANDIRI_') + sesi,
      (proksi ? 'untuk ' + sess.username + ' | ' : '') + today + ' ' + jam + ' ' + jenisApelSheet + (proksi && payload.keterangan ? ' | ' + String(payload.keterangan) : ''),
    );
    var infoOtomatis = JENIS_OTOMATIS_LINTAS_SESI[jenisApelSheet]
      ? ' Apel ' + (sesi === 'PAGI' ? 'Sore' : 'Pagi') + ' Anda hari ini otomatis tercatat ' + jenisApelSheet + ', tidak perlu absen lagi.'
      : '';
    return {
      success: true,
      message: 'Apel ' + (sesi === 'PAGI' ? 'Pagi' : 'Sore') + ' (' + jenisApelSheet + ') berhasil dicatat pukul ' + jam + '.' + infoOtomatis,
      jam: jam,
      jarakMeter: lok.aktif && lok.jarak !== null ? lok.jarak : null,
    };
  } catch (e) {
    Logger.log('submitAbsenMandiri ERROR: ' + e.message);
    if (String(e.message).indexOf('sedang sibuk') >= 0) return _err(e.message);
    return _err('Gagal menyimpan apel mandiri: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════════════════
// ADMIN — PROVISIONING AKUN ASN (mengurangi kerja entri admin)
// ══════════════════════════════════════════════════════════════════
// Daftar pegawai aktif yang BELUM punya akun login (untuk ditampilkan di panel admin)
function getPegawaiTanpaAkun(token) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') return _err('Akses ditolak');
    var pegList = _rows(CONFIG.SHEETS.PEGAWAI).filter(function (p) {
      return String(p.Status || '').toUpperCase() !== 'NONAKTIF';
    });
    var users = _rows(CONFIG.SHEETS.USERS);
    var nipSet = {};
    users.forEach(function (u) {
      if (u.NIP) nipSet[String(u.NIP).trim()] = true;
    });
    var data = pegList
      .filter(function (p) {
        return !nipSet[String(p.NIP || '').trim()];
      })
      .map(function (p) {
        return { NIP: p.NIP, Nama: p.Nama, UnitKerja: p.UnitKerja, Jabatan: p.Jabatan };
      });
    return { success: true, data: data };
  } catch (e) {
    return _err('Gagal ambil data: ' + e.message);
  }
}
// Admin buatkan 1 akun ASN dari data Pegawai (username = NIP secara default)
function buatAkunASN(token, nip, password) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') return _err('Akses ditolak');
    nip = _str(nip);
    if (!nip) return _err('NIP wajib diisi');
    var pegList = _rows(CONFIG.SHEETS.PEGAWAI);
    var peg = null;
    for (var i = 0; i < pegList.length; i++) {
      if (String(pegList[i].NIP || '').trim() === nip) {
        peg = pegList[i];
        break;
      }
    }
    if (!peg) return _err('Data pegawai dengan NIP ' + nip + ' tidak ditemukan. Tambahkan di Data Pegawai terlebih dahulu.');
    var exists = _rows(CONFIG.SHEETS.USERS).filter(function (u) {
      return String(u.Username || '').toLowerCase() === nip.toLowerCase() || String(u.NIP || '').trim() === nip;
    });
    if (exists.length) return _err('Akun untuk NIP ' + nip + ' sudah ada');
    // FIX: password default bukan lagi NIP -- pakai Script Property DEFAULT_PASSWORD
    // kecuali admin secara eksplisit mengisi password sendiri di form.
    var pw = _str(password) || _defaultPwWajib();
    if (pw.length < 6) pw = (pw + '000000').substring(0, 6);
    _getSheet(CONFIG.SHEETS.USERS).appendRow([_genID(), nip, _pwHashSimpan(pw), peg.Nama, 'ASN', nip, peg.UnitKerja, 'AKTIF', _nowStr(), '']);
    SpreadsheetApp.flush();
    _log(sess.username, 'BUAT_AKUN_ASN', nip + ' - ' + peg.Nama);
    return {
      success: true,
      message: 'Akun untuk ' + peg.Nama + ' berhasil dibuat. Username: ' + nip + ' — Password: ' + pw + ' (sarankan pegawai mengganti password setelah login pertama).',
    };
  } catch (e) {
    return _err('Gagal buat akun: ' + e.message);
  }
}
// Admin buatkan akun ASN untuk SEMUA pegawai aktif yang belum punya akun sekaligus.
// Username = NIP, Password default = Script Property DEFAULT_PASSWORD. Ini yang
// membuat admin tidak perlu entri akun satu-satu untuk puluhan/ratusan pegawai.
// FIX: dulu password default = NIP (rawan ditebak karena NIP semi-publik), sekarang
// seragam pakai CONFIG.DEFAULT_PASSWORD untuk semua akun baru.
function buatAkunASNBatch(token) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') return _err('Akses ditolak');
    var pegList = _rows(CONFIG.SHEETS.PEGAWAI).filter(function (p) {
      return String(p.Status || '').toUpperCase() !== 'NONAKTIF';
    });
    var users = _rows(CONFIG.SHEETS.USERS);
    var takenUsername = {},
      takenNip = {};
    users.forEach(function (u) {
      takenUsername[String(u.Username || '').toLowerCase()] = true;
      if (u.NIP) takenNip[String(u.NIP).trim()] = true;
    });
    var sheet = _getSheet(CONFIG.SHEETS.USERS);
    var now = _nowStr();
    var rows = [];
    var defaultPw = _defaultPwWajib();
    pegList.forEach(function (p) {
      var nip = String(p.NIP || '').trim();
      if (!nip) return;
      if (takenNip[nip] || takenUsername[nip.toLowerCase()]) return;
      rows.push([_genID(), nip, _hashPw(defaultPw), p.Nama, 'ASN', nip, p.UnitKerja, 'AKTIF', now, '']);
      takenNip[nip] = true;
      takenUsername[nip.toLowerCase()] = true;
    });
    if (rows.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
      SpreadsheetApp.flush();
    }
    _log(sess.username, 'BUAT_AKUN_ASN_BATCH', rows.length + ' akun dibuat');
    return {
      success: true,
      message:
        rows.length +
        ' akun ASN berhasil dibuat otomatis (username = NIP, password default = sesuai Script Property DEFAULT_PASSWORD). ' +
        'Sisanya (' +
        (pegList.length - rows.length) +
        ' pegawai) sudah memiliki akun.',
      jumlah: rows.length,
    };
  } catch (e) {
    return _err('Gagal buat akun massal: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════
// AMBIL FOTO LAPORAN LANGSUNG DARI DRIVE (perbaikan lalu lintas foto)
// Dipanggil dari frontend saat mencetak Laporan Apel Pagi/Sore/Lengkap.
//
// MASALAH SEBELUMNYA: laporan memuat foto lewat URL thumbnail publik
// Drive (https://drive.google.com/thumbnail?id=...). URL ini HANYA bisa
// dibuka kalau file di-share "Siapa saja yang memiliki link". Banyak
// akun Google Workspace instansi/dinas MEMBLOKIR jenis sharing ini lewat
// kebijakan admin, sehingga upload foto "berhasil" (tersimpan di sheet
// Foto) tapi gambarnya tidak pernah bisa tampil di laporan (broken image).
//
// PERBAIKAN: ambil ID (DriveFileID) dan nama file yang tercatat di
// sheet Foto untuk tanggal+tipe apel tertentu, lalu baca ISI file itu
// langsung lewat DriveApp.getFileById() -- ini TIDAK butuh sharing
// publik karena script berjalan dengan akses langsung ke file yang ia
// buat sendiri. Hasilnya dikirim sebagai data URI (base64) ke frontend
// sehingga <img> di laporan cetak PASTI bisa menampilkannya.
// ══════════════════════════════════════════════════════
function getFotoLaporan(token, tanggal, tipeApel) {
  try {
    _auth(token);
    var tipe = String(tipeApel || '').toUpperCase();
    var tglNorm = _normalizeTanggal(tanggal);
    var data = _rows(CONFIG.SHEETS.FOTO).filter(function (r) {
      return _normalizeTanggal(r.Tanggal || '') === tglNorm && String(r.TipeApel || '').toUpperCase() === tipe;
    });
    if (!data.length) {
      return { success: true, ada: false, message: 'Belum ada foto untuk tanggal & tipe apel ini' };
    }
    // Kalau ada beberapa baris (foto diganti beberapa kali), ambil yang PALING BARU
    data.sort(function (a, b) {
      return String(a.CreatedAt || '').localeCompare(String(b.CreatedAt || ''));
    });
    var rec = data[data.length - 1];
    var fileId = String(rec.DriveFileID || '').trim();
    // Tidak ada ID Drive tersimpan -> pakai FotoURL apa adanya (fallback lama)
    if (!fileId) {
      return { success: true, ada: !!rec.FotoURL, url: rec.FotoURL || '', namaFile: '' };
    }
    try {
      var file = DriveApp.getFileById(fileId);
      var blob = file.getBlob();
      var dataUri = 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
      return {
        success: true,
        ada: true,
        dataUri: dataUri, // sumber utama -- selalu bisa dimuat, tidak butuh sharing publik
        url: rec.FotoURL || '',
        namaFile: file.getName(),
        fileId: fileId,
      };
    } catch (eDrive) {
      // File tidak terbaca langsung (mis. dipindah/dihapus) -> fallback ke URL tersimpan
      Logger.log('getFotoLaporan: gagal baca file Drive ID=' + fileId + ' -- ' + eDrive.message);
      return { success: true, ada: !!rec.FotoURL, url: rec.FotoURL || '', namaFile: '' };
    }
  } catch (e) {
    return _err('Gagal ambil foto laporan: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════
// MIGRASI SATU KALI: hapus kolom FotoURL & DriveFileID
// yang tersisa di sheet ApelPagi & ApelSore (data lama sebelum
// pemisahan foto ke sheet Foto). Jalankan SEKALI dari editor
// Apps Script (pilih fungsi ini, klik Run), lalu boleh dihapus.
// Foto tetap aman karena sumber aslinya ada di sheet Foto.
// ══════════════════════════════════════════════════════
function migrasiHapusKolomFotoDariApel() {
  ['APEL_PAGI', 'APEL_SORE'].forEach(function (key) {
    var sheet = _getSheet(CONFIG.SHEETS[key]);
    var lastCol = sheet.getLastColumn();
    var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
    var idxFotoURL = headers.indexOf('FotoURL');
    var idxDriveID = headers.indexOf('DriveFileID');
    // Hapus dari kanan ke kiri supaya index kolom lain tidak bergeser
    [idxFotoURL, idxDriveID]
      .filter(function (idx) {
        return idx > -1;
      })
      .sort(function (a, b) {
        return b - a;
      })
      .forEach(function (idx) {
        sheet.deleteColumn(idx + 1);
      });
    Logger.log(key + ': kolom FotoURL/DriveFileID dihapus (jika ada).');
  });
  SpreadsheetApp.flush();
  Logger.log('Migrasi selesai. Sheet ApelPagi & ApelSore kini tanpa kolom foto.');
}
// ══════════════════════════════════════════════════════
// SETUP AWAL KONFIGURASI (v7.4) — SOLUSI ERROR "SPREADSHEET_ID belum diisi"
// Proyek ini berdiri sendiri (tidak menempel di Spreadsheet), jadi ID harus diisi manual.
// CARA PAKAI (cukup sekali):
// 1) Isi 4 nilai di bawah (SPREADSHEET_ID = bagian panjang di URL spreadsheet antara /d/ dan /edit;
// FOLDER_ID = bagian akhir URL folder Drive foto apel).
// 2) Pilih fungsi setupPropertiAwal di dropdown editor -> klik Run -> lihat Execution log.
// 3) Setelah berhasil, KOSONGKAN lagi nilai di bawah supaya tidak ikut terunggah ke GitHub.
// 4) Jalankan initAll untuk membuat sheet & trigger.
// CATATAN SALT: bila database lama sudah berisi akun, isi SALT yang LAMA persis sama.
// Bila sistem baru / SALT lama hilang, biarkan SALT kosong (dibuat otomatis), lalu jalankan
// setupLogin() (reset admin) dan resetPasswordSemuaASN().
// ══════════════════════════════════════════════════════
function setupPropertiAwal() {
  var NILAI = {
    SPREADSHEET_ID: '', // JANGAN dijalankan pada instalasi baru; gunakan setupLogin()
    FOLDER_ID: '', // folder Drive foto apel
    SALT: '', // kosong = dibuat otomatis (password lama tidak berlaku)
    DEFAULT_PASSWORD: '', // kosong = dibuat ACAK
  };
  var props = _tprops();
  var L = [];
  if (!String(NILAI.SPREADSHEET_ID).trim() && !_prop('SPREADSHEET_ID')) {
    throw new Error('Isi NILAI.SPREADSHEET_ID di fungsi setupPropertiAwal terlebih dahulu.');
  }
  Object.keys(NILAI).forEach(function (k) {
    var v = String(NILAI[k] || '').trim();
    if (v) {
      props.setProperty(k, v);
      L.push('✅ ' + k + ' disimpan');
    }
  });
  if (!String(props.getProperty('SALT') || '').trim()) {
    var _adaAkun = false;
    try {
      _adaAkun = _getSheet(CONFIG.SHEETS.USERS).getLastRow() > 1;
    } catch (eA) {}
    if (_adaAkun) throw new Error('SALT kosong tetapi sudah ada akun. Pulihkan SALT LAMA ke Script Properties (jangan dibuat baru).');
    props.setProperty('SALT', Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''));
    L.push('⚠️ SALT dibuat baru (instalasi baru). Simpan salinannya: tampilkanSaltUntukSalinan()');
  }
  if (!_prop('DEFAULT_PASSWORD')) {
    var _dpBaru = _passwordAcak(10);
    props.setProperty('DEFAULT_PASSWORD', _dpBaru);
    L.push('ℹ️ DEFAULT_PASSWORD diisi acak: ' + _dpBaru + ' (dapat diganti di menu Password Default ASN)');
  }
  props.deleteProperty('SHEETS_READY');
  try {
    var ss = SpreadsheetApp.openById(_prop('SPREADSHEET_ID'));
    L.push('✅ Spreadsheet terbuka: "' + ss.getName() + '"');
  } catch (e) {
    L.push('❌ Spreadsheet TIDAK bisa dibuka (ID salah / akun ini tidak punya akses): ' + e.message);
  }
  if (_prop('FOLDER_ID')) {
    try {
      L.push('✅ Folder Drive: "' + DriveApp.getFolderById(_prop('FOLDER_ID')).getName() + '"');
    } catch (e2) {
      L.push('❌ FOLDER_ID tidak bisa dibuka: ' + e2.message);
    }
  }
  L.push('Langkah berikut: kosongkan NILAI di kode, lalu jalankan initAll().');
  Logger.log(L.join('\n'));
  return L.join('\n');
}
// ══════════════════════════════════════════════════════
// SETUP LENGKAP — jalankan SATU fungsi ini saja (v7.4)
// Urutan: simpan Script Properties -> (jika SALT baru) setupLogin -> initAll -> diagnosaLogin.
// Aman dijalankan berulang. Akun admin hanya direset bila SALT baru dibuat / sheet Users kosong.
// ══════════════════════════════════════════════════════
function setupLengkap() {
  var saltSudahAda = !!String(_tprops().getProperty('SALT') || '').trim();
  var L = [];
  L.push('--- 1) Properti ---');
  L.push(setupPropertiAwal());
  CONFIG.SALT = _prop('SALT');
  CONFIG.DEFAULT_PASSWORD = _prop('DEFAULT_PASSWORD');
  _ssCache = null;
  if (!saltSudahAda) {
    L.push('--- 2) setupLogin (SALT baru -> admin diberi password acak, lihat log) ---');
    try {
      var r = setupLogin();
      L.push(typeof r === 'string' ? r : 'selesai');
    } catch (e) {
      L.push('❌ setupLogin: ' + e.message);
    }
  }
  L.push('--- 3) initAll ---');
  try {
    var h = initAll();
    L.push(h && h.message ? h.message : 'selesai');
  } catch (e2) {
    L.push('❌ initAll: ' + e2.message);
  }
  L.push('--- 4) diagnosaLogin ---');
  try {
    L.push(diagnosaLogin());
  } catch (e3) {
    L.push('❌ diagnosaLogin: ' + e3.message);
  }
  Logger.log(L.join('\n'));
  return L.join('\n');
}
// ══════════════════════════════════════════════════════════════════
// MODUL v7.7 — VERSI SKEMA (MIGRASI) + BACKUP & RESTORE DATA
// ──────────────────────────────────────────────────────────────────
// 1) VERSI SKEMA: database punya nomor versi (Script Property SCHEMA_VERSION,
// dicatat juga di sheet Config). Tiap perubahan struktur = satu "migrasi"
// bernomor di _daftarMigrasi(). Migrasi dijalankan berurutan, hanya yang
// belum pernah jalan, dan SELALU bersifat menambah (tidak menghapus data).
// Sebelum migrasi, backup otomatis dibuat. Aplikasi v1 -> v2 -> v3 ... aman.
// 2) BACKUP: seluruh sheet disimpan ke file JSON di Drive
// (folder BACKUP_APEL_ASN di dalam FOLDER_ID). Otomatis tiap tanggal 1 pukul 02:00
// (12 terakhir disimpan), manual lewat menu Pengaturan atau editor.
// 3) RESTORE: dari file Drive atau dari file JSON yang diunggah. Dipetakan
// berdasarkan NAMA KOLOM, jadi backup versi lama tetap bisa dipulihkan ke
// versi baru (kolom baru dikosongkan, kolom yang sudah tidak ada diabaikan).
// Mode GABUNG (aman: hanya menambah data yang belum ada) atau TIMPA.
// Sebelum restore, backup "PRA-RESTORE" dibuat otomatis supaya bisa dibatalkan.
// CATATAN: file foto TIDAK ikut dicadangkan (tetap ada di Drive); yang dicadangkan
// adalah link & ID-nya. Jangan menghapus folder foto.
// ══════════════════════════════════════════════════════════════════
var SCHEMA_VERSION_TERKINI = 4;
var BACKUP_NAMA_FOLDER = 'BACKUP_APEL_ASN';
var BACKUP_PREFIX = 'APEL_BACKUP_';
var SALINAN_PREFIX = 'APEL_SALINAN_';
var BACKUP_SIMPAN_OTOMATIS = 12;   // cadangan otomatis bulanan: simpan 12 terakhir (setahun)
var BACKUP_SIMPAN_SALINAN = 2;
var _KUNCI_SHEET = { USERS: 'Username', PEGAWAI: 'NIP', CONFIG: 'Key' }; // sheet lain: kolom 'ID'
// ── DAFTAR MIGRASI ─────────────────────────────────────────────────
// CARA MENAMBAH VERSI BARU (misal v4): tambahkan satu objek di bawah, lalu naikkan
// SCHEMA_VERSION_TERKINI menjadi 4. Contoh:
// { v: 4, desc: 'Tambah kolom X', run: function () { /* kode idempoten */ } }
// Aturan: run() WAJIB aman dijalankan berulang (idempoten) dan TIDAK menghapus data.
// Kolom baru cukup ditambahkan di CONFIG.HEADERS; migrasi v2 otomatis melengkapinya.
function _daftarMigrasi() {
  return [
    {
      v: 1,
      desc: 'Baseline: semua sheet & header dasar tersedia',
      run: function () {
        _ensureSheets();
      },
    },
    {
      v: 2,
      desc: 'Lengkapi kolom yang hilang di semua sheet (data lama tidak diubah)',
      run: function () {
        _lengkapiKolomSemua();
      },
    },
    {
      v: 3,
      desc: 'Lengkapi pengaturan baku di sheet Config (nilai yang sudah ada tidak ditimpa)',
      run: function () {
        _lengkapiConfigDefault();
      },
    },
    {
      v: 4,
      desc: 'Tambah sheet Perangkat (verifikasi HP & biometrik per-ASN)',
      run: function () {
        _ensureSheets();
        _lengkapiKolomSemua();
      },
    },
  ];
}
function _getSchemaVersion() {
  return parseInt(_tprops().getProperty('SCHEMA_VERSION') || '0', 10) || 0;
}
function _styleHeaderCell(rng) {
  rng.setBackground('#0B1628').setFontColor('#F59E0B').setFontWeight('bold').setFontSize(10);
}
function _lengkapiKolomSemua() {
  var ss = _ss();
  Object.keys(CONFIG.SHEETS).forEach(function (key) {
    var sh = ss.getSheetByName(CONFIG.SHEETS[key]);
    var exp = CONFIG.HEADERS[key];
    if (!sh || !exp || !exp.length) return;
    var lc = sh.getLastColumn();
    var cur =
      lc > 0
        ? sh
            .getRange(1, 1, 1, lc)
            .getValues()[0]
            .map(function (x) {
              return String(x).trim();
            })
        : [];
    var kosong = cur.every(function (x) {
      return !x;
    });
    if (kosong) {
      _styleHeaderCell(sh.getRange(1, 1, 1, exp.length).setValues([exp]));
      sh.setFrozenRows(1);
      return;
    }
    exp.forEach(function (h) {
      if (cur.indexOf(h) < 0) {
        var c = sh.getLastColumn() + 1;
        _styleHeaderCell(sh.getRange(1, c).setValue(h));
        cur.push(h);
      }
    });
  });
}
function _lengkapiConfigDefault() {
  var sh = _ss().getSheetByName(CONFIG.SHEETS.CONFIG);
  _cfgMemo = null;
  if (!sh) return;
  var now = _nowStr();
  var _di = _defaultInstansi();
  var baku = [
    ['APP_NAME', CONFIG.APP_NAME],
    ['JAM_APEL_PAGI', '07:30'],
    ['JAM_APEL_SORE', '16:00'],
    ['INSTANSI_NAMA', _di.nama],
    ['INSTANSI_DINAS', _di.dinas],
    ['INSTANSI_ALAMAT', _di.alamat],
    ['TTD_KADIS_NAMA', 'NAMA KEPALA DINAS'],
    ['TTD_KADIS_NIP', ''],
    ['TTD_KADIS_PANGKAT', 'Pembina Utama Muda, Gol. IV/c'],
    ['PELAPOR_NAMA', 'NAMA PELAPOR'],
    ['PELAPOR_NIP', ''],
    ['PELAPOR_PANGKAT', 'Ahli Pertama'],
    ['LOKASI_DEFAULT', _di.lokasi],
  ];
  var lr = sh.getLastRow();
  var ada = {};
  if (lr > 1)
    sh.getRange(2, 1, lr - 1, 1)
      .getValues()
      .forEach(function (r) {
        ada[String(r[0]).trim()] = true;
      });
  var tambah = [];
  baku.forEach(function (p) {
    if (!ada[p[0]]) tambah.push([p[0], p[1], now]);
  });
  if (tambah.length) sh.getRange(lr + 1, 1, tambah.length, 3).setValues(tambah);
}
function _tulisCfgKey(key, val) {
  var sh = _ss().getSheetByName(CONFIG.SHEETS.CONFIG);
  _cfgMemo = null;
  if (!sh) return;
  var lr = sh.getLastRow();
  if (lr > 1) {
    var v = sh.getRange(2, 1, lr - 1, 1).getValues();
    for (var i = 0; i < v.length; i++) {
      if (String(v[i][0]).trim() === key) {
        sh.getRange(i + 2, 2, 1, 2).setValues([[val, _nowStr()]]);
        return;
      }
    }
  }
  sh.getRange(lr + 1, 1, 1, 3).setValues([[key, val, _nowStr()]]);
}
function _adaData() {
  var ss = _ss();
  return ['PEGAWAI', 'APEL_PAGI', 'APEL_SORE', 'KERJA_DILUAR'].some(function (k) {
    var sh = ss.getSheetByName(CONFIG.SHEETS[k]);
    return sh && sh.getLastRow() > 1;
  });
}
// Jalankan migrasi yang belum pernah jalan. Aman dipanggil berulang.
function jalankanMigrasi(opsi) {
  opsi = opsi || {};
  var props = _tprops();
  var cur = _getSchemaVersion();
  var pending = _daftarMigrasi().filter(function (m) {
    return m.v > cur;
  });
  if (!pending.length) {
    return { success: true, versiLama: cur, versiBaru: cur, langkah: [], message: 'Struktur database sudah versi terbaru (v' + cur + ').' };
  }
  var lock = _kunciSkrip();
  lock.waitLock(30000);
  try {
    cur = _getSchemaVersion();
    pending = _daftarMigrasi().filter(function (m) {
      return m.v > cur;
    });
    var L = [],
      gagal = false,
      versiLama = cur;
    if (pending.length && !opsi.tanpaBackup && _adaData()) {
      try {
        var b = buatBackup({ jenis: 'PRA-MIGRASI', salinan: false });
        L.push('💾 Backup otomatis sebelum migrasi: ' + b.nama);
      } catch (eb) {
        L.push('⚠️ Backup pra-migrasi gagal (' + eb.message + '), migrasi tetap lanjut karena bersifat menambah saja');
      }
    }
    for (var i = 0; i < pending.length; i++) {
      var m = pending[i];
      try {
        m.run();
        props.setProperty('SCHEMA_VERSION', String(m.v));
        L.push('✅ Migrasi v' + m.v + ': ' + m.desc);
      } catch (e) {
        L.push('❌ Migrasi v' + m.v + ' gagal: ' + e.message + ' (data tidak berubah; perbaiki lalu jalankan ulang)');
        gagal = true;
        break;
      }
    }
    var versiBaru = _getSchemaVersion();
    try {
      _tulisCfgKey('SCHEMA_VERSION', String(versiBaru));
    } catch (ec) {}
    try {
      _log('SYSTEM', 'MIGRASI', 'v' + versiLama + ' -> v' + versiBaru + (gagal ? ' (GAGAL)' : ''));
    } catch (el) {}
    return {
      success: !gagal,
      versiLama: versiLama,
      versiBaru: versiBaru,
      langkah: L,
      message: (gagal ? 'Migrasi berhenti. ' : 'Struktur database diperbarui v' + versiLama + ' → v' + versiBaru + '. ') + L.join(' | '),
    };
  } finally {
    lock.releaseLock();
  }
}
// ── BACKUP ─────────────────────────────────────────────────────────
function _folderBackup() {
  // ISOLASI OPD: pada mode multi-OPD TIDAK boleh jatuh ke FOLDER_ID global (folder OPD lama).
  var fid = _tenantFolderId();
  if (!fid && !_isMulti()) fid = _propWajib('FOLDER_ID');
  if (!fid) throw new Error('FolderID OPD ' + _tenantKode() + ' belum terdaftar. Gunakan menu Pemda > Kelola OPD > Drive, atau jalankan rapikanFolderOPD().');
  var root = DriveApp.getFolderById(fid);
  var it = root.getFoldersByName(BACKUP_NAMA_FOLDER);
  return it.hasNext() ? it.next() : root.createFolder(BACKUP_NAMA_FOLDER);
}
function _hex(bytes) {
  return bytes
    .map(function (b) {
      var x = (b < 0 ? b + 256 : b).toString(16);
      return x.length < 2 ? '0' + x : x;
    })
    .join('');
}
// Sidik jari SALT (bukan SALT-nya) untuk mendeteksi apakah hash password di backup masih cocok.
function _saltCap() {
  var s = _prop('SALT');
  if (!s) return '';
  return _hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'cap:' + s, Utilities.Charset.UTF_8)).substring(0, 16);
}
function _serSel(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? '' : { __d: v.getTime() };
  if (typeof v === 'number' && !isFinite(v)) return '';
  return v;
}
function _deSer(v) {
  if (v && typeof v === 'object' && v.__d !== undefined) return new Date(v.__d);
  return v;
}
function _kumpulkanData(sertakanLog) {
  var ss = _ss();
  var out = {
    app: CONFIG.APP_NAME,
    appVersion: CONFIG.VERSION,
    schemaVersion: _getSchemaVersion(),
    dibuatPada: _nowStr(),
    zona: CONFIG.TIMEZONE,
    spreadsheetId: ss.getId(),
    saltCap: _saltCap(),
    jumlahBaris: {},
    sheets: {},
  };
  Object.keys(CONFIG.SHEETS).forEach(function (key) {
    if (key === 'LOG' && !sertakanLog) return;
    var sh = ss.getSheetByName(CONFIG.SHEETS[key]);
    if (!sh) return;
    var lr = sh.getLastRow(),
      lc = sh.getLastColumn();
    if (lr < 1 || lc < 1) {
      out.sheets[key] = { nama: CONFIG.SHEETS[key], headers: [], formats: [], rows: [] };
      out.jumlahBaris[key] = 0;
      return;
    }
    var vals = sh.getRange(1, 1, lr, lc).getValues();
    var headers = vals[0].map(function (x) {
      return String(x).trim();
    });
    var fm = lr > 1 ? sh.getRange(2, 1, 1, lc).getNumberFormats()[0] : [];
    var rows = [];
    for (var i = 1; i < vals.length; i++) {
      var r = vals[i];
      var kosong = true;
      for (var j = 0; j < r.length; j++) {
        if (r[j] !== '' && r[j] !== null) {
          kosong = false;
          break;
        }
      }
      if (!kosong) rows.push(r.map(_serSel));
    }
    out.sheets[key] = { nama: CONFIG.SHEETS[key], headers: headers, formats: fm, rows: rows };
    out.jumlahBaris[key] = rows.length;
  });
  return out;
}
function buatBackup(opsi) {
  opsi = opsi || {};
  var jenis =
    String(opsi.jenis || 'MANUAL')
      .replace(/[^A-Za-z0-9\-]/g, '')
      .toUpperCase() || 'MANUAL';
  var folder = _folderBackup();
  var data = _kumpulkanData(!!opsi.sertakanLog);
  var stamp = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyyMMdd_HHmmss');
  var nama = BACKUP_PREFIX + jenis + '_' + stamp + '_s' + data.schemaVersion + '.json';
  var file = folder.createFile(nama, JSON.stringify(data), 'application/json');
  var total = 0;
  Object.keys(data.jumlahBaris).forEach(function (k) {
    total += data.jumlahBaris[k];
  });
  var info = {
    id: file.getId(),
    nama: nama,
    url: file.getUrl(),
    jenis: jenis,
    ukuran: file.getSize(),
    waktu: _nowStr(),
    schemaVersion: data.schemaVersion,
    totalBaris: total,
    jumlahBaris: data.jumlahBaris,
  };
  if (opsi.salinan) {
    var cp = DriveApp.getFileById(_ss().getId()).makeCopy(SALINAN_PREFIX + jenis + '_' + stamp, folder);
    info.salinanId = cp.getId();
    info.salinanUrl = cp.getUrl();
  }
  try {
    _tprops().setProperty(
      'LAST_BACKUP',
      JSON.stringify({
        id: info.id,
        nama: nama,
        jenis: jenis,
        waktu: info.waktu,
        ukuran: info.ukuran,
        totalBaris: total,
      }),
    );
  } catch (ep) {}
  if (jenis === 'OTOMATIS') {
    try {
      _bersihkanBackupLama(folder, BACKUP_PREFIX + 'OTOMATIS_', BACKUP_SIMPAN_OTOMATIS);
    } catch (e1) {}
    try {
      _bersihkanBackupLama(folder, SALINAN_PREFIX + 'OTOMATIS_', BACKUP_SIMPAN_SALINAN);
    } catch (e2) {}
  }
  return info;
}
function _bersihkanBackupLama(folder, awalan, simpan) {
  var arr = [];
  var it = folder.getFiles();
  while (it.hasNext()) {
    var f = it.next();
    if (f.getName().indexOf(awalan) === 0) arr.push({ f: f, t: f.getDateCreated().getTime() });
  }
  arr.sort(function (a, b) {
    return b.t - a.t;
  });
  for (var i = simpan; i < arr.length; i++) {
    _suketBuangFile(arr[i].f.getId());   // hapus permanen bila Drive API aktif (hemat penyimpanan), jika tidak ke Sampah
  }
}
function _wajibAdmin(token) {
  var s = _auth(token);
  if (s.role !== 'ADMIN') throw new Error('Akses ditolak. Hanya Admin yang dapat mengelola backup.');
  return s;
}
function _fileDiFolderBackup(fileId) {
  var folder = _folderBackup();
  var file = DriveApp.getFileById(String(fileId));
  var p = file.getParents();
  while (p.hasNext()) {
    if (p.next().getId() === folder.getId()) return file;
  }
  throw new Error('File bukan bagian dari folder backup sistem.');
}
// Trigger harian: backup JSON; hari Minggu ditambah salinan utuh Spreadsheet.
function _triggerBackupHarianOPD() {
  try {
    var b = buatBackup({ jenis: 'OTOMATIS', salinan: false });   // bulanan: JSON saja (hemat Drive); salinan utuh bisa dicentang manual
    _log('SYSTEM', 'BACKUP_OTOMATIS', b.nama + ' (' + b.totalBaris + ' baris)');
  } catch (e) {
    Logger.log('triggerBackupHarian ERROR: ' + e.message);
    try {
      _log('SYSTEM', 'BACKUP_OTOMATIS_GAGAL', e.message);
    } catch (e2) {}
  }
}
// ── RESTORE ────────────────────────────────────────────────────────
function _teksSel(v, kolomTeks) {
  v = _deSer(v);
  if (v === null || v === undefined) return '';
  if (typeof v === 'string' && !kolomTeks && v !== '') {
    // cegah Sheets "menebak" tipe: angka/tanggal/jam/boolean/rumus yang aslinya teks
    if (/^[=+\-@]/.test(v) || !isNaN(Number(v)) || /^\d{1,4}[\/\-.]\d{1,2}([\/\-.]\d{1,4})?/.test(v) || /^\d{1,2}:\d{2}/.test(v) || /^(true|false)$/i.test(v)) return "'" + v;
  }
  return v;
}
function _pulihkanSheet(key, data, mode) {
  var sh = _ss().getSheetByName(CONFIG.SHEETS[key]);
  if (!sh) return { ditambah: 0, dilewati: 0, catatan: 'sheet tidak ada' };
  var lc = sh.getLastColumn();
  var tHead = sh
    .getRange(1, 1, 1, lc)
    .getValues()[0]
    .map(function (x) {
      return String(x).trim();
    });
  var bHead = data.headers || [];
  var fmts = data.formats || [];
  var idx = tHead.map(function (h) {
    return bHead.indexOf(h);
  });
  var kunciH = _KUNCI_SHEET[key] || 'ID';
  var kT = tHead.indexOf(kunciH),
    kB = bHead.indexOf(kunciH);
  var lr = sh.getLastRow();
  var ada = {};
  if (mode === 'GABUNG' && lr > 1 && kT >= 0) {
    sh.getRange(2, kT + 1, lr - 1, 1)
      .getValues()
      .forEach(function (r) {
        var k = String(r[0]).trim();
        if (k) ada[k] = true;
      });
  }
  if (mode === 'TIMPA' && lr > 1) {
    sh.getRange(2, 1, lr - 1, lc).clearContent();
    lr = 1;
  }
  var kolomTeks = idx.map(function (bi) {
    return bi >= 0 && fmts[bi] === '@';
  });
  var baru = [],
    lewati = 0;
  (data.rows || []).forEach(function (r) {
    var k = kB >= 0 ? String(_deSer(r[kB]) === null ? '' : _deSer(r[kB])).trim() : '';
    if (key === 'CONFIG' && (k === 'SPREADSHEET_ID' || k === 'FOLDER_ID')) {
      lewati++;
      return;
    }
    if (k) {
      if (ada[k]) {
        lewati++;
        return;
      }
      ada[k] = true;
    }
    baru.push(
      tHead.map(function (h, c) {
        return idx[c] < 0 ? '' : _teksSel(r[idx[c]], kolomTeks[c]);
      }),
    );
  });
  if (baru.length) {
    var mulai = lr + 1;
    var butuh = mulai + baru.length - 1;
    if (butuh > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), butuh - sh.getMaxRows());
    idx.forEach(function (bi, c) {
      var f = bi >= 0 ? fmts[bi] : '';
      if (f && f !== 'General') sh.getRange(mulai, c + 1, baru.length, 1).setNumberFormat(f);
    });
    var CHUNK = 3000;
    for (var s = 0; s < baru.length; s += CHUNK) {
      var part = baru.slice(s, s + CHUNK);
      sh.getRange(mulai + s, 1, part.length, tHead.length).setValues(part);
    }
  }
  return { ditambah: baru.length, dilewati: lewati };
}
// obj = isi file backup (sudah di-parse). opsi: {mode:'GABUNG'|'TIMPA', sertakanUsers:'AUTO'|'YA'|'TIDAK', sheets:[key,...] (opsional)}
function pulihkanData(obj, opsi) {
  opsi = opsi || {};
  var mode = opsi.mode === 'TIMPA' ? 'TIMPA' : 'GABUNG';
  var users = opsi.sertakanUsers || 'AUTO';
  if (!obj || !obj.sheets || typeof obj.sheets !== 'object' || !obj.app) {
    return _err('File bukan backup APEL ASN yang valid.');
  }
  if ((obj.schemaVersion || 0) > SCHEMA_VERSION_TERKINI) {
    return _err('Backup ini dibuat oleh versi sistem yang lebih baru (skema v' + obj.schemaVersion + ', sistem ini v' + SCHEMA_VERSION_TERKINI + '). Perbarui kode Apps Script terlebih dahulu.');
  }
  var lock = _kunciSkrip();
  lock.waitLock(60000);
  try {
    var L = [];
    // 1) backup pengaman, supaya restore bisa dibatalkan
    if (_adaData()) {
      try {
        var pb = buatBackup({ jenis: 'PRA-RESTORE', salinan: false });
        L.push('💾 Backup pengaman: ' + pb.nama);
      } catch (eb) {
        return _err('Backup pengaman gagal, restore dibatalkan: ' + eb.message);
      }
    }
    // 2) pastikan struktur sheet tujuan lengkap (backup lama -> versi baru)
    _ensureSheets();
    _lengkapiKolomSemua();
    var urutan = ['CONFIG', 'USERS', 'PEGAWAI', 'HARI_LIBUR', 'APEL_PAGI', 'APEL_SORE', 'KERJA_DILUAR', 'FOTO', 'REKAPITULASI', 'PERANGKAT', 'LOG'];
    var terpilih = opsi.sheets && opsi.sheets.length ? opsi.sheets : null;
    var ringkas = {},
      totalTambah = 0;
    urutan.forEach(function (key) {
      var d = obj.sheets[key];
      if (!d || !CONFIG.SHEETS[key]) return;
      if (terpilih && terpilih.indexOf(key) < 0) return;
      if (key === 'USERS' || key === 'PERANGKAT') {
        // PERANGKAT ikut SALT (hash kunci perangkat)
        var cocok = obj.saltCap && obj.saltCap === _saltCap();
        if (users === 'TIDAK' || (users === 'AUTO' && !cocok)) {
          L.push(
            '⚠️ Sheet Users TIDAK dipulihkan' +
              (users === 'AUTO' ? ' (SALT saat backup berbeda dengan SALT sekarang, password lama tidak akan cocok). Jalankan setupLogin() & resetPasswordSemuaASN() bila perlu.' : '.'),
          );
          return;
        }
      }
      var h = _pulihkanSheet(key, d, mode);
      ringkas[key] = h;
      totalTambah += h.ditambah;
      L.push('✅ ' + CONFIG.SHEETS[key] + ': ' + h.ditambah + ' baris dipulihkan' + (h.dilewati ? ', ' + h.dilewati + ' dilewati (sudah ada)' : ''));
    });
    _pegIdByNipCache = null;
    SpreadsheetApp.flush();
    try {
      _tprops().deleteProperty('SHEETS_READY');
    } catch (ep) {}
    try {
      _log('SYSTEM', 'RESTORE_' + mode, 'dari ' + (obj.dibuatPada || '?') + ' skema v' + obj.schemaVersion + ' | ' + totalTambah + ' baris');
    } catch (el) {}
    // 3) bila backup dari skema lebih lama, naikkan ke versi terkini
    var mg = null;
    try {
      mg = jalankanMigrasi({ tanpaBackup: true });
      if (mg.langkah && mg.langkah.length) L = L.concat(mg.langkah);
    } catch (em) {}
    return { success: true, mode: mode, ringkas: ringkas, totalBaris: totalTambah, langkah: L, message: 'Pemulihan selesai (mode ' + mode + '): ' + totalTambah + ' baris.\n' + L.join('\n') };
  } catch (e) {
    return _err('Pemulihan gagal: ' + e.message + ' — data sebelum restore tersimpan di backup PRA-RESTORE terbaru.');
  } finally {
    lock.releaseLock();
  }
}
// ── API UNTUK ADMIN (dipanggil dari menu Pengaturan) ───────────────
function getStatusBackup(token) {
  try {
    _wajibAdmin(token);
    var props = _tprops();
    var last = null;
    try {
      last = JSON.parse(props.getProperty('LAST_BACKUP') || 'null');
    } catch (e) {}
    var trig = ScriptApp.getProjectTriggers().some(function (t) {
      return t.getHandlerFunction() === 'triggerBackupBulanan' || t.getHandlerFunction() === 'triggerBackupHarian';
    });
    var folderUrl = '';
    try {
      folderUrl = _folderBackup().getUrl();
    } catch (ef) {}
    var cur = _getSchemaVersion();
    return {
      success: true,
      appVersion: CONFIG.VERSION,
      schemaTerkini: SCHEMA_VERSION_TERKINI,
      schemaDatabase: cur,
      migrasiTertunda: _daftarMigrasi().filter(function (m) {
        return m.v > cur;
      }).length,
      backupTerakhir: last,
      backupOtomatisAktif: trig,
      folderUrl: folderUrl,
    };
  } catch (e) {
    return _err(e.message);
  }
}
function buatBackupWeb(token, opsi) {
  try {
    var s = _wajibAdmin(token);
    opsi = opsi || {};
    var b = buatBackup({ jenis: 'MANUAL', salinan: !!opsi.salinan });
    _log(s.username, 'BACKUP_MANUAL', b.nama);
    return { success: true, data: b, message: 'Backup dibuat: ' + b.nama + ' (' + b.totalBaris + ' baris)' + (b.salinanUrl ? ' + salinan utuh Spreadsheet' : '') };
  } catch (e) {
    return _err('Gagal membuat backup: ' + e.message);
  }
}
function getDaftarBackup(token) {
  try {
    _wajibAdmin(token);
    var folder = _folderBackup();
    var arr = [];
    var it = folder.getFiles();
    while (it.hasNext()) {
      var f = it.next(),
        n = f.getName();
      var isJson = n.indexOf(BACKUP_PREFIX) === 0 && /\.json$/i.test(n);
      var isCopy = n.indexOf(SALINAN_PREFIX) === 0;
      if (!isJson && !isCopy) continue;
      var d = f.getDateCreated();
      arr.push({
        id: f.getId(),
        nama: n,
        tipe: isJson ? 'JSON' : 'SALINAN',
        jenis: n.split('_')[2] || '',
        ukuran: f.getSize(),
        dibuat: Utilities.formatDate(d, CONFIG.TIMEZONE, 'dd/MM/yyyy HH:mm'),
        t: d.getTime(),
        url: f.getUrl(),
      });
    }
    arr.sort(function (a, b) {
      return b.t - a.t;
    });
    return { success: true, data: arr.slice(0, 200) };
  } catch (e) {
    return _err(e.message);
  }
}
// Mengambil isi file backup (JSON) agar bisa diunduh ke komputer.
function ambilIsiBackup(token, fileId) {
  try {
    _wajibAdmin(token);
    var f = _fileDiFolderBackup(fileId);
    if (!/\.json$/i.test(f.getName())) return _err('Hanya file backup .json yang dapat diunduh dari sini. Buka salinan Spreadsheet langsung di Drive.');
    if (f.getSize() > 30 * 1024 * 1024) return { success: true, terlaluBesar: true, url: f.getUrl(), nama: f.getName(), message: 'File terlalu besar, buka lewat Drive.' };
    return { success: true, nama: f.getName(), isi: f.getBlob().getDataAsString('UTF-8') };
  } catch (e) {
    return _err(e.message);
  }
}
function pulihkanBackupDrive(token, fileId, mode, sertakanUsers) {
  try {
    var s = _wajibAdmin(token);
    var f = _fileDiFolderBackup(fileId);
    if (!/\.json$/i.test(f.getName())) return _err('Pilih file backup .json (salinan Spreadsheet dipulihkan manual dari Drive).');
    var obj = JSON.parse(f.getBlob().getDataAsString('UTF-8'));
    _log(s.username, 'RESTORE_MULAI', f.getName() + ' | ' + mode);
    return pulihkanData(obj, { mode: mode, sertakanUsers: sertakanUsers });
  } catch (e) {
    return _err('Gagal memulihkan: ' + e.message);
  }
}
function pulihkanBackupUpload(token, teks, mode, sertakanUsers) {
  try {
    var s = _wajibAdmin(token);
    var obj;
    try {
      obj = JSON.parse(String(teks || ''));
    } catch (ep) {
      return _err('File bukan JSON yang valid.');
    }
    _log(s.username, 'RESTORE_MULAI', 'unggah manual | ' + mode);
    return pulihkanData(obj, { mode: mode, sertakanUsers: sertakanUsers });
  } catch (e) {
    return _err('Gagal memulihkan: ' + e.message);
  }
}
function hapusBackup(token, fileId) {
  try {
    var s = _wajibAdmin(token);
    var f = _fileDiFolderBackup(fileId);
    var n = f.getName();
    _suketBuangFile(f.getId());
    _log(s.username, 'BACKUP_HAPUS', n);
    return { success: true, message: 'Backup dihapus: ' + n };
  } catch (e) {
    return _err(e.message);
  }
}
function jalankanMigrasiWeb(token) {
  try {
    var s = _wajibAdmin(token);
    var r = jalankanMigrasi();
    _log(s.username, 'MIGRASI_WEB', String(r.message).substring(0, 400));
    return r;
  } catch (e) {
    return _err(e.message);
  }
}
// ── MENU EDITOR (jalankan dari dropdown editor Apps Script) ────────
function backupSekarang() {
  var b = buatBackup({ jenis: 'MANUAL', salinan: true });
  Logger.log('✅ Backup dibuat: ' + b.nama + '\nTotal baris: ' + b.totalBaris + '\nJSON: ' + b.url + '\nSalinan Spreadsheet: ' + (b.salinanUrl || '-'));
  return b;
}
function daftarBackupEditor() {
  var folder = _folderBackup();
  var it = folder.getFiles(),
    L = [];
  while (it.hasNext()) {
    var f = it.next();
    if (f.getName().indexOf('APEL_') === 0) L.push(f.getDateCreated().getTime() + '|' + f.getId() + ' | ' + f.getName());
  }
  L.sort().reverse();
  Logger.log(
    'Folder: ' +
      folder.getUrl() +
      '\n' +
      L.map(function (x) {
        return x.split('|').slice(1).join('|');
      }).join('\n'),
  );
}
// Isi FILE_ID (dari daftarBackupEditor) lalu Run. Default mode aman: GABUNG.
function pulihkanDariDriveEditor() {
  var FILE_ID = ''; // <- tempel ID file backup .json
  var MODE = 'GABUNG'; // 'GABUNG' (aman) atau 'TIMPA'
  if (!FILE_ID) throw new Error('Isi FILE_ID di fungsi pulihkanDariDriveEditor terlebih dahulu (lihat daftarBackupEditor).');
  var f = _fileDiFolderBackup(FILE_ID);
  var hasil = pulihkanData(JSON.parse(f.getBlob().getDataAsString('UTF-8')), { mode: MODE });
  Logger.log(hasil.message);
  return hasil;
}
function setupBackupOtomatis() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var h = t.getHandlerFunction();
    if (h === 'triggerBackupHarian' || h === 'triggerBackupBulanan' || h === 'lanjutBackupHarian') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('triggerBackupBulanan').timeBased().onMonthDay(1).atHour(2).create();
  Logger.log('✅ Cadangan otomatis bulanan (tanggal 1, sekitar pukul 02:00) terpasang; jadwal harian lama dihapus.');
}
// ══════════════════════════════════════════════════════════════════
// MODUL v7.8 — UPLOAD & IMPOR DATA PEGAWAI (MASSAL)
// ──────────────────────────────────────────────────────────────────
// Fitur:
// - Preview/validasi dulu (belum menyimpan apa pun) -> baru impor.
// - Struktur kolom MENGIKUTI sheet "Pegawai" yang sudah ada
// (NIP, Nama, Pangkat, Golongan, Jabatan, UnitKerja, Status).
// ID (ID-Peg.001 dst), JenjangJabatan, CreatedAt, UpdatedAt dibuat otomatis.
// - Kolom StatusKhusus/TglMulaiKhusus/TglSelesaiKhusus/KetKhusus TIDAK disentuh.
// - Mode LEWATI : NIP yang sudah ada dilewati (aman, hanya menambah).
// Mode PERBARUI : NIP yang sudah ada diperbarui, tapi HANYA kolom yang
// terisi di file (sel kosong tidak menghapus data lama).
// - Opsional: otomatis buatkan akun login ASN (username = NIP,
// password = Script Property DEFAULT_PASSWORD).
// - NIP selalu disimpan sebagai TEKS (angka 18 digit tidak rusak jadi 1.98E+17).
// - Dilindungi LockService; hanya ADMIN.
// ══════════════════════════════════════════════════════════════════
var IMPOR_MAKS_BARIS = 3000;
// Bersihkan NIP: buang spasi/tanda kutip/apostrof di depan. Mengembalikan {nip, error}
function _imporBersihNip(v) {
  var s = String(v === null || v === undefined ? '' : v).replace(/[\s\u00A0'`"]/g, '');
  if (!s) return { nip: '', error: 'NIP kosong' };
  if (/^\d+(\.\d+)?[eE][+\-]?\d+$/.test(s)) {
    return { nip: s, error: 'NIP rusak (format ilmiah ' + s + '). Format kolom NIP di Excel sebagai Teks lalu unggah ulang' };
  }
  if (/^\d+\.0+$/.test(s)) s = s.replace(/\.0+$/, '');
  if (!/^[0-9A-Za-z.\-]+$/.test(s)) return { nip: s, error: 'NIP mengandung karakter tidak valid' };
  return { nip: s, error: '' };
}
function _imporNormStatus(v) {
  var s = String(v === null || v === undefined ? '' : v)
    .trim()
    .toUpperCase()
    .replace(/[\s_\-]/g, '');
  if (!s) return '';
  if (s === 'AKTIF' || s === 'ACTIVE' || s === 'YA' || s === '1') return 'AKTIF';
  if (s === 'NONAKTIF' || s === 'TIDAKAKTIF' || s === 'INACTIVE' || s === 'TIDAK' || s === '0') return 'NONAKTIF';
  return 'INVALID';
}
// Ambil golongan "III/b" dari teks pangkat bila kolom Golongan kosong
function _imporPisahGolongan(pangkat, golongan) {
  pangkat = String(pangkat || '').trim();
  golongan = String(golongan || '').trim();
  if (golongan) return { pangkat: pangkat, golongan: golongan };
  var m = pangkat.match(/\b(IV|III|II|I)\s*\/\s*([a-eA-E])\b/);
  if (m) {
    golongan = m[1].toUpperCase() + '/' + m[2].toLowerCase();
    pangkat = pangkat
      .replace(m[0], '')
      .replace(/[,\-\(\)\s]+$/g, '')
      .replace(/^[,\-\(\)\s]+/g, '')
      .trim();
  }
  return { pangkat: pangkat, golongan: golongan };
}
// Satu fungsi validasi dipakai oleh PREVIEW dan IMPOR supaya hasilnya selalu sama.
// rows: [{nip,nama,pangkat,golongan,jabatan,unitKerja,status}]
// Mengembalikan { hasil:[...], peta: {nip -> {rowIndex, obj}}, hdr, sheet, ... }
function _imporAnalisis(rows, mode) {
  var sheet = _getSheet(CONFIG.SHEETS.PEGAWAI);
  var lastRow = sheet.getLastRow();
  var lastCol = Math.max(sheet.getLastColumn(), CONFIG.HEADERS.PEGAWAI.length);
  var hdrs = sheet
    .getRange(1, 1, 1, lastCol)
    .getValues()[0]
    .map(function (x) {
      return String(x).trim();
    });
  var ci = {};
  hdrs.forEach(function (h, i) {
    if (h && ci[h] === undefined) ci[h] = i;
  });
  ['ID', 'NIP', 'Nama', 'Pangkat', 'Golongan', 'Jabatan', 'UnitKerja', 'JenjangJabatan', 'Status', 'CreatedAt', 'UpdatedAt'].forEach(function (k) {
    if (ci[k] === undefined) throw new Error('Kolom "' + k + '" tidak ada di sheet Pegawai. Jalankan Init All terlebih dahulu.');
  });
  var existing = {},
    maxNum = 0;
  if (lastRow >= 2) {
    var vals = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
    for (var i = 0; i < vals.length; i++) {
      var nipS = String(vals[i][ci.NIP] === null || vals[i][ci.NIP] === undefined ? '' : vals[i][ci.NIP]).trim();
      var idS = String(vals[i][ci.ID] || '').trim();
      var mm = idS.match(/^ID-Peg\.(\d+)$/i);
      if (mm) {
        var nn = parseInt(mm[1], 10);
        if (nn > maxNum) maxNum = nn;
      }
      if (nipS && !existing[nipS]) existing[nipS] = { rowIndex: i + 2, vals: vals[i] };
    }
  }
  var seen = {};
  var hasil = [];
  for (var r = 0; r < rows.length; r++) {
    var src = rows[r] || {};
    var item = { no: r + 1, status: '', pesan: '', diubah: [] };
    var nipRes = _imporBersihNip(src.nip);
    var nama = String(src.nama || '')
      .replace(/\s+/g, ' ')
      .trim();
    var unit = String(src.unitKerja || '')
      .replace(/\s+/g, ' ')
      .trim();
    var jabatan = String(src.jabatan || '')
      .replace(/\s+/g, ' ')
      .trim();
    var pg = _imporPisahGolongan(String(src.pangkat || '').trim(), String(src.golongan || '').trim());
    var st = _imporNormStatus(src.status);
    item.nip = nipRes.nip;
    item.nama = nama;
    item.unitKerja = unit;
    item.jabatan = jabatan;
    item.pangkat = pg.pangkat;
    item.golongan = pg.golongan;
    item.statusPegawai = st === 'INVALID' ? '' : st;
    var err = '';
    if (nipRes.error) err = nipRes.error;
    else if (!nama) err = 'Nama kosong';
    else if (st === 'INVALID') err = 'Status harus AKTIF atau NONAKTIF';
    else if (seen[nipRes.nip]) err = 'NIP ganda di dalam file (sama dengan baris ' + seen[nipRes.nip] + ')';
    var ada = !err ? existing[nipRes.nip] : null;
    if (!err && !ada && typeof _mutCekNipLintasOpd === 'function') {
      var _eLintas = _mutCekNipLintasOpd(nipRes.nip, _tenantKode());
      if (_eLintas) err = _eLintas;
    }
    if (!err && !ada && !unit) err = 'Unit Kerja kosong (wajib untuk pegawai baru)';
    if (!err && nipRes.nip) seen[nipRes.nip] = r + 1;
    if (err) {
      item.status = 'ERROR';
      item.pesan = err;
    } else if (!ada) {
      item.status = 'BARU';
      item.pesan = 'Pegawai baru';
    } else {
      var v = ada.vals,
        ubah = [];
      var cek = [
        ['Nama', nama],
        ['Pangkat', pg.pangkat],
        ['Golongan', pg.golongan],
        ['Jabatan', jabatan],
        ['UnitKerja', unit],
        ['Status', item.statusPegawai],
      ];
      cek.forEach(function (c) {
        if (c[1] === '' || c[1] === undefined) return; // kosong = jangan ubah
        var lama = String(v[ci[c[0]]] === null || v[ci[c[0]]] === undefined ? '' : v[ci[c[0]]]).trim();
        if (lama !== String(c[1])) ubah.push(c[0]);
      });
      item.diubah = ubah;
      item.status = 'ADA';
      item.pesan = ubah.length ? 'Sudah terdaftar, berubah: ' + ubah.join(', ') : 'Sudah terdaftar, data sama';
    }
    hasil.push(item);
  }
  return { sheet: sheet, ci: ci, lastCol: lastCol, existing: existing, maxNum: maxNum, hasil: hasil };
}
function _imporCekAdmin(token) {
  var sess = _auth(token);
  if (sess.role !== 'ADMIN') throw new Error('Akses ditolak. Hanya Admin yang dapat mengimpor data pegawai.');
  return sess;
}
function _imporRingkas(hasil) {
  var c = { total: hasil.length, baru: 0, ada: 0, adaBerubah: 0, adaSama: 0, error: 0 };
  hasil.forEach(function (h) {
    if (h.status === 'BARU') c.baru++;
    else if (h.status === 'ERROR') c.error++;
    else if (h.status === 'ADA') {
      c.ada++;
      if (h.diubah.length) c.adaBerubah++;
      else c.adaSama++;
    }
  });
  return c;
}
// ── PREVIEW: tidak menulis apa pun ──────────────────────────────────
function previewImportPegawai(token, rows, mode) {
  try {
    _imporCekAdmin(token);
    if (!rows || rows.constructor !== Array || !rows.length) return _err('Tidak ada baris data untuk diperiksa');
    if (rows.length > IMPOR_MAKS_BARIS) return _err('Maksimal ' + IMPOR_MAKS_BARIS + ' baris per impor. Bagi file menjadi beberapa bagian.');
    var an = _imporAnalisis(rows, mode);
    return { success: true, ringkasan: _imporRingkas(an.hasil), hasil: an.hasil };
  } catch (e) {
    Logger.log('previewImportPegawai ERROR: ' + e.message);
    return _err('Gagal memeriksa data: ' + e.message);
  }
}
// ── IMPOR: opsi = { mode:'LEWATI'|'PERBARUI', buatAkun:true|false } ──
function importPegawaiBatch(token, rows, opsi) {
  var lock = _kunciSkrip();
  try {
    lock.waitLock(20000);
  } catch (eLock) {
    return _err('Sistem sedang memproses permintaan lain. Coba lagi beberapa detik.');
  }
  try {
    var sess = _imporCekAdmin(token);
    opsi = opsi || {};
    var mode = opsi.mode === 'PERBARUI' ? 'PERBARUI' : 'LEWATI';
    var buatAkun = !!opsi.buatAkun;
    if (!rows || rows.constructor !== Array || !rows.length) return _err('Tidak ada baris data untuk diimpor');
    if (rows.length > IMPOR_MAKS_BARIS) return _err('Maksimal ' + IMPOR_MAKS_BARIS + ' baris per impor.');
    var an = _imporAnalisis(rows, mode);
    var sheet = an.sheet,
      ci = an.ci,
      lastCol = an.lastCol,
      hasil = an.hasil;
    var now = _nowStr();
    var barisBaru = [],
      updates = [],
      nipBaruList = [];
    var nextNum = an.maxNum;
    var cnt = { ditambah: 0, diperbarui: 0, dilewati: 0, sama: 0, gagal: 0 };
    hasil.forEach(function (h) {
      if (h.status === 'ERROR') {
        cnt.gagal++;
        h.hasilAkhir = 'GAGAL';
        return;
      }
      if (h.status === 'BARU') {
        nextNum++;
        var pad = String(nextNum);
        while (pad.length < 3) pad = '0' + pad;
        var row = new Array(lastCol);
        for (var k = 0; k < lastCol; k++) row[k] = '';
        row[ci.ID] = 'ID-Peg.' + pad;
        row[ci.NIP] = h.nip;
        row[ci.Nama] = h.nama;
        row[ci.Pangkat] = h.pangkat;
        row[ci.Golongan] = h.golongan;
        row[ci.Jabatan] = h.jabatan;
        row[ci.UnitKerja] = h.unitKerja;
        row[ci.JenjangJabatan] = String(_getJenjang(h.jabatan));
        row[ci.Status] = h.statusPegawai || 'AKTIF';
        row[ci.CreatedAt] = now;
        row[ci.UpdatedAt] = now;
        barisBaru.push(row);
        nipBaruList.push(h.nip);
        cnt.ditambah++;
        h.hasilAkhir = 'DITAMBAH';
        return;
      }
      // status ADA
      if (mode === 'LEWATI') {
        cnt.dilewati++;
        h.hasilAkhir = 'DILEWATI';
        return;
      }
      if (!h.diubah.length) {
        cnt.sama++;
        h.hasilAkhir = 'SAMA';
        return;
      }
      updates.push(h);
      cnt.diperbarui++;
      h.hasilAkhir = 'DIPERBARUI';
    });
    // Pastikan kolom NIP bertipe TEKS (cegah 18 digit berubah jadi 1.98E+17)
    try {
      var maxRows = sheet.getMaxRows();
      sheet.getRange(2, ci.NIP + 1, Math.max(maxRows - 1, 1), 1).setNumberFormat('@');
    } catch (eFmt) {
      Logger.log('format NIP: ' + eFmt.message);
    }
    // Tulis pegawai baru sekaligus (batch)
    if (barisBaru.length) {
      var mulai = sheet.getLastRow() + 1;
      var butuh = mulai + barisBaru.length - 1;
      if (butuh > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), butuh - sheet.getMaxRows());
      sheet.getRange(mulai, ci.NIP + 1, barisBaru.length, 1).setNumberFormat('@');
      var CH = 1000;
      for (var s = 0; s < barisBaru.length; s += CH) {
        var part = barisBaru.slice(s, s + CH);
        sheet.getRange(mulai + s, 1, part.length, lastCol).setValues(part);
      }
    }
    // Perbarui pegawai yang sudah ada: hanya kolom yang terisi di file
    var petaSync = {};
    updates.forEach(function (h) {
      var ex = an.existing[h.nip];
      var rowIdx = ex.rowIndex;
      var map = { Nama: h.nama, Pangkat: h.pangkat, Golongan: h.golongan, Jabatan: h.jabatan, UnitKerja: h.unitKerja, Status: h.statusPegawai };
      h.diubah.forEach(function (kol) {
        sheet.getRange(rowIdx, ci[kol] + 1).setValue(map[kol]);
      });
      if (h.diubah.indexOf('Jabatan') >= 0) sheet.getRange(rowIdx, ci.JenjangJabatan + 1).setValue(String(_getJenjang(h.jabatan)));
      sheet.getRange(rowIdx, ci.UpdatedAt + 1).setValue(now);
      var jabFinal = h.jabatan || String(ex.vals[ci.Jabatan] || '');
      petaSync[h.nip] = {
        nama: h.nama || String(ex.vals[ci.Nama] || ''),
        unit: h.unitKerja || String(ex.vals[ci.UnitKerja] || ''),
        jabatan: jabFinal,
      };
    });
    SpreadsheetApp.flush();
    _pegIdByNipCache = null;
    // Samakan nama/unit/jabatan di Rekapitulasi & Apel (satu kali baca per sheet)
    var nSync = Object.keys(petaSync).length;
    if (nSync) {
      try {
        _imporSinkronBatch(petaSync);
      } catch (eSync) {
        Logger.log('sinkron batch: ' + eSync.message);
      }
    }
    // Akun login ASN otomatis (opsional): untuk pegawai BARU dan pegawai di file yang belum punya akun
    var akunDibuat = 0,
      pesanAkun = '';
    if (buatAkun) {
      try {
        var nipTarget = {};
        hasil.forEach(function (h) {
          if (h.status === 'ERROR') return;
          if (h.status === 'ADA' && mode === 'LEWATI') return;
          nipTarget[h.nip] = h;
        });
        akunDibuat = _imporBuatAkun(nipTarget);
      } catch (eAkun) {
        pesanAkun = ' (pembuatan akun gagal: ' + eAkun.message + ')';
      }
    }
    _log(
      sess.username,
      'IMPOR_PEGAWAI',
      'mode=' + mode + ' baru=' + cnt.ditambah + ' perbarui=' + cnt.diperbarui + ' lewati=' + cnt.dilewati + ' sama=' + cnt.sama + ' gagal=' + cnt.gagal + ' akun=' + akunDibuat,
    );
    var parts = [];
    parts.push(cnt.ditambah + ' pegawai baru ditambahkan');
    if (cnt.diperbarui) parts.push(cnt.diperbarui + ' diperbarui');
    if (cnt.dilewati) parts.push(cnt.dilewati + ' dilewati (NIP sudah ada)');
    if (cnt.sama) parts.push(cnt.sama + ' tidak berubah');
    if (cnt.gagal) parts.push(cnt.gagal + ' gagal');
    if (buatAkun) parts.push(akunDibuat + ' akun ASN dibuat');
    // Hanya kirim ringkas baris yang bermasalah / hasil per baris (tanpa data besar)
    var detail = hasil.map(function (h) {
      return { no: h.no, nip: h.nip, nama: h.nama, hasil: h.hasilAkhir || h.status, pesan: h.pesan };
    });
    return {
      success: cnt.ditambah + cnt.diperbarui > 0 || cnt.gagal === 0,
      message: 'Impor selesai: ' + parts.join(', ') + '.' + pesanAkun,
      ringkasan: { ditambah: cnt.ditambah, diperbarui: cnt.diperbarui, dilewati: cnt.dilewati, sama: cnt.sama, gagal: cnt.gagal, akun: akunDibuat },
      detail: detail,
    };
  } catch (e) {
    Logger.log('importPegawaiBatch ERROR: ' + e.message + '\n' + (e.stack || ''));
    return _err('Gagal impor pegawai: ' + e.message);
  } finally {
    try {
      lock.releaseLock();
    } catch (er) {}
  }
}
// Sinkron nama/unit/jabatan ke Rekapitulasi, ApelPagi, ApelSore (batch, 1x baca per sheet)
function _imporSinkronBatch(peta) {
  var daftar = [
    { nama: CONFIG.SHEETS.REKAPITULASI, nip: 'NIP', kolom: { Nama: 'Nama', UnitKerja: 'unit', Jabatan: 'jabatan' } },
    { nama: CONFIG.SHEETS.APEL_PAGI, nip: 'NIP', kolom: { Nama: 'Nama', UnitKerja: 'unit', Jabatan: 'jabatan' } },
    { nama: CONFIG.SHEETS.APEL_SORE, nip: 'NIP', kolom: { Nama: 'Nama', UnitKerja: 'unit', Jabatan: 'jabatan' } },
  ];
  daftar.forEach(function (d) {
    var sh = _ss().getSheetByName(d.nama);
    if (!sh) return;
    var lr = sh.getLastRow(),
      lc = sh.getLastColumn();
    if (lr < 2 || lc < 1) return;
    var hd = sh
      .getRange(1, 1, 1, lc)
      .getValues()[0]
      .map(function (x) {
        return String(x).trim();
      });
    var iNip = hd.indexOf('NIP');
    if (iNip < 0) return;
    var nipVals = sh.getRange(2, iNip + 1, lr - 1, 1).getValues();
    var peta2 = { Nama: 'nama', UnitKerja: 'unit', Jabatan: 'jabatan' };
    Object.keys(peta2).forEach(function (kol) {
      var ic = hd.indexOf(kol);
      if (ic < 0) return;
      var rng = sh.getRange(2, ic + 1, lr - 1, 1);
      var cur = rng.getValues();
      var berubah = false;
      for (var i = 0; i < nipVals.length; i++) {
        var p = peta[String(nipVals[i][0]).trim()];
        if (p && String(cur[i][0]) !== String(p[peta2[kol]])) {
          cur[i][0] = p[peta2[kol]];
          berubah = true;
        }
      }
      if (berubah) rng.setValues(cur);
    });
  });
  SpreadsheetApp.flush();
}
// Buat akun ASN untuk NIP yang belum punya akun. Return jumlah akun dibuat.
function _imporBuatAkun(nipTarget) {
  var shU = _getSheet(CONFIG.SHEETS.USERS);
  var lr = shU.getLastRow();
  var hd = shU
    .getRange(1, 1, 1, Math.max(shU.getLastColumn(), CONFIG.HEADERS.USERS.length))
    .getValues()[0]
    .map(function (x) {
      return String(x).trim();
    });
  var iU = hd.indexOf('Username'),
    iN = hd.indexOf('NIP');
  var takenU = {},
    takenN = {};
  if (lr >= 2) {
    var v = shU.getRange(2, 1, lr - 1, hd.length).getValues();
    v.forEach(function (r) {
      if (iU >= 0 && r[iU] !== '') takenU[String(r[iU]).trim().toLowerCase()] = true;
      if (iN >= 0 && r[iN] !== '') takenN[String(r[iN]).trim()] = true;
    });
  }
  var pw = _defaultPwWajib();
  var hash = _hashPw(pw);
  var now = _nowStr();
  var rows = [];
  var pegPeta = null;
  Object.keys(nipTarget).forEach(function (nip) {
    if (takenN[nip] || takenU[nip.toLowerCase()]) return;
    var h = nipTarget[nip];
    var pegNama = h.nama,
      pegUnit = h.unitKerja;
    if (!pegNama || !pegUnit) {
      // pegawai lama tanpa nama/unit di file -> ambil dari sheet Pegawai (dibaca sekali)
      if (pegPeta === null) {
        pegPeta = {};
        _rows(CONFIG.SHEETS.PEGAWAI).forEach(function (x) {
          pegPeta[String(x.NIP || '').trim()] = x;
        });
      }
      var p = pegPeta[nip];
      if (p) {
        pegNama = pegNama || p.Nama;
        pegUnit = pegUnit || p.UnitKerja;
      }
    }
    var row = new Array(hd.length);
    for (var k = 0; k < hd.length; k++) row[k] = '';
    row[hd.indexOf('ID')] = _genID();
    row[iU] = nip;
    row[hd.indexOf('PasswordHash')] = hash;
    row[hd.indexOf('Nama')] = pegNama || '';
    row[hd.indexOf('Role')] = 'ASN';
    row[iN] = nip;
    row[hd.indexOf('UnitKerja')] = pegUnit || '';
    row[hd.indexOf('Status')] = 'AKTIF';
    row[hd.indexOf('CreatedAt')] = now;
    rows.push(row);
    takenN[nip] = true;
    takenU[nip.toLowerCase()] = true;
  });
  if (rows.length) {
    var mulai = shU.getLastRow() + 1;
    var butuh = mulai + rows.length - 1;
    if (butuh > shU.getMaxRows()) shU.insertRowsAfter(shU.getMaxRows(), butuh - shU.getMaxRows());
    shU.getRange(mulai, iU + 1, rows.length, 1).setNumberFormat('@');
    shU.getRange(mulai, iN + 1, rows.length, 1).setNumberFormat('@');
    shU.getRange(mulai, 1, rows.length, hd.length).setValues(rows);
    SpreadsheetApp.flush();
  }
  return rows.length;
}
// ══════════════════════════════════════════════════════════════════
// v9.6 — LAPORAN REKAPITULASI ABSEN PEGAWAI (per ASN, satu bulan)
// Format: Datang (Apel Pagi) & Pulang (Apel Sore), keterangan Tepat waktu / Telat,
// ringkasan potongan, dan atasan untuk tanda tangan.
// Data selalu dikunci ke NIP sesi login.
//
// ATURAN POTONGAN (bisa diubah di sheet Config bila Perbup/ketentuan OPD berbeda):
//   Terlambat masuk / pulang cepat, per kejadian : 1-30 mnt 0,5% | 31-60 mnt 1% | 61-90 mnt 1,25% | >90 mnt 1,5%
//   Tidak absen pulang, per hari                 : Config POT_TIDAK_ABSEN_PULANG (bawaan 1,5)
//   Tanpa keterangan (Alpha), per hari           : Config POT_TANPA_KET (bawaan 3)
//   Potongan apel & apel hari besar              : 0 (belum dihitung otomatis)
// ══════════════════════════════════════════════════════════════════
function _lapDetik(v) {
  var m = String(v === undefined || v === null ? '' : v).match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  return parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60 + (m[3] ? parseInt(m[3], 10) : 0);
}
function _lapJam(sec) {
  if (sec === null || sec === undefined) return '-';
  return _pad2(Math.floor(sec / 3600)) + ':' + _pad2(Math.floor((sec % 3600) / 60)) + ':' + _pad2(sec % 60);
}
function _lapPotMenit(menit) {
  if (menit <= 0) return 0;
  if (menit <= 30) return 0.5;
  if (menit <= 60) return 1;
  if (menit <= 90) return 1.25;
  return 1.5;
}
function _lapAngka(v, def) {
  var n = parseFloat(String(v).replace(',', '.'));
  return isNaN(n) ? def : n;
}
function _lapPangkatGol(p) {
  if (!p) return '';
  var pg = String(p.Pangkat || '').trim(),
    gl = String(p.Golongan || '')
      .trim()
      .replace(/\s*\/\s*/g, '');
  if (pg && gl) return pg + '/' + gl;
  if (pg) return pg;
  if (gl) return 'Golongan/' + gl;
  return '';
}
function getLaporanAbsenSaya(token, bulan, tahun) {
  try {
    var sess = _auth(token);
    if (!sess.nip) return _err('Akun Anda belum terhubung ke data pegawai (NIP kosong). Hubungi admin.');
    var bln = parseInt(bulan, 10),
      thn = parseInt(tahun, 10);
    if (!bln || bln < 1 || bln > 12 || !thn) return _err('Bulan/tahun tidak valid');
    var nip = String(sess.nip).trim(),
      bStr = _pad2(bln);
    var pegList = _rows(CONFIG.SHEETS.PEGAWAI),
      me = null;
    pegList.forEach(function (p) {
      if (String(p.NIP || '').trim() === nip) me = p;
    });
    var pagi = {},
      sore = {};
    function ambil(sheetName, peta) {
      _rows(sheetName).forEach(function (r) {
        if (String(r.NIP || '').trim() !== nip) return;
        var tg = _normalizeTanggalSafe(r.Tanggal || ''),
          pp = tg.split('/');
        if (pp.length === 3 && pp[1] === bStr && pp[2] === String(thn)) peta[tg] = r;
      });
    }
    ambil(CONFIG.SHEETS.APEL_PAGI, pagi);
    ambil(CONFIG.SHEETS.APEL_SORE, sore);
    var libur = {};
    try {
      _rows(CONFIG.SHEETS.HARI_LIBUR).forEach(function (r) {
        libur[_normalizeTanggal(r.Tanggal)] = true;
      });
    } catch (eL) {}
    var jamPagiSet = _getCfgVal('JAM_APEL_PAGI', '07:30'),
      jamSoreSet = _getCfgVal('JAM_APEL_SORE', '16:00');
    var batasPagi = _lapDetik(jamPagiSet);
    if (batasPagi === null) batasPagi = 7 * 3600 + 30 * 60;
    var batasSore = _lapDetik(jamSoreSet);
    if (batasSore === null) batasSore = 16 * 3600;
    var potTanpaKet = _lapAngka(_getCfgVal('POT_TANPA_KET', '3'), 3);
    var potTdkPulang = _lapAngka(_getCfgVal('POT_TIDAK_ABSEN_PULANG', '1.5'), 1.5);
    var today = _todayStr(),
      todayD = _parseDate(today);
    var nowSec = _lapDetik(Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'HH:mm:ss'));
    var LABEL = { HADIR: 'Hadir', APEL: 'Apel', WFH: 'Wfh', SAKIT: 'Sakit', IZIN: 'Izin', CUTI: 'Cuti', SPT_DL: 'Dinas luar', ALPHA: 'Alpha' };
    var KERJA = { HADIR: 1, APEL: 1, WFH: 1, SPT_DL: 1 };
    var rows = [],
      no = 0;
    var sum = { hariKerja: 0, hadir: 0, tanpaKet: 0, telatKali: 0, potMasuk: 0, potPulang: 0, tdkPulangHari: 0 };
    var days = new Date(thn, bln, 0).getDate();
    for (var d = 1; d <= days; d++) {
      var dow = new Date(thn, bln - 1, d).getDay();
      if (dow === 0 || dow === 6) continue;
      var tgl = _pad2(d) + '/' + bStr + '/' + thn;
      if (libur[tgl]) continue;
      no++;
      sum.hariKerja++;
      var rowOut = { no: no, tanggal: _pad2(d) + '/' + bStr + '/' + String(thn).slice(-2), status: '', dW: '-', dK: '-', pW: '-', pK: '-' };
      var pg = pagi[tgl],
        sr = sore[tgl];
      var dateD = _parseDate(tgl);
      if (!pg) {
        rowOut.status = dateD < todayD ? 'Tidak ada data' : 'Belum absen';
        rows.push(rowOut);
        continue;
      }
      var jenis = String(pg.JenisApel || '').toUpperCase();
      rowOut.status = LABEL[jenis] || jenis;
      if (KERJA[jenis]) sum.hadir++;
      if (jenis === 'ALPHA') {
        sum.tanpaKet++;
        rows.push(rowOut);
        continue;
      }
      // ── DATANG ──
      if (jenis === 'HADIR' || jenis === 'APEL' || jenis === 'WFH' || jenis === 'SPT_DL') {
        var tD = _lapDetik(pg.JamApel);
        rowOut.dW = _lapJam(tD);
        var selisihD = tD === null ? 0 : tD - batasPagi;
        if (jenis !== 'SPT_DL' && selisihD >= 60) {
          var mnt = Math.floor(selisihD / 60);
          rowOut.dK = 'Telat ' + mnt + ' menit';
          sum.telatKali++;
          sum.potMasuk += _lapPotMenit(mnt);
        } else {
          rowOut.dK = 'Tepat waktu';
        }
      }
      // ── PULANG ──
      var srJenis = sr ? String(sr.JenisApel || '').toUpperCase() : '';
      if (jenis === 'HADIR' || jenis === 'APEL') {
        if (sr && srJenis !== 'ALPHA') {
          var tP = _lapDetik(sr.JamApel);
          rowOut.pW = _lapJam(tP);
          var kurang = tP === null ? 0 : batasSore - tP;
          if (kurang >= 60) {
            var mp = Math.floor(kurang / 60);
            rowOut.pK = 'Pulang cepat ' + mp + ' menit';
            sum.potPulang += _lapPotMenit(mp);
          } else {
            rowOut.pK = 'Tepat waktu';
          }
        } else {
          rowOut.pW = 'Belum Absen';
          rowOut.pK = 'Belum Absen';
          var masihBerjalan = dateD.getTime() === todayD.getTime() && nowSec !== null && nowSec < batasSore;
          if (!masihBerjalan) sum.tdkPulangHari++;
        }
      } else if (jenis === 'WFH' || jenis === 'SPT_DL') {
        if (sr && srJenis !== 'ALPHA') {
          rowOut.pW = _lapJam(_lapDetik(sr.JamApel));
          rowOut.pK = 'Tepat waktu';
        }
      } else if (jenis === 'IZIN') {
        if (sr && srJenis !== 'ALPHA') {
          rowOut.pW = _lapJam(_lapDetik(sr.JamApel));
          rowOut.pK = 'Tepat waktu';
        }
      }
      rows.push(rowOut);
    }
    function r2(x) {
      return Math.round(x * 100) / 100;
    }
    var ringkasan = {
      hariKerja: sum.hariKerja,
      kehadiran: sum.hadir,
      tanpaKeterangan: sum.tanpaKet,
      potTanpaKeterangan: r2(sum.tanpaKet * potTanpaKet),
      potMasuk: r2(sum.potMasuk),
      potPulang: r2(sum.potPulang),
      potTidakAbsenPulang: r2(sum.tdkPulangHari * potTdkPulang),
      potApel: 0,
      potApelBesar: 0,
    };
    ringkasan.totalPotongan = r2(ringkasan.potTanpaKeterangan + ringkasan.potMasuk + ringkasan.potPulang + ringkasan.potTidakAbsenPulang + ringkasan.potApel + ringkasan.potApelBesar);
    // Atasan (untuk kolom Mengetahui/Menyetujui)
    var atasan = null;
    try {
      var ra = getAtasanASN(token);
      if (ra && ra.success && ra.atasan) {
        var ap = null;
        pegList.forEach(function (p) {
          if (String(p.NIP || '').trim() === String(ra.atasan.nip || '').trim()) ap = p;
        });
        atasan = { nama: ra.atasan.nama, nip: ra.atasan.nip, jabatan: ra.atasan.jabatan, pangkatGol: _lapPangkatGol(ap) };
      }
    } catch (eA) {
      Logger.log('getLaporanAbsenSaya atasan: ' + eA.message);
    }
    return {
      success: true,
      bulan: bln,
      tahun: thn,
      instansi: { nama: _getCfgVal('INSTANSI_NAMA', ''), dinas: _getCfgVal('INSTANSI_DINAS', ''), alamat: _getCfgVal('INSTANSI_ALAMAT', '') },
      pegawai: {
        nama: me ? me.Nama : sess.nama,
        nip: nip,
        jabatan: me ? me.Jabatan : '',
        unitKerja: me ? me.UnitKerja : sess.unitKerja,
        pangkatGol: _lapPangkatGol(me),
      },
      jamApel: { pagi: jamPagiSet, sore: jamSoreSet },
      rows: rows,
      ringkasan: ringkasan,
      atasan: atasan,
    };
  } catch (e) {
    Logger.log('getLaporanAbsenSaya ERROR: ' + e.message + '\n' + (e.stack || ''));
    return _err('Gagal menyusun laporan: ' + e.message);
  }
}
// ═════════════════════════════════════════════════════════════════
// v9.17 — MENU PEGAWAI ADMIN OPD: Daftar Pegawai, Verifikasi, Nota Dinas, List Jabatan
// ═════════════════════════════════════════════════════════════════
var PEG_KOLOM_VERIF = ['StatusVerifikasi', 'DiverifikasiOleh', 'DiverifikasiAt'];
// v9.18: ATASAN LANGSUNG MANUAL. Kolom AtasanNIP di sheet Pegawai (dibuat otomatis saat pertama dipakai).
// Bila terisi dan pejabat itu masih AKTIF, kolom ini MENGALAHKAN aturan otomatis berdasarkan jenjang/unit.
var PEG_KOLOM_ATASAN = ['AtasanNIP'];
function _atasanManual(pegList, p) {
  var nip = String((p && p.AtasanNIP) || '').trim();
  var myNip = String((p && p.NIP) || '').trim();
  if (!nip || nip === myNip) return null;
  for (var i = 0; i < pegList.length; i++) {
    if (String(pegList[i].NIP || '').trim() === nip) return pegList[i];
  }
  return null; // atasan manual sudah nonaktif/dihapus -> kembali ke aturan otomatis
}
// Validasi pilihan atasan. Kosong = otomatis (valid). Mengembalikan teks error, atau '' bila valid.
function _atasanValidasi(nipSendiri, atasanNip) {
  atasanNip = String(atasanNip || '').trim();
  nipSendiri = String(nipSendiri || '').trim();
  if (!atasanNip) return '';
  if (atasanNip === nipSendiri) return 'Atasan langsung tidak boleh diri sendiri';
  var at = null;
  _rows(CONFIG.SHEETS.PEGAWAI).forEach(function (r) {
    if (String(r.NIP || '').trim() === atasanNip && String(r.Status || 'AKTIF').trim().toUpperCase() === 'AKTIF') at = r;
  });
  if (!at) return 'Atasan yang dipilih tidak ditemukan atau tidak aktif';
  if (String(at.AtasanNIP || '').trim() === nipSendiri) return 'Atasan yang dipilih ternyata bawahan langsung pegawai ini (saling menjadi atasan)';
  return '';
}
// Pastikan kolom ada di sheet Pegawai (sheet lama yang belum dimigrasi). Mengembalikan peta nama -> indeks 0-based.
function _pegKolomPastikan(sheet, names) {
  var lastCol = Math.max(sheet.getLastColumn(), 1);
  var hdrs = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var ci = {};
  for (var h = 0; h < hdrs.length; h++) {
    var k = String(hdrs[h]).trim();
    if (k) ci[k] = h;
  }
  for (var n = 0; n < names.length; n++) {
    if (ci[names[n]] === undefined) {
      lastCol++;
      sheet.getRange(1, lastCol).setValue(names[n]).setBackground('#0B1628').setFontColor('#F59E0B').setFontWeight('bold').setFontSize(10);
      ci[names[n]] = lastCol - 1;
    }
  }
  return ci;
}
// Kekurangan data yang menghalangi verifikasi. Kosong = lengkap. (UI memakai aturan yang sama.)
function _pegKekuranganData(p) {
  var k = [];
  var nip = String(p.NIP || '').trim();
  var jab = String(p.Jabatan || '').trim();
  var honorer = jab && _getJenjang(jab) === 99;
  if (!String(p.Nama || '').trim()) k.push('Nama kosong');
  if (!nip) k.push('NIP kosong');
  else if (!honorer && !/^\d{18}$/.test(nip)) k.push('NIP bukan 18 digit angka');
  if (!jab) k.push('Jabatan kosong');
  if (!String(p.UnitKerja || '').trim()) k.push('Satuan kerja kosong');
  return k;
}
// Admin menandai pegawai TERVERIFIKASI / BELUM. ids = array ID/NIP (maks 500). Data dibaca ulang di dalam kunci (dispatcher).
function verifikasiPegawai(token, ids, status, catatan) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') return _err('Akses ditolak. Hanya Admin.');
    if (!Array.isArray(ids)) ids = ids ? [ids] : [];
    var idSet = {};
    ids.forEach(function (x) {
      var s = String(x || '').trim();
      if (s) idSet[s] = true;
    });
    var jumlahId = Object.keys(idSet).length;
    if (!jumlahId) return _err('Pilih minimal satu pegawai');
    if (jumlahId > 500) return _err('Maksimal 500 pegawai sekali proses');
    status = String(status || 'TERVERIFIKASI').trim().toUpperCase();
    if (status !== 'TERVERIFIKASI' && status !== 'BELUM') return _err('Status verifikasi tidak valid');
    var sheet = _getSheet(CONFIG.SHEETS.PEGAWAI);
    var ci = _pegKolomPastikan(sheet, PEG_KOLOM_VERIF);
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) return _err('Data pegawai kosong');
    var lastCol = sheet.getLastColumn();
    var vals = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
    var cS = [], cO = [], cA = [];
    for (var r = 0; r < vals.length; r++) {
      cS.push([vals[r][ci['StatusVerifikasi']]]);
      cO.push([vals[r][ci['DiverifikasiOleh']]]);
      cA.push([vals[r][ci['DiverifikasiAt']]]);
    }
    var idI = ci['ID'] !== undefined ? ci['ID'] : 0;
    var nipI = ci['NIP'] !== undefined ? ci['NIP'] : 1;
    var now = _nowStr();
    var ok = 0, dibatalkan = 0, ditemukan = 0, ditolak = [];
    for (var i = 0; i < vals.length; i++) {
      var rid = String(vals[i][idI] || '').trim();
      var rnip = String(vals[i][nipI] || '').trim();
      if (!idSet[rid] && !idSet[rnip]) continue;
      ditemukan++;
      var obj = { Nama: vals[i][ci['Nama']], NIP: rnip, Jabatan: vals[i][ci['Jabatan']], UnitKerja: vals[i][ci['UnitKerja']] };
      if (status === 'TERVERIFIKASI') {
        var kurang = _pegKekuranganData(obj);
        if (kurang.length) {
          ditolak.push({ nama: String(obj.Nama || ''), nip: rnip, alasan: kurang.join(', ') });
          continue;
        }
        cS[i] = ['TERVERIFIKASI'];
        cO[i] = [sess.username];
        cA[i] = [now];
        ok++;
      } else {
        if (String(cS[i][0] || '').trim().toUpperCase() === 'TERVERIFIKASI') dibatalkan++;
        cS[i] = ['BELUM'];
        cO[i] = [''];
        cA[i] = [''];
      }
    }
    if (!ditemukan) return _err('Pegawai tidak ditemukan');
    sheet.getRange(2, ci['StatusVerifikasi'] + 1, cS.length, 1).setValues(cS);
    sheet.getRange(2, ci['DiverifikasiOleh'] + 1, cO.length, 1).setValues(cO);
    sheet.getRange(2, ci['DiverifikasiAt'] + 1, cA.length, 1).setValues(cA);
    SpreadsheetApp.flush();
    _log(sess.username, status === 'TERVERIFIKASI' ? 'VERIFIKASI_PEGAWAI' : 'BATAL_VERIFIKASI_PEGAWAI', (status === 'TERVERIFIKASI' ? ok : dibatalkan) + ' pegawai' + (catatan ? ' | ' + String(catatan).substring(0, 100) : ''));
    var msg = status === 'TERVERIFIKASI' ? ok + ' pegawai diverifikasi' : dibatalkan + ' verifikasi dibatalkan';
    if (ditolak.length) msg += '; ' + ditolak.length + ' ditolak karena data belum lengkap';
    return { success: ok > 0 || dibatalkan > 0 || status === 'BELUM', message: msg, diverifikasi: ok, dibatalkan: dibatalkan, ditolak: ditolak };
  } catch (e) {
    Logger.log('verifikasiPegawai ERROR: ' + e.message);
    return _err('Gagal verifikasi: ' + e.message);
  }
}
function _labelJenjang(level) {
  if (level === 1) return 'Kepala Dinas';
  if (level === 2) return 'Sekretaris';
  if (level === 3) return 'Kepala Bidang';
  if (level === 4) return 'Kepala Seksi / Sub Bagian';
  if (level >= 5 && level <= 10) return 'Fungsional';
  if (level === 11) return 'Pelaksana';
  if (level === 12) return 'Staf';
  if (level === 99) return 'Honorer';
  return 'Lainnya';
}
// Atasan langsung berdasarkan jenjang (aturan sama dengan getAtasanASN). pegList = pegawai AKTIF.
function _cariAtasanDari(pegList, p) {
  var myNip = String(p.NIP || '').trim();
  var myUnit = String(p.UnitKerja || '').trim();
  var myLevel = _getJenjang(p.Jabatan);
  var _am = _atasanManual(pegList, p); // v9.18: pilihan manual admin didahulukan
  if (_am) return _am;
  function cari(level, sameUnit) {
    for (var i = 0; i < pegList.length; i++) {
      var r = pegList[i];
      if (String(r.NIP || '').trim() === myNip) continue;
      if (_getJenjang(r.Jabatan) !== level) continue;
      if (sameUnit && String(r.UnitKerja || '').trim() !== myUnit) continue;
      return r;
    }
    return null;
  }
  if (myLevel <= 1) return null;
  if (myLevel === 2 || myLevel === 3) return cari(1, false);
  if (myLevel === 4) return cari(3, true) || cari(3, false) || cari(1, false);
  return cari(4, true) || cari(3, true) || cari(1, false);
}
// Daftar jabatan berjenjang: satu baris per pejabat AKTIF, lengkap dengan atasan langsung.
function getListJabatan(token) {
  try {
    var sess = _auth(token);
    if (sess.role === 'ASN') return _err('Akses ditolak.');
    var peg = _rows(CONFIG.SHEETS.PEGAWAI).filter(function (r) {
      return String(r.Status || 'AKTIF').trim().toUpperCase() === 'AKTIF' && (String(r.Nama || '').trim() || String(r.NIP || '').trim());
    });
    var today = _todayStr();
    var data = peg.map(function (p) {
      var lv = _getJenjang(p.Jabatan);
      var at = _cariAtasanDari(peg, p);
      return {
        ID: String(p.ID || ''),
        NIP: String(p.NIP || '').trim(),
        Nama: String(p.Nama || ''),
        Jabatan: String(p.Jabatan || ''),
        UnitKerja: String(p.UnitKerja || ''),
        Jenjang: lv,
        JenjangLabel: _labelJenjang(lv),
        AtasanNIP: at ? String(at.NIP || '').trim() : '',
        AtasanNama: at ? String(at.Nama || '') : '',
        AtasanJabatan: at ? String(at.Jabatan || '') : '',
        AtasanManual: !!_atasanManual(peg, p),
        StatusKhusus: _statusKhususAktifPadaTanggal(p, today),
      };
    });
    data.sort(function (a, b) {
      if (a.Jenjang !== b.Jenjang) return a.Jenjang - b.Jenjang;
      if (a.UnitKerja !== b.UnitKerja) return a.UnitKerja.localeCompare(b.UnitKerja);
      return a.Nama.localeCompare(b.Nama);
    });
    var per = {};
    data.forEach(function (d) {
      per[d.JenjangLabel] = (per[d.JenjangLabel] || 0) + 1;
    });
    return { success: true, data: data, ringkasan: { total: data.length, perJenjang: per } };
  } catch (e) {
    Logger.log('getListJabatan ERROR: ' + e.message);
    return _err('Gagal memuat list jabatan: ' + e.message);
  }
}

// ▓▓ BAGIAN: Keamanan.gs (dulu file terpisah) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
// ══════════════════════════════════════════════════════════════════
// KEAMANAN.GS — v1.0  (file BARU: tambahkan sebagai file baru di proyek Apps Script)
//  1) Hash password v2 = PBKDF2-HMAC-SHA256, garam per pengguna + SALT global sebagai "pepper".
//     Format tersimpan: v2$<iterasi>$<garam>$<hash>. Hash lama (SHA-256 satu SALT) tetap
//     bisa dipakai login, lalu DIUBAH OTOMATIS ke v2 saat login berhasil (tanpa reset massal).
//  2) Batas umur sesi mutlak.
//  3) Cadangan harian ke Drive + pemeriksaan trigger.
//  4) Alat editor: setupKeamanan, tampilkanSaltUntukSalinan, auditAPIFuncs, ujiKecepatanHash.
// ══════════════════════════════════════════════════════════════════

var PW_ITER_MIN = 500;
var PW_ITER_BAWAAN = 1000; // sesuaikan lewat Script Property HASH_ITER setelah menjalankan ujiKecepatanHash()
var SESSION_ABSOLUT_DETIK = 43200; // 12 jam sejak login, tidak bisa diperpanjang oleh aktivitas

function _pwIter() {
  var v = 0;
  try {
    v = parseInt(PropertiesService.getScriptProperties().getProperty('HASH_ITER'), 10);
  } catch (e) {}
  return v >= PW_ITER_MIN && v <= 50000 ? v : PW_ITER_BAWAAN;
}
function _hexDariBytes(bytes) {
  var hex = '';
  for (var i = 0; i < bytes.length; i++) {
    var b = (bytes[i] & 0xff).toString(16);
    hex += (b.length < 2 ? '0' : '') + b;
  }
  return hex;
}
// PBKDF2-HMAC-SHA256, panjang keluaran 32 byte (1 blok). Byte Apps Script bertanda (-128..127),
// operasi XOR tetap benar karena hanya 8 bit terendah yang dipakai (& 0xff saat diubah ke hex).
function _pbkdf2(passwordStr, garamStr, iterasi) {
  var kunci = Utilities.newBlob(passwordStr).getBytes();
  var garam = Utilities.newBlob(garamStr).getBytes().concat([0, 0, 0, 1]);
  var u = Utilities.computeHmacSha256Signature(garam, kunci);
  var t = u.slice();
  for (var i = 1; i < iterasi; i++) {
    u = Utilities.computeHmacSha256Signature(u, kunci);
    for (var j = 0; j < t.length; j++) t[j] = t[j] ^ u[j];
  }
  return _hexDariBytes(t);
}
// Perbandingan waktu-tetap (tidak berhenti di karakter pertama yang beda).
function _samaAman(a, b) {
  a = String(a);
  b = String(b);
  var selisih = a.length ^ b.length;
  var n = Math.max(a.length, b.length);
  for (var i = 0; i < n; i++) selisih |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return selisih === 0;
}
function _pwHashBaru(pw) {
  if (!CONFIG.SALT) throw new Error('Script Property "SALT" belum diisi.');
  var garam = Utilities.getUuid().replace(/-/g, '');
  var it = _pwIter();
  return 'v2$' + it + '$' + garam + '$' + _pbkdf2(String(pw) + CONFIG.SALT, garam, it);
}
function _pwAdalahV2(stored) {
  return /^v2\$\d+\$[0-9a-f]+\$[0-9a-f]{64}$/i.test(String(stored || '').trim());
}
// Cocokkan password dengan hash tersimpan (v2 atau lama).
function _pwCocok(plain, stored) {
  stored = String(stored || '').trim();
  if (!stored) return false;
  if (_pwAdalahV2(stored)) {
    var p = stored.split('$');
    return _samaAman(_pbkdf2(String(plain) + CONFIG.SALT, p[2], parseInt(p[1], 10)), p[3].toLowerCase());
  }
  return _samaAman(_hashPw(String(plain)).toLowerCase(), stored.toLowerCase());
}
// Perlu ditingkatkan? (masih format lama, atau iterasi di bawah standar sekarang)
function _pwPerluUpgrade(stored) {
  stored = String(stored || '').trim();
  if (!_pwAdalahV2(stored)) return true;
  return parseInt(stored.split('$')[1], 10) < _pwIter();
}
// Ubah hash di sheet menjadi v2 SETELAH login berhasil. Aman:
//  - dilewati bila password = password default (supaya penanda "masih default" tetap terbaca),
//  - sel dibaca ulang di dalam kunci, ditulis hanya bila isinya belum berubah
//    (supaya tidak menimpa penggantian password yang terjadi bersamaan).
function _pwUpgradeAman(sheet, baris, kolom1, plain, storedLama) {
  try {
    if (!_pwPerluUpgrade(storedLama)) return;
    var dp = '';
    try {
      dp = _defaultPw() || '';
    } catch (e0) {}
    if (dp && String(plain) === dp) return;
    var hashBaru = _pwHashBaru(plain); // dihitung di luar kunci (lambat), ditulis di dalam kunci (cepat)
    _denganKunci(function () {
      var cell = sheet.getRange(baris, kolom1);
      if (String(cell.getValue()).trim().toLowerCase() === String(storedLama).trim().toLowerCase()) {
        cell.setValue(hashBaru);
      }
    }, 1500); // tunggu singkat: bila antrean padat, upgrade ditunda ke login berikutnya (tidak menahan absen)
  } catch (e) {
    Logger.log('_pwUpgradeAman dilewati: ' + e.message);
  }
}
// Simpan password pilihan pengguna: format v2, KECUALI password itu sama dengan password default
// (tetap format lama supaya penanda "masih password awal" di menu admin tetap terbaca).
function _pwHashSimpan(pw) {
  var dp = '';
  try {
    dp = _defaultPw() || '';
  } catch (e) {}
  if (dp && String(pw) === dp) return _hashPw(pw);
  return _pwHashBaru(pw);
}
// Password acak (default 12 karakter, selalu memuat huruf besar, kecil, angka, simbol).
function _passwordAcak(panjang) {
  panjang = panjang || 12;
  var abjadB = 'ABCDEFGHJKLMNPQRSTUVWXYZ',
    abjadK = 'abcdefghijkmnpqrstuvwxyz',
    angka = '23456789',
    simbol = '#$%&*+=?@';
  var semua = abjadB + abjadK + angka + simbol;
  var rnd = function (s) {
    var u = Utilities.getUuid().replace(/-/g, '');
    return s.charAt(parseInt(u.substr(0, 8), 16) % s.length);
  };
  var out = [rnd(abjadB), rnd(abjadK), rnd(angka), rnd(simbol)];
  while (out.length < panjang) out.push(rnd(semua));
  for (var i = out.length - 1; i > 0; i--) {
    var j = parseInt(Utilities.getUuid().replace(/-/g, '').substr(0, 8), 16) % (i + 1);
    var tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out.join('');
}

// ── SESI ───────────────────────────────────────────────────────────
// true bila sesi masih dalam batas umur mutlak (aktivitas tidak memperpanjang batas ini).
function _sesiMasihBerlaku(s) {
  var umur = (new Date().getTime() - (s && s.loginAt ? s.loginAt : 0)) / 1000;
  return umur <= SESSION_ABSOLUT_DETIK;
}

// ── ALAT EDITOR (jalankan manual dari editor Apps Script) ──────────
// Ukur waktu hash. Pilih HASH_ITER yang membuat satu login < ~1 detik, lalu simpan di Script Properties.
function ujiKecepatanHash() {
  var uji = [500, 1000, 2000, 4000];
  uji.forEach(function (it) {
    var t0 = new Date().getTime();
    _pbkdf2('uji-kecepatan' + (CONFIG.SALT || 'x'), 'garamuji', it);
    Logger.log('Iterasi ' + it + ': ' + (new Date().getTime() - t0) + ' ms');
  });
  Logger.log('Setelah memilih angka, tambah Script Property HASH_ITER = <angka>. Saat ini dipakai: ' + _pwIter());
}
// Cek kelengkapan pengamanan. Tidak mengubah data.
function setupKeamanan() {
  var L = [];
  var sp = PropertiesService.getScriptProperties();
  ['SPREADSHEET_ID', 'FOLDER_ID', 'SALT'].forEach(function (k) {
    L.push((String(sp.getProperty(k) || '').trim() ? '✅ ' : '❌ BELUM ADA: ') + 'Script Property ' + k);
  });
  L.push(String(sp.getProperty('DEFAULT_PASSWORD') || '').trim() ? '✅ DEFAULT_PASSWORD terisi' : 'ℹ️ DEFAULT_PASSWORD kosong (diisi admin lewat menu Password Default ASN)');
  L.push('Iterasi hash saat ini: ' + _pwIter() + (sp.getProperty('HASH_ITER') ? '' : ' (bawaan; jalankan ujiKecepatanHash lalu atur HASH_ITER)'));
  var adaBackup = ScriptApp.getProjectTriggers().some(function (t) {
    var h = t.getHandlerFunction();
    return h === 'triggerCadanganHarian' || h === 'triggerBackupBulanan';
  });
  L.push(adaBackup ? '✅ Trigger cadangan terpasang' : '❌ Trigger cadangan TIDAK ada: jalankan setupCadanganHarian()');
  var harian = ScriptApp.getProjectTriggers().some(function (t) {
    return t.getHandlerFunction() === 'triggerCadanganHarian';
  });
  L.push(harian ? '✅ Cadangan HARIAN aktif' : '⚠️ Cadangan masih bulanan saja: jalankan setupCadanganHarian() untuk harian');
  L.push('Manual (di luar kode): aktifkan verifikasi 2 langkah di akun Google pemilik proyek; repo GitHub private; simpan salinan SALT (tampilkanSaltUntukSalinan) di pengelola kata sandi, BUKAN di Google.');
  Logger.log(L.join('\n'));
  return L;
}
// Tampilkan SALT SEKALI di log editor supaya bisa disalin ke tempat aman di luar Google.
// Hapus log eksekusi bila perlu. Jangan dibagikan: siapa pun yang memegang SALT + sheet bisa menebak password.
function tampilkanSaltUntukSalinan() {
  var s = PropertiesService.getScriptProperties().getProperty('SALT');
  if (!s) throw new Error('SALT belum ada.');
  Logger.log('SALT (salin ke pengelola kata sandi, lalu jangan simpan di Google Drive/Docs):\n' + s);
}
// Audit pagar API_FUNCS: tampilkan fungsi yang (a) tidak memanggil pemeriksaan sesi dan
// (b) memanggil pemeriksaan sesi tetapi tidak terlihat memeriksa peran. Heuristik teks;
// hasilnya DAFTAR TINJAUAN, bukan vonis. Jalankan dari editor.
function auditAPIFuncs() {
  var peta = _apiMap();
  var tanpaSesi = [],
    tanpaPeran = [];
  Object.keys(peta).forEach(function (nama) {
    var src = String(peta[nama]);
    var sesi = /_auth\(|_imporCekAdmin\(|_wajibAdmin\(|_pemdaAuth\(|_picAuth\(|_devAuth\(|_prfWajibAdmin\(/.test(src);
    var peran = /ADMIN|PIMPINAN|_pemdaAuth\(|_picAuth\(|_devAuth\(|_wajibAdmin\(|_imporCekAdmin\(|_prfWajibAdmin\(/.test(src);
    var tulis = /appendRow|setValue|deleteRow|createFile|setTrashed|setProperty/.test(src);
    if (!sesi) tanpaSesi.push(nama);
    else if (!peran) tanpaPeran.push(nama + (tulis ? '  [MENULIS]' : ''));
  });
  Logger.log('TANPA pemeriksaan sesi (harus memang publik/login):\n' + tanpaSesi.join('\n') + '\n\nBER-SESI tapi TANPA pemeriksaan peran (yang [MENULIS] diprioritaskan):\n' + tanpaPeran.join('\n'));
  return { tanpaSesi: tanpaSesi, tanpaPeran: tanpaPeran };
}

// ── CADANGAN HARIAN ────────────────────────────────────────────────
// Jenis 'HARIAN' disimpan 14 terakhir (rolling), terpisah dari cadangan bulanan 'OTOMATIS' (12 terakhir).
var BACKUP_SIMPAN_HARIAN = 14;
function _triggerCadanganHarianOPD() {
  try {
    var b = buatBackup({ jenis: 'HARIAN', salinan: false });
    _log('SYSTEM', 'BACKUP_HARIAN', b.nama + ' (' + b.totalBaris + ' baris)');
  } catch (e) {
    Logger.log('triggerCadanganHarian ERROR: ' + e.message);
    try {
      _log('SYSTEM', 'BACKUP_HARIAN_GAGAL', e.message);
    } catch (e2) {}
  }
}
function triggerCadanganHarian() {
  _jalankanUntukSemuaOPD('BACKUPH', 'lanjutCadanganHarian', _triggerCadanganHarianOPD);
}
function lanjutCadanganHarian() {
  triggerCadanganHarian();
}
function setupCadanganHarian() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var h = t.getHandlerFunction();
    if (h === 'triggerCadanganHarian' || h === 'lanjutCadanganHarian') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('triggerCadanganHarian').timeBased().everyDays(1).atHour(3).create();
  var msg = '✅ Cadangan harian terpasang (sekitar 03:00, simpan ' + BACKUP_SIMPAN_HARIAN + ' terakhir). Cadangan bulanan lama tidak diubah.';
  Logger.log(msg);
  return msg;
}

// ▓▓ BAGIAN: Kunci.gs (dulu file terpisah) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
// ══════════════════════════════════════════════════════════════════
// KUNCI.GS — v1.0  (file BARU: tambahkan sebagai file baru di proyek Apps Script)
// Tujuan: mencegah data saling menimpa.
//  1) _kunciSkrip()   : pengganti LockService.getScriptLock() yang AMAN BERTINGKAT.
//                       Semua pemanggilan lama diganti ke fungsi ini, jadi kunci lama
//                       dan pembantu baru memakai SATU penghitung kedalaman yang sama.
//  2) _denganKunci()  : jalankan fungsi di dalam kunci (boleh bersarang).
//  3) _idBerikut()    : ID berurutan yang tidak kembar (juga dalam satu batch).
//  4) _cariApelHariIni(): cek "sudah absen?" cepat tanpa membaca seluruh sheet.
//  5) _rekapUbah()    : ubah rekap (tambah/kurang) sekali baca, sekali tulis, di dalam kunci.
// ══════════════════════════════════════════════════════════════════
var _KUNCI = { dalam: 0, nyata: null };
// Fungsi API tulis yang dijalankan di dalam kunci oleh pintu masuk (_handleApiRequest).
// Yang TIDAK ada di sini sudah punya kunci sendiri (simpanKonfigurasi, importPegawaiBatch, pulihkan*,
// jalankanMigrasiWeb, daftarPerangkat, resetPerangkatPegawai, opdAktifkan, pemdaTambahOPD, Suket*)
// atau memakai kunci bagian-kritis di dalam fungsinya (submitAbsenMandiri, simpanFotoApel).
var API_TULIS_TERKUNCI = [
  'tambahPegawai', 'updatePegawai', 'verifikasiPegawai', 'deletePegawai', 'setStatusKhususPegawai',
  'updateApelEntry', 'deleteApelByTanggalNIP', 'deleteApelBatch', 'generateRekapBulanan',
  'simpanBatchApelPagi', 'simpanBatchApelSore', 'simpanStatusApelAdmin',
  'registerUser', 'updateUser', 'deleteUser', 'buatAkunASN', 'buatAkunASNBatch',
  'gantiPasswordSaya', 'setPasswordDefaultASN', 'resetPasswordKeAwal',
  'pemdaTambahAdminOPD', 'pemdaUbahAdminOPD', 'pemdaUpdateOPD', 'pemdaTambahUser', 'pemdaUbahUser',
  'pemdaGantiPasswordSaya', 'pemdaHapusOPD', 'pemdaTambahPIC', 'pemdaUbahPIC',
  'picGantiPasswordSaya', 'devGantiPasswordSaya', 'pemdaResetPasswordASN',
  'mutasiAjukan', 'mutasiTolak', 'mutasiBatalkan', 'mutasiTerima', 'mutasiBangunIndeks', // v10.0 mutasi
];
var _ID_MEMO = {};
// Objek yang meniru antarmuka Lock (waitLock/tryLock/releaseLock/hasLock).
// Kunci asli hanya diambil oleh pemanggil PALING LUAR; yang di dalam cuma menaikkan hitungan.
function _kunciSkrip() {
  var dipegang = false;
  var self = {
    waitLock: function (ms) {
      if (_KUNCI.dalam === 0) {
        var l = LockService.getScriptLock();
        l.waitLock(ms || 20000); // melempar error bila waktu habis, sama seperti aslinya
        _KUNCI.nyata = l;
      }
      _KUNCI.dalam++;
      dipegang = true;
    },
    tryLock: function (ms) {
      try {
        self.waitLock(ms);
        return true;
      } catch (e) {
        return false;
      }
    },
    hasLock: function () {
      return dipegang;
    },
    releaseLock: function () {
      if (!dipegang) return; // aman dipanggil dua kali
      dipegang = false;
      _KUNCI.dalam--;
      if (_KUNCI.dalam <= 0) {
        _KUNCI.dalam = 0;
        try {
          if (_KUNCI.nyata) _KUNCI.nyata.releaseLock();
        } catch (e) {}
        _KUNCI.nyata = null;
      }
    },
  };
  return self;
}
// Jalankan fn di dalam kunci. Bersarang aman. Mengembalikan nilai fn.
function _denganKunci(fn, tungguMs) {
  var k = _kunciSkrip();
  try {
    k.waitLock(tungguMs || 20000);
  } catch (e) {
    throw new Error('Sistem sedang sibuk, coba lagi sebentar.');
  }
  try {
    return fn();
  } finally {
    k.releaseLock();
  }
}
// ── ID berurutan: PREFIX + angka (mis. AP-00123).
// Aturan: angka berikut = MAKS(angka terbesar di sheet, angka terakhir yang sudah dibagikan di eksekusi ini) + 1.
//  - 300 baris dalam satu batch (belum ditulis) tetap mendapat ID berbeda;
//  - ID yang dibagikan sebelum penulisan tidak bertabrakan dengan baris yang ditulis proses lain;
//  - sheet hanya dibaca ulang bila jumlah barisnya berubah, dan yang dibaca hanya ID_JENDELA baris terakhir
//    (ID bertambah berurutan, jadi nilai terbesar ada di ujung). Bila sheet pernah diurutkan ulang
//    secara manual sehingga ID terbesar tidak di ujung, nomor bisa berulang; jalankan _idPeriksaSheet().
var ID_JENDELA = 3000;
function _escRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function _idBerikut(sheetName, prefix, panjang) {
  var memoKey = _ss().getId() + '|' + sheetName + '|' + prefix;
  var sheet = _getSheet(sheetName);
  var lr = sheet.getLastRow();
  var m = _ID_MEMO[memoKey];
  if (m === undefined || m.lastRow !== lr) {
    var maxNum = 0;
    if (lr >= 2) {
      var mulai = Math.max(2, lr - ID_JENDELA + 1);
      var ids = sheet.getRange(mulai, 1, lr - mulai + 1, 1).getValues();
      var re = new RegExp('^' + _escRegex(prefix) + '(\\d+)$', 'i');
      for (var i = 0; i < ids.length; i++) {
        var mm = String(ids[i][0] || '').trim().match(re);
        if (mm) {
          var num = parseInt(mm[1], 10);
          if (num > maxNum) maxNum = num;
        }
      }
    }
    m = { last: Math.max(maxNum, m ? m.last : 0), lastRow: lr };
    _ID_MEMO[memoKey] = m;
  }
  m.last++;
  var s = String(m.last);
  while (s.length < (panjang || 5)) s = '0' + s;
  return prefix + s;
}
// Alat editor: periksa apakah ada ID kembar di sheet apel/rekap (jalankan sesekali).
function _idPeriksaSheet() {
  var hasil = {};
  [CONFIG.SHEETS.APEL_PAGI, CONFIG.SHEETS.APEL_SORE, CONFIG.SHEETS.REKAPITULASI, CONFIG.SHEETS.PEGAWAI].forEach(function (nm) {
    var sh = _getSheet(nm), lr = sh.getLastRow(), seen = {}, dup = 0;
    if (lr >= 2) sh.getRange(2, 1, lr - 1, 1).getValues().forEach(function (r) {
      var v = String(r[0] || '').trim();
      if (!v) return;
      if (seen[v]) dup++;
      seen[v] = true;
    });
    hasil[nm] = dup + ' ID kembar';
  });
  Logger.log(JSON.stringify(hasil));
  return hasil;
}
// ── Cari baris apel milik NIP pada tanggal tertentu TANPA membaca seluruh sheet.
// Memakai TextFinder pada kolom NIP, lalu membaca hanya baris yang cocok.
// Mengembalikan {rowIndex, obj} atau null. Cadangan: pembacaan penuh bila TextFinder gagal.
function _cariApelHariIni(sheetName, nip, tanggalNorm) {
  var sheet = _getSheet(sheetName);
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  var lastCol = sheet.getLastColumn();
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) {
    return String(h).trim();
  });
  var iNip = headers.indexOf('NIP');
  var iTgl = headers.indexOf('Tanggal');
  if (iNip < 0 || iTgl < 0) return null;
  var target = String(nip).trim();
  var barisKandidat = [];
  try {
    var hits = sheet
      .getRange(2, iNip + 1, lastRow - 1, 1)
      .createTextFinder(target)
      .matchEntireCell(true)
      .matchCase(true)
      .findAll();
    for (var h = 0; h < hits.length; h++) barisKandidat.push(hits[h].getRow());
  } catch (eTf) {
    barisKandidat = null; // jatuh ke pembacaan penuh
  }
  if (barisKandidat === null) {
    var all = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
    for (var a = 0; a < all.length; a++) {
      if (String(all[a][iNip] || '').trim() === target && _normalizeTanggalSafe(all[a][iTgl]) === tanggalNorm) {
        return _barisApelObj(headers, all[a], a + 2);
      }
    }
    return null;
  }
  for (var k = 0; k < barisKandidat.length; k++) {
    var rowVals = sheet.getRange(barisKandidat[k], 1, 1, lastCol).getValues()[0];
    if (String(rowVals[iNip] || '').trim() === target && _normalizeTanggalSafe(rowVals[iTgl]) === tanggalNorm) {
      return _barisApelObj(headers, rowVals, barisKandidat[k]);
    }
  }
  return null;
}
function _barisApelObj(headers, vals, rowIndex) {
  var obj = {};
  for (var i = 0; i < headers.length; i++) obj[headers[i]] = vals[i];
  return { rowIndex: rowIndex, headers: headers, values: vals, obj: obj };
}
// ── Ubah rekap secara massal. entries = [{nip,nama,unitKerja,jabatan,tanggal,jenis,delta}]
// jenis = kode rekap (HADIR/ALPHA/SAKIT/IZIN/DL/CUTI/WFH), delta = +1 atau -1.
// Dibaca ulang DI DALAM kunci, jadi nomor baris selalu segar (tidak salah baris
// walau admin baru saja menghapus baris), dan baris rekap baru tidak ganda.
function _rekapUbah(entries) {
  if (!entries || !entries.length) return;
  _denganKunci(function () {
    var RC = CONFIG.REKAP_COL;
    var colMap = { HADIR: RC.HADIR, ALPHA: RC.ALPHA, SAKIT: RC.SAKIT, IZIN: RC.IZIN, DL: RC.DL, CUTI: RC.CUTI, WFH: RC.WFH };
    var sheet = _getSheet(CONFIG.SHEETS.REKAPITULASI);
    var lastRow = sheet.getLastRow();
    var lebar = RC.UPDATED + 1;
    var kolSheet = sheet.getLastColumn();
    if (kolSheet < lebar) throw new Error('Sheet Rekapitulasi kurang kolom (butuh ' + lebar + ', ada ' + kolSheet + ')');
    var vals = lastRow >= 2 ? sheet.getRange(2, 1, lastRow - 1, kolSheet).getValues() : [];
    var indeks = {};
    for (var i = 0; i < vals.length; i++) {
      var kunci = String(vals[i][RC.NIP]).trim() + '|' + parseInt(vals[i][RC.BULAN], 10) + '|' + parseInt(vals[i][RC.TAHUN], 10);
      if (indeks[kunci] === undefined) indeks[kunci] = i; // baris pertama yang berlaku
    }
    var kotor = {};
    var baru = [];
    var stempel = _nowStr();
    entries.forEach(function (en) {
      var col0 = colMap[en.jenis];
      if (col0 === undefined) return;
      var parts = _normalizeTanggal(en.tanggal).split('/');
      if (parts.length < 3) return;
      var bln = parseInt(parts[1], 10);
      var thn = parseInt(parts[2], 10);
      var nip = String(en.nip).trim();
      var kunci = nip + '|' + bln + '|' + thn;
      var d = en.delta || 1;
      var baris;
      if (indeks[kunci] === undefined) {
        if (d < 0) return; // tidak ada yang dikurangi
        baris = [];
        for (var c = 0; c < kolSheet; c++) baris.push(c >= RC.HADIR && c <= RC.WFH ? 0 : '');
        baris[RC.ID] = _idBerikut(CONFIG.SHEETS.REKAPITULASI, 'RK-', 5);
        baris[RC.BULAN] = bln;
        baris[RC.TAHUN] = thn;
        baris[RC.NIP] = nip;
        baris[RC.NAMA] = en.nama || '';
        baris[RC.UNIT] = en.unitKerja || '';
        baris[RC.JABATAN] = en.jabatan || '';
        vals.push(baris);
        indeks[kunci] = vals.length - 1;
        baru.push(vals.length - 1);
      } else {
        baris = vals[indeks[kunci]];
        kotor[indeks[kunci]] = true;
      }
      var set = function (col, selisih) {
        baris[col] = Math.max(0, (parseInt(baris[col], 10) || 0) + selisih);
      };
      set(col0, d);
      if (col0 === RC.WFH) set(RC.HADIR, d); // TotalHadir sudah mencakup WFH (konvensi v9.10)
      baris[RC.UPDATED] = stempel;
    });
    // Tulis: baris lama satu per satu (hanya kolom ID..UPDATED), baris baru sekaligus.
    var barisBaruSet = {};
    baru.forEach(function (ix) {
      barisBaruSet[ix] = true;
    });
    Object.keys(kotor).forEach(function (ix) {
      if (barisBaruSet[ix]) return;
      var r = vals[ix];
      sheet.getRange(parseInt(ix, 10) + 2, RC.HADIR + 1, 1, RC.UPDATED - RC.HADIR + 1).setValues([r.slice(RC.HADIR, RC.UPDATED + 1)]);
    });
    if (baru.length) {
      var blok = baru.map(function (ix) {
        return vals[ix].slice(0, kolSheet);
      });
      sheet.getRange(sheet.getLastRow() + 1, 1, blok.length, blok[0].length).setValues(blok);
    }
    SpreadsheetApp.flush();
  }, 30000);
}
// Pembungkus kompatibel dengan _rekap() lama (dipakai banyak tempat).
function _rekap(nip, nama, unitKerja, jabatan, tanggal, jenis) {
  try {
    _rekapUbah([{ nip: nip, nama: nama, unitKerja: unitKerja, jabatan: jabatan, tanggal: tanggal, jenis: jenis, delta: 1 }]);
  } catch (e) {
    // Perilaku lama dipertahankan (tidak menggagalkan absen yang sudah tercatat), tetapi
    // sekarang kegagalan dicatat ke sheet Log supaya admin bisa menjalankan generateRekapBulanan.
    Logger.log('_rekap error: ' + e.message);
    try {
      _log('SYSTEM', 'REKAP_GAGAL', String(nip) + ' ' + String(tanggal) + ' ' + String(jenis) + ': ' + e.message);
    } catch (e2) {}
  }
}
// Pintu masuk: ASN biasa hanya boleh mengantre kunci untuk fungsi yang memang boleh ia panggil
// (ganti password sendiri / ubah profil sendiri). Selebihnya dibiarkan jalan tanpa kunci dan
// ditolak cepat oleh pemeriksaan peran di dalam fungsinya, sehingga tidak bisa menahan antrean.
var API_ASN_BOLEH_KUNCI = ['gantiPasswordSaya', 'updateUser'];
function _perluKunciDispatcher(fn, token) {
  try {
    var raw = _sessionCache().get('SESS_' + token);
    if (!raw) return false; // tanpa sesi: akan gagal di _auth, tidak perlu antre
    var s = JSON.parse(raw);
    if (String(s.role).toUpperCase() === 'ASN' && API_ASN_BOLEH_KUNCI.indexOf(fn) < 0) return false;
    return true;
  } catch (e) {
    return true;
  }
}

// ▓▓ BAGIAN: Pemda.gs (dulu file terpisah) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
// ══════════════════════════════════════════════════════════════════
// MODUL v9.18 — MULTI-OPD / SKALA PEMDA (APEL ASN Kabupaten Muna Barat)
// v9.2 (perbaikan & tambahan dari v9.1):
//   + Alur AKTIVASI OPD: Pemda membuat OPD + Admin OPD (status MENUNGGU) -> Admin OPD login,
//     mengatur OPD-nya, lalu menekan "Aktifkan OPD" (opdAktifkan). ASN baru bisa login setelah AKTIF.
//   + Detail absensi per pegawai setiap OPD langsung dari dasbor Pemda (pemdaGetDetailOPD), tanpa
//     perlu "masuk sebagai admin OPD".
//   + FIX: Admin Pemda kini tetap bisa melihat/mereset admin OPD yang NONAKTIF/MENUNGGU.
//   + FIX: pasangSemua() / buatAdminPemdaMubar() tidak lagi mereset password Admin Pemda setiap dijalankan,
//          dan password awal tidak lagi tertanam di kode.
//   + FIX: urutan OPD pada sinkron ringkasan (sebelumnya terurut salah karena membandingkan teks tanggal),
//          kunci tanggal dinormalisasi, dan sinkron diberi kunci (LockService) agar tidak menggandakan baris.
//   + FIX: bila pembuatan OPD gagal di tengah jalan, spreadsheet & folder yatim ikut dibuang.
// File BARU: tambahkan sebagai file script baru bernama "Pemda" di proyek Apps Script
// (Editor > tanda + di samping "Files" > Script > beri nama Pemda).
// ──────────────────────────────────────────────────────────────────
// ARSITEKTUR
//   • 1 spreadsheet INDUK PEMDA (Script Property PEMDA_SPREADSHEET_ID) berisi:
//       OPD              : daftar instansi (kode, nama, ID spreadsheet & folder foto, status)
//       PemdaUsers       : akun Admin Pemda
//       RingkasanHarian  : ringkasan kehadiran semua OPD per tanggal (dibaca dasbor Pemda)
//       PemdaLog         : jejak aktivitas Admin Pemda
//   • SETIAP OPD punya spreadsheet + folder foto SENDIRI (skema sama persis dengan
//     sistem lama). Data antar-OPD terpisah total, jadi satu OPD tidak mungkin
//     membaca/menimpa data OPD lain, dan satu spreadsheet tidak membengkak.
//   • Konteks OPD ditentukan SERVER dari sesi login (bukan dari kiriman browser),
//     sehingga seluruh fungsi lama (_ss, _rows, _getSheet, ...) otomatis bekerja
//     pada spreadsheet OPD milik pengguna yang sedang login.
//
// PERAN
//   ADMIN_PEMDA : kelola OPD & akun admin OPD, lihat semua OPD, masuk sebagai admin OPD
//   ADMIN       : admin satu OPD (dibuatkan Admin Pemda), kelola pegawai/ASN OPD-nya
//   ASN         : pegawai, absen mandiri (seperti sebelumnya)
//   PIC         : (v9.11) Tim Koordinator Pengawasan Absen, HANYA MELIHAT OPD yang diawasi (lihat Pic.gs)
//
// PASANG: jalankan setupPemda() SEKALI dari editor Apps Script (lihat PANDUAN-MIGRASI).
// Selama setupPemda() belum dijalankan, sistem tetap berjalan seperti versi lama (1 OPD).
// ══════════════════════════════════════════════════════════════════
var PEMDA = {
  ROLE: 'ADMIN_PEMDA',
  KODE_LOGIN: 'PEMDA',
  NAMA: 'Pemerintah Kabupaten Muna Barat',
  // OPD lama (spreadsheet yang sudah dipakai sekarang) didaftarkan otomatis oleh setupPemda()
  OPD_LAMA: { kode: 'OPDUJI', nama: 'OPD Uji Coba', singkat: 'Uji Coba' },
  SHEETS: { OPD: 'OPD', USERS: 'PemdaUsers', RINGKASAN: 'RingkasanHarian', LOG: 'PemdaLog', KREDENSIAL: 'KredensialOPD', PIC: 'PemdaPIC' },
  HEADERS: {
    OPD: ['KodeOPD', 'NamaOPD', 'NamaSingkat', 'SpreadsheetID', 'FolderID', 'Status', 'AdminUtama', 'CreatedAt', 'UpdatedAt'],
    USERS: ['ID', 'Username', 'PasswordHash', 'Nama', 'Role', 'Status', 'CreatedAt', 'LastLogin'],
    RINGKASAN: ['KodeOPD', 'Tanggal', 'TotalPegawai',
      'PagiHadir', 'PagiWFH', 'PagiSakit', 'PagiIzin', 'PagiDL', 'PagiCuti', 'PagiAlpha',
      'SoreHadir', 'SoreWFH', 'SoreSakit', 'SoreIzin', 'SoreDL', 'SoreCuti', 'SoreAlpha',
      'FotoPagi', 'FotoSore', 'LiburAtauWeekend', 'UpdatedAt'],
    LOG: ['ID', 'Timestamp', 'User', 'Aksi', 'Detail'],
    // v9.1: salinan password admin OPD (TERENKRIPSI) supaya Admin Pemda bisa melihatnya kembali
    KREDENSIAL: ['KodeOPD', 'Username', 'PasswordEnc', 'UpdatedAt', 'UpdatedBy'],
    // v9.11: akun PIC (Tim Koordinator Pengawasan Absen) + OPD yang diawasi (kode dipisah koma)
    PIC: ['ID', 'Username', 'PasswordHash', 'Nama', 'Status', 'OPDDiawasi', 'CreatedAt', 'LastLogin']
  }
};
// ── Status tenant (OPD aktif pada eksekusi ini) ─────────────────────
var _TENANT = null;          // { kode, nama, singkat, ssId, folderId, legacy }
var _WEB_MODE = false;       // true bila dipanggil dari web app (doGet/doPost): TIDAK boleh jatuh ke OPD cadangan
var _multiFlag = null;
var _ssCacheId = null;
var _masterCache = null;
var _TENANT_PROP_KEYS = { SHEETS_READY: 1, SCHEMA_VERSION: 1, SCHEMA_GAGAL_AT: 1, LAST_BACKUP: 1 };
function _isMulti() {
  if (_multiFlag === null) { _multiFlag = !!String(_prop('PEMDA_SPREADSHEET_ID') || '').trim(); }
  return _multiFlag;
}
function _tenantKode() { return _TENANT ? _TENANT.kode : ''; }
function _tenantNama() { return _TENANT ? _TENANT.nama : ''; }
function _tenantSsId() { return _TENANT ? _TENANT.ssId : SPREADSHEET_ID; }
function _tenantFolderId() { return _TENANT ? _TENANT.folderId : FOLDER_ID; }
// OPD "baru" = OPD selain OPD lama; dipakai agar nilai bawaan tidak membawa data Dinas Transnaker.
function _tenantBaru() { return _isMulti() && !!_TENANT && !_TENANT.legacy; }
// Properti skrip yang harus terpisah per OPD (flag migrasi, backup terakhir) diberi akhiran kode OPD.
// OPD lama memakai nama properti LAMA (tanpa akhiran) agar tidak memicu migrasi ulang.
function _tprops() {
  var sp = PropertiesService.getScriptProperties();
  var suf = _tenantBaru() ? ('__' + _TENANT.kode) : '';
  function k(key) { return (suf && _TENANT_PROP_KEYS[key]) ? key + suf : key; }
  return {
    getProperty: function (key) { return sp.getProperty(k(key)); },
    setProperty: function (key, val) { return sp.setProperty(k(key), val); },
    deleteProperty: function (key) { return sp.deleteProperty(k(key)); }
  };
}
// Password awal akun ASN: boleh diatur per OPD (disimpan di Config OPD), cadangannya Script Property global.
function _defaultPw() {
  if (_isMulti() && _TENANT) {
    var v = '';
    try { v = _getCfgVal('DEFAULT_PASSWORD', ''); } catch (e) {}
    if (v) return v;
  }
  return _prop('DEFAULT_PASSWORD');
}
function _defaultPwWajib() {
  var v = _defaultPw();
  if (!v) { throw new Error('Password default belum diisi (Manajemen User > Password Default ASN).'); }
  return v;
}
function _cfgUpsert(key, val) {
  var sh = _getSheet(CONFIG.SHEETS.CONFIG);
  var lr = sh.getLastRow();
  if (lr > 1) {
    var v = sh.getRange(2, 1, lr - 1, 1).getValues();
    for (var i = 0; i < v.length; i++) {
      if (String(v[i][0]).trim() === key) {
        sh.getRange(i + 2, 2).setNumberFormat('@');
        sh.getRange(i + 2, 2, 1, 2).setValues([[String(val), _nowStr()]]);
        return;
      }
    }
  }
  sh.appendRow([key, String(val), _nowStr()]);
  sh.getRange(sh.getLastRow(), 2).setNumberFormat('@');
}
// Nilai bawaan Config untuk OPD baru (tidak membawa nama/alamat Dinas Transnaker).
function _defaultInstansi() {
  if (_tenantBaru()) {
    var n = String(_TENANT.nama || '').toUpperCase();
    return { nama: 'PEMERINTAH KABUPATEN MUNA BARAT', dinas: n, alamat: '', lokasi: _TENANT.nama || '' };
  }
  return { nama: 'PEMERINTAH KABUPATEN MUNA BARAT', dinas: 'DINAS TRANSMIGRASI DAN TENAGA KERJA',
    alamat: 'Jl. Komp. Perkantoran Lawa', lokasi: 'Kantor Dinas Transmigrasi dan Tenaga Kerja' };
}
// ── Spreadsheet induk ───────────────────────────────────────────────
function _master() {
  if (!_masterCache) { _masterCache = SpreadsheetApp.openById(_propWajib('PEMDA_SPREADSHEET_ID')); }
  return _masterCache;
}
function _mSheet(nama) {
  var s = _master().getSheetByName(nama);
  if (!s) { _pemdaEnsureSheets(); s = _master().getSheetByName(nama); }
  if (!s) throw new Error('Sheet induk "' + nama + '" tidak ditemukan. Jalankan setupPemda().');
  return s;
}
function _mRows(nama) {
  var sh = _mSheet(nama), lr = sh.getLastRow(), lc = sh.getLastColumn();
  if (lr < 2 || lc < 1) return [];
  var v = sh.getRange(1, 1, lr, lc).getValues(), h = v[0].map(function (x) { return String(x).trim(); });
  var out = [];
  for (var i = 1; i < v.length; i++) {
    var any = false, o = {};
    for (var j = 0; j < h.length; j++) {
      var x = v[i][j];
      if (x !== '' && x !== null && x !== undefined) any = true;
      if (h[j]) o[h[j]] = (x === null || x === undefined) ? '' : (x instanceof Date ? Utilities.formatDate(x, CONFIG.TIMEZONE, 'dd/MM/yyyy') : String(x));
    }
    if (any) { o._row = i + 1; out.push(o); }
  }
  return out;
}
function _pemdaEnsureSheets() {
  var ss = _master(), keys = Object.keys(PEMDA.SHEETS);
  keys.forEach(function (k) {
    var nama = PEMDA.SHEETS[k], sh = ss.getSheetByName(nama);
    if (!sh) {
      sh = ss.insertSheet(nama);
      var h = PEMDA.HEADERS[k];
      sh.getRange(1, 1, 1, h.length).setValues([h]).setBackground('#0B1628').setFontColor('#F59E0B').setFontWeight('bold');
      sh.setFrozenRows(1);
    }
  });
  // sheet bawaan kosong
  var s1 = ss.getSheetByName('Sheet1');
  if (s1 && ss.getSheets().length > 1 && s1.getLastRow() === 0) { try { ss.deleteSheet(s1); } catch (e) {} }
  // Tanggal & ID selalu teks agar Sheets tidak mengubah format
  try {
    var sr = ss.getSheetByName(PEMDA.SHEETS.RINGKASAN);
    if (sr) sr.getRange('B:B').setNumberFormat('@');
    var so = ss.getSheetByName(PEMDA.SHEETS.OPD);
    if (so) so.getRange('A:E').setNumberFormat('@');
    var sk = ss.getSheetByName(PEMDA.SHEETS.KREDENSIAL);
    if (sk) sk.getRange('A:E').setNumberFormat('@');
  } catch (e2) {}
}
function _pemdaLog(user, aksi, detail) {
  try {
    _mSheet(PEMDA.SHEETS.LOG).appendRow([_genID(), _nowStr(), user || 'SYSTEM', aksi || '', String(detail || '').substring(0, 500)]);
  } catch (e) {}
}
// ── Registri OPD ────────────────────────────────────────────────────
function _opdFromRow(r) {
  return {
    kode: String(r.KodeOPD || '').trim().toUpperCase(), nama: String(r.NamaOPD || '').trim(),
    singkat: String(r.NamaSingkat || '').trim(), ssId: String(r.SpreadsheetID || '').trim(),
    folderId: String(r.FolderID || '').trim(), status: String(r.Status || 'AKTIF').trim().toUpperCase(),
    adminUtama: String(r.AdminUtama || '').trim(), createdAt: r.CreatedAt || '', updatedAt: r.UpdatedAt || '', _row: r._row
  };
}
function _opdSemua() { return _mRows(PEMDA.SHEETS.OPD).map(_opdFromRow).filter(function (o) { return o.kode; }); }
function _opdAktifList() { return _opdSemua().filter(function (o) { return o.status === 'AKTIF'; }); }
function _opdBersihCache(kode) {
  try {
    var c = CacheService.getScriptCache(), keys = ['OPDLIST'];
    if (kode) keys.push('OPDINFO_' + kode);
    c.removeAll(keys);
  } catch (e) {}
}
function _opdInfo(kode) {
  kode = String(kode || '').trim().toUpperCase();
  if (!kode) return null;
  var c = CacheService.getScriptCache(), raw = c.get('OPDINFO_' + kode);
  if (raw) { try { return JSON.parse(raw); } catch (e) {} }
  var hit = null, all = _opdSemua();
  for (var i = 0; i < all.length; i++) { if (all[i].kode === kode) { hit = all[i]; break; } }
  if (!hit) return null;
  try { c.put('OPDINFO_' + kode, JSON.stringify(hit), 600); } catch (e2) {}
  return hit;
}
// mode: (kosong) = hanya OPD AKTIF | 'MENUNGGU' = OPD AKTIF atau MENUNGGU aktivasi (khusus Admin OPD / Admin Pemda)
//       | 'SEMUA' = status apa pun (khusus fungsi kelola milik Admin Pemda)
function _setTenant(kode, mode) {
  kode = String(kode || '').trim().toUpperCase();
  var info = _opdInfo(kode);
  if (!info) throw new Error('Instansi/OPD tidak ditemukan');
  if (mode !== 'SEMUA' && info.status !== 'AKTIF') {
    if (info.status === 'MENUNGGU') {
      if (mode !== 'MENUNGGU') throw new Error('OPD ini belum diaktifkan oleh Admin OPD-nya. Hubungi Admin OPD instansi Anda.');
    } else {
      throw new Error('Instansi/OPD ini sedang dinonaktifkan. Hubungi Admin Pemda.');
    }
  }
  if (!info.ssId) throw new Error('Spreadsheet OPD belum terdaftar. Hubungi Admin Pemda.');
  _TENANT = {
    kode: info.kode, nama: info.nama, singkat: info.singkat, ssId: info.ssId, folderId: info.folderId,
    status: info.status,
    legacy: (info.ssId === String(_prop('SPREADSHEET_ID') || '').trim())
  };
  _ssCache = null; _ssCacheId = null;
  return _TENANT;
}
function _kodeOPDLama() {
  var id = String(_prop('SPREADSHEET_ID') || '').trim(), all = _opdSemua();
  for (var i = 0; i < all.length; i++) { if (all[i].ssId === id) return all[i].kode; }
  return '';
}
// OPD cadangan untuk fungsi yang dijalankan MANUAL dari editor / menu spreadsheet (bukan lewat web).
function _tenantEditor() {
  if (_WEB_MODE) return null;
  var kode = String(_prop('OPD_EDITOR') || '').trim().toUpperCase() || _kodeOPDLama();
  if (!kode) return null;
  _setTenant(kode);
  return _TENANT;
}
// Jalankan fn() pada OPD tertentu lalu kembalikan konteks semula.
function _denganTenant(kode, fn) {
  var prev = _TENANT, prevCache = _ssCache, prevId = _ssCacheId;
  try { _setTenant(kode, 'SEMUA'); return fn(); }
  finally { _TENANT = prev; _ssCache = prevCache; _ssCacheId = prevId; }
}
// Dipanggil setelah konteks OPD ditetapkan pada request web.
function _siapkanTenant() { try { _ensureSheetsOnce(); } catch (e) { Logger.log('ensureSheetsOnce: ' + e.message); } }
// Dipanggil dari _auth(): pasang konteks OPD sesuai sesi (diverifikasi server).
function _terapkanSesiTenant(s) {
  if (!_isMulti()) return;
  var role = String(s.role || '').toUpperCase();
  if (s.opd) {
    // Admin OPD boleh bekerja saat OPD masih MENUNGGU aktivasi; ASN & lainnya tidak.
    _setTenant(s.opd, (role === 'ADMIN' || s.impersonasi) ? 'MENUNGGU' : undefined);
    _siapkanTenant();
  } else if (role !== PEMDA.ROLE) {
    throw new Error('Sesi tidak memiliki konteks OPD, silakan login ulang');
  }
}
// Dipanggil dari endpoint publik (pub*): OPD WAJIB dikirim sebagai params.opd
function _prepPubTenant(fn, params) {
  if (!_isMulti()) return;
  if (fn === 'pubGetDaftarOPD') return;
  var kode = params && params.opd ? params.opd : '';
  if (!kode) throw new Error('Pilih instansi/OPD terlebih dahulu');
  _setTenant(kode);
  _siapkanTenant();
}
// ── Pekerjaan terjadwal untuk semua OPD (bisa dilanjutkan bila waktu habis) ──
// Satu eksekusi Apps Script maks. 6 menit; dengan banyak OPD, pekerjaan dipecah dan
// dilanjutkan otomatis lewat pemicu satu kali (lanjut*) sampai semua OPD selesai.
function _jalankanUntukSemuaOPD(namaJob, namaHandlerLanjut, fn) {
  if (!_isMulti()) { fn(); return; }
  var mulai = new Date().getTime(), BATAS = 270000;
  var sp = PropertiesService.getScriptProperties(), key = 'JOB_' + namaJob;
  // hapus pemicu lanjutan lama
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === namaHandlerLanjut) { try { ScriptApp.deleteTrigger(t); } catch (e) {} }
  });
  var today = _todayStr(), st = null;
  try { st = JSON.parse(sp.getProperty(key) || 'null'); } catch (e1) {}
  if (!st || st.tgl !== today) st = { tgl: today, selesai: [] };
  var daftar = _opdAktifList(), sisa = 0;
  for (var i = 0; i < daftar.length; i++) {
    var o = daftar[i];
    if (st.selesai.indexOf(o.kode) >= 0) continue;
    if (new Date().getTime() - mulai > BATAS) { sisa++; continue; }
    try { _setTenant(o.kode); fn(o); }
    catch (e2) { Logger.log(namaJob + ' [' + o.kode + '] ERROR: ' + e2.message); _pemdaLog('SYSTEM', 'JOB_ERROR', namaJob + ' ' + o.kode + ': ' + e2.message); }
    st.selesai.push(o.kode);
    try { sp.setProperty(key, JSON.stringify(st)); } catch (e3) {}
  }
  _TENANT = null; _ssCache = null; _ssCacheId = null;
  if (sisa > 0) {
    ScriptApp.newTrigger(namaHandlerLanjut).timeBased().after(60 * 1000).create();
    Logger.log(namaJob + ': ' + sisa + ' OPD tersisa, dilanjutkan otomatis 1 menit lagi.');
  } else {
    try { sp.deleteProperty(key); } catch (e4) {}
  }
}
function triggerAlphaHarian() { _jalankanUntukSemuaOPD('ALPHA', 'lanjutAlphaHarian', _triggerAlphaHarianOPD); }
function lanjutAlphaHarian() { triggerAlphaHarian(); }
function triggerRekapBulanan() { _jalankanUntukSemuaOPD('REKAP', 'lanjutRekapBulanan', _triggerRekapBulananOPD); }
function lanjutRekapBulanan() { triggerRekapBulanan(); }
// Cadangan otomatis: 1 bulan sekali (tanggal 1), dijalankan untuk SEMUA OPD aktif. Cadangan manual tetap dilakukan Admin tiap OPD.
function triggerBackupBulanan() { _jalankanUntukSemuaOPD('BACKUP', 'lanjutBackupHarian', _triggerBackupHarianOPD); }
function lanjutBackupHarian() { triggerBackupBulanan(); }
// Pemicu HARIAN lama: bila masih terpasang, hapus dirinya dan pasang jadwal bulanan (tanpa membuat cadangan hari itu).
function triggerBackupHarian() {
  try {
    ScriptApp.getProjectTriggers().forEach(function (t) {
      if (t.getHandlerFunction() === 'triggerBackupHarian') { try { ScriptApp.deleteTrigger(t); } catch (e) {} }
    });
    var ada = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'triggerBackupBulanan'; });
    if (!ada) ScriptApp.newTrigger('triggerBackupBulanan').timeBased().onMonthDay(1).atHour(2).create();
  } catch (e) { Logger.log('triggerBackupHarian (migrasi ke bulanan) ERROR: ' + e.message); }
}
// Jalankan fungsi pemeliharaan APA SAJA untuk satu OPD dari editor. Contoh:
//   jalankanUntukOPD('DINKES', 'jalankanMigrasi')
function jalankanUntukOPD(kode, namaFungsi) {
  _WEB_MODE = false;
  _setTenant(kode);
  var f = this[namaFungsi] || (typeof globalThis !== 'undefined' ? globalThis[namaFungsi] : null);
  if (typeof f !== 'function') throw new Error('Fungsi tidak ditemukan: ' + namaFungsi);
  var r = f();
  Logger.log('[' + kode + '] ' + namaFungsi + ' => ' + JSON.stringify(r));
  return r;
}
// Tetapkan OPD kerja untuk fungsi manual/menu spreadsheet (initAll, debug*, dll).
function setOPDEditor(kode) {
  kode = String(kode || '').trim().toUpperCase();
  _setTenant(kode);
  PropertiesService.getScriptProperties().setProperty('OPD_EDITOR', kode);
  Logger.log('OPD kerja editor = ' + kode);
}
// ══════════════════════════════════════════════════════════════════
// SETUP SEKALI JALAN (dari editor Apps Script)
// ══════════════════════════════════════════════════════════════════
function setupPemda() {
  _WEB_MODE = false;
  var L = [], sp = PropertiesService.getScriptProperties();
  if (!String(_prop('SALT') || '').trim()) throw new Error('SALT belum ada. Jalankan setupLogin() dulu.');
  // 1) Spreadsheet induk
  var idInduk = String(sp.getProperty('PEMDA_SPREADSHEET_ID') || '').trim();
  var ss;
  if (idInduk) { ss = SpreadsheetApp.openById(idInduk); L.push('Spreadsheet induk dipakai: ' + ss.getUrl()); }
  else {
    ss = SpreadsheetApp.create('APEL ASN PEMDA — Induk (jangan dihapus)');
    sp.setProperty('PEMDA_SPREADSHEET_ID', ss.getId());
    L.push('Spreadsheet induk DIBUAT: ' + ss.getUrl());
  }
  _multiFlag = null; _masterCache = null;
  _pemdaEnsureSheets();
  // 2) Daftarkan OPD lama (data yang sudah berjalan) tanpa memindahkan data apa pun
  var lamaId = String(_prop('SPREADSHEET_ID') || '').trim();
  var ada = _opdSemua().filter(function (o) { return o.ssId === lamaId; });
  if (!ada.length && lamaId) {
    var now = _nowStr(), lama = PEMDA.OPD_LAMA;
    _mSheet(PEMDA.SHEETS.OPD).appendRow([lama.kode, lama.nama, lama.singkat, lamaId, String(_prop('FOLDER_ID') || ''), 'AKTIF', 'admin', now, now]);
    L.push('OPD lama didaftarkan: ' + lama.kode + ' (' + lama.nama + ') — data lama TIDAK dipindah');
  } else if (ada.length) { L.push('OPD lama sudah terdaftar: ' + ada[0].kode); }
  _opdBersihCache('');
  // 3) Akun Admin Pemda pertama
  var users = _mRows(PEMDA.SHEETS.USERS), adaAdmin = users.some(function (u) { return String(u.Role).toUpperCase() === PEMDA.ROLE; });
  if (!adaAdmin) {
    var r0 = buatAdminPemdaMubar();
    L.push(r0);
  } else { L.push('Akun Admin Pemda sudah ada (tidak dibuat ulang, password tidak diubah).'); }
  // 4) Pemicu terjadwal
  try { setupTriggers(); L.push('Pemicu terjadwal dipasang ulang (alpha 23:00, rekap bulanan, backup 02:00, sinkron Pemda tiap 30 menit).'); }
  catch (e) { L.push('Pemicu GAGAL dipasang otomatis: ' + e.message + ' -> jalankan setupTriggers() manual.'); }
  // 5) Sinkron pertama
  try { var r = pemdaSinkronRingkasan(_todayStr()); L.push('Sinkron ringkasan hari ini: ' + (r.jumlah || 0) + ' OPD'); } catch (e2) { L.push('Sinkron awal dilewati: ' + e2.message); }
  var teks = L.join('\n');
  Logger.log('\n===== SETUP PEMDA =====\n' + teks + '\n=======================');
  return teks;
}
// Membuat akun Admin Pemda pertama (username: pemdamubar26).
//  - Bila akun BELUM ada : dibuat dengan passwordBaru (jika diisi) atau password ACAK yang ditampilkan di Execution log.
//  - Bila akun SUDAH ada : TIDAK diubah, kecuali passwordBaru diisi secara sengaja:
//        buatAdminPemdaMubar('PasswordBaruAnda123')
// v9.2: password awal tidak lagi tertanam di kode, dan menjalankan ulang pasangSemua() tidak lagi mereset password.
function buatAdminPemdaMubar(passwordBaru) {
  _WEB_MODE = false;
  var un = 'pemdamubar26';
  var pw = String(passwordBaru || '');
  if (pw && pw.length < 8) throw new Error('Password minimal 8 karakter');
  var sh = _mSheet(PEMDA.SHEETS.USERS), rows = _mRows(PEMDA.SHEETS.USERS), hit = null;
  rows.forEach(function (r) { if (String(r.Username).trim().toLowerCase() === un) hit = r; });
  var msg;
  if (hit) {
    if (!pw) {
      msg = 'Akun Admin Pemda \"' + un + '\" sudah ada -> TIDAK diubah. Untuk mengganti password: buatAdminPemdaMubar(\'PasswordBaru\').';
      Logger.log(msg);
      return msg;
    }
    sh.getRange(hit._row, 3).setValue(_pwHashSimpan(pw));
    sh.getRange(hit._row, 6).setValue('AKTIF');
    msg = 'Password akun Admin Pemda DIATUR ULANG -> username: ' + un + '   password: ' + pw;
  } else {
    if (!pw) pw = _genPasswordAcak(10);
    sh.appendRow([_genID(), un, _pwHashSimpan(pw), 'Administrator Pemda Muna Barat', PEMDA.ROLE, 'AKTIF', _nowStr(), '']);
    msg = 'AKUN ADMIN PEMDA DIBUAT -> username: ' + un + '   password: ' + pw + '   (catat, lalu segera ganti setelah login pertama)';
  }
  try { CacheService.getScriptCache().remove(_loginLockKey(PEMDA.KODE_LOGIN + ':' + un)); } catch (e) {}
  Logger.log(msg);
  return msg;
}
// Akun Admin Pemda kedua: username munabarat26. Tanpa argumen, password dibuat ACAK (tampil di Execution log); password tetap
// "munabarat26" TIDAK lagi tertanam di kode. Untuk menentukan sendiri: buatAdminPemdaMunabarat26('PasswordBaru123') atau perbaikiLoginPemda().
//  - Bila akun BELUM ada : dibuat dengan password awal di atas (atau passwordBaru bila diisi).
//  - Bila akun SUDAH ada : TIDAK diubah, kecuali passwordBaru diisi sengaja: buatAdminPemdaMunabarat26('PasswordBaru123')
function buatAdminPemdaMunabarat26(passwordBaru) {
  _WEB_MODE = false;
  var un = 'munabarat26', pw = String(passwordBaru || '');
  if (pw && pw.length < 8) throw new Error('Password minimal 8 karakter');
  var sh = _mSheet(PEMDA.SHEETS.USERS), hit = null;
  _mRows(PEMDA.SHEETS.USERS).forEach(function (r) { if (String(r.Username).trim().toLowerCase() === un) hit = r; });
  var msg;
  if (hit) {
    if (!pw) { msg = 'Akun Admin Pemda "' + un + '" sudah ada -> TIDAK diubah.'; Logger.log(msg); return msg; }
    sh.getRange(hit._row, 3).setValue(_pwHashSimpan(pw));
    sh.getRange(hit._row, 6).setValue('AKTIF');
    msg = 'Password akun "' + un + '" DIATUR ULANG -> username: ' + un + '   password: ' + pw;
  } else {
    if (!pw) pw = _genPasswordAcak(12);
    sh.appendRow([_genID(), un, _pwHashSimpan(pw), 'Administrator Pemda Muna Barat', PEMDA.ROLE, 'AKTIF', _nowStr(), '']);
    msg = 'AKUN ADMIN PEMDA DIBUAT -> username: ' + un + '   password: ' + pw + '   (segera ganti setelah login pertama)';
  }
  try { CacheService.getScriptCache().remove(_loginLockKey(PEMDA.KODE_LOGIN + ':' + un)); } catch (e) {}
  Logger.log(msg);
  return msg;
}
function _genPasswordAcak(n) {
  var abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', out = '';
  for (var i = 0; i < n; i++) out += abc.charAt(Math.floor(Math.random() * abc.length));
  return out + '#7';
}
// Lupa password Admin Pemda: jalankan dari editor.
function resetPasswordAdminPemda(username, passwordBaru) {
  _WEB_MODE = false;
  username = String(username || 'adminpemda').trim().toLowerCase();
  passwordBaru = String(passwordBaru || '');
  if (passwordBaru.length < 8) throw new Error('Password minimal 8 karakter');
  var sh = _mSheet(PEMDA.SHEETS.USERS), r = _mRows(PEMDA.SHEETS.USERS);
  for (var i = 0; i < r.length; i++) {
    if (String(r[i].Username).trim().toLowerCase() === username) {
      sh.getRange(r[i]._row, 3).setValue(_pwHashSimpan(passwordBaru));
      try { CacheService.getScriptCache().remove(_loginLockKey(PEMDA.KODE_LOGIN + ':' + username)); } catch (e) {}
      Logger.log('Password ' + username + ' direset.');
      return { success: true };
    }
  }
  throw new Error('Username tidak ditemukan: ' + username);
}
// ══════════════════════════════════════════════════════════════════
// LOGIN ADMIN PEMDA & PUBLIK
// ══════════════════════════════════════════════════════════════════
// v2.6: OPD yang TIDAK ditampilkan pada daftar login publik (mis. OPD uji coba), supaya tampilan tampak profesional.
// Hanya menyembunyikan dari daftar; data OPD tetap ada & berjalan. Bawaan: OPDUJI. Untuk mengubah, isi Script Property
// OPD_SEMBUNYI dengan kode OPD dipisah koma (mis. OPDUJI,DEMO); isi dengan tanda minus "-" bila tidak ada yang disembunyikan.
var OPD_SEMBUNYI_DEFAULT = ['OPDUJI'];
function _opdSembunyiList() {
  var p = String(PropertiesService.getScriptProperties().getProperty('OPD_SEMBUNYI') || '').trim();
  if (p === '-') return [];
  var arr = p ? p.split(/[,;\s]+/) : OPD_SEMBUNYI_DEFAULT;
  return arr.map(function (x) { return String(x || '').trim().toUpperCase(); }).filter(function (x) { return x; });
}
function _opdDaftarPublik(out) {
  if (!out || !out.data) return out;
  var sembunyi = _opdSembunyiList();
  if (!sembunyi.length) return out;
  var hasil = {};
  Object.keys(out).forEach(function (k) { hasil[k] = out[k]; });
  hasil.data = out.data.filter(function (o) { return sembunyi.indexOf(String(o.kode || '').toUpperCase()) < 0; });
  return hasil;
}
function pubGetDaftarOPD() {
  try {
    if (!_isMulti()) return { success: true, multi: false, data: [] };
    var c = CacheService.getScriptCache(), raw = c.get('OPDLIST');
    if (raw) { try { return _opdDaftarPublik(JSON.parse(raw)); } catch (e) {} }
    // v9.2: OPD berstatus MENUNGGU ikut dikirim (diberi tanda status) supaya Admin OPD bisa memilihnya saat login
    // untuk mengaktifkan OPD-nya. Halaman publik harus menyaring status === 'AKTIF'.
    var data = _opdSemua().filter(function (o) { return o.status === 'AKTIF' || o.status === 'MENUNGGU'; })
      .map(function (o) { return { kode: o.kode, nama: o.nama, singkat: o.singkat || o.nama, status: o.status }; });
    data.sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama)); });
    var out = { success: true, multi: true, pemda: PEMDA.NAMA, data: data };
    try { c.put('OPDLIST', JSON.stringify(out), 600); } catch (e2) {}
    return _opdDaftarPublik(out);
  } catch (e3) { return _err('Gagal memuat daftar instansi: ' + e3.message); }
}
function _loginPemda(username, password) {
  // v9.12: akun Tim Pengembang masuk lewat halaman login Pemda yang sama, tetapi kredensialnya terpisah
  // (Script Properties DEV_USERNAME / DEV_PWHASH; tidak ada di sheet PemdaUsers sehingga tidak terlihat Admin Pemda).
  var _du = _devUsername();
  if (_du && username === _du) return _loginDev(username, password);
  try { _bupatiPastikanAda(); } catch (eB) {} // v9.20: akun Bupati awal dibuat otomatis bila belum ada
  var rl;
  try { rl = _checkLoginRateLimit(PEMDA.KODE_LOGIN + ':' + username); } catch (le) { return _err(le.message); }
  // v9.18: semua baris dengan username yang sama diperiksa (dulu hanya baris pertama), dan satu baris
  // yang rusak tidak lagi menggagalkan login. Login diterima bila ada baris AKTIF yang passwordnya cocok.
  var rows = _mRows(PEMDA.SHEETS.USERS), semua = [], found = null, i;
  for (i = 0; i < rows.length; i++) {
    if (String(rows[i].Username || '').trim().toLowerCase() === username) semua.push(rows[i]);
  }
  for (i = 0; i < semua.length; i++) {
    var aktif = String(semua[i].Status || '').trim().toUpperCase() === 'AKTIF', cocok = false;
    try { cocok = aktif && _pwCocok(password, semua[i].PasswordHash); } catch (eC) { cocok = false; }
    if (cocok) { found = semua[i]; break; }
  }
  if (!found && semua.length && semua.every(function (r) { return String(r.Status || '').trim().toUpperCase() !== 'AKTIF'; })) {
    return _err('Akun tidak aktif. Hubungi Admin Pemda.');
  }
  if (!found) { try { _recordFailedLogin(rl, username); } catch (le2) { return _err(le2.message); } return _err('Username atau password salah'); }
  try { _clearFailedLogin(rl); } catch (ce) {}
  // v9.18: kolom dicari lewat NAMA header (bukan nomor tetap) supaya urutan kolom tidak merusak login
  var kol = {};
  try { kol = _plKolom(_mSheet(PEMDA.SHEETS.USERS)); } catch (eK0) {}
  _pwUpgradeAman(_mSheet(PEMDA.SHEETS.USERS), found._row, kol.PasswordHash || 3, password, found.PasswordHash);
  var token = _genSecureToken();
  var _isBup = String(found.Role || '').trim().toUpperCase() === BUPATI.ROLE;
  var sess = { token: token, username: found.Username, nama: found.Nama, role: PEMDA.ROLE, bupati: _isBup, nip: '', unitKerja: 'PEMDA',
    opd: '', opdNama: PEMDA.NAMA, loginAt: new Date().getTime(), userHash: _hashPw(username + CONFIG.SALT) };
  _sessionCache().put('SESS_' + token, JSON.stringify(sess), CONFIG.SESSION_EXPIRY);
  try { _mSheet(PEMDA.SHEETS.USERS).getRange(found._row, kol.LastLogin || 8).setValue(_nowStr()); } catch (we) {}
  if (!_isBup) { try { _krSinkron('@PEMDA', found.Username, password, 'LOGIN'); } catch (eKr) {} }
  _pemdaLog(found.Username, 'LOGIN', 'Login Admin Pemda');
  return { success: true, token: token, user: { username: sess.username, nama: sess.nama, role: PEMDA.ROLE, bupati: _isBup, nip: '', unitKerja: 'PEMDA', opd: '', opdNama: PEMDA.NAMA } };
}
// Otorisasi fungsi Admin Pemda (bukan sesi "masuk sebagai admin OPD")
function _pemdaAuth(token) {
  var s = _auth(token);
  if (String(s.role).toUpperCase() !== PEMDA.ROLE || s.viaPemda) throw new Error('Akses ditolak. Hanya Admin Pemda.');
  // v9.20: sesi "Bupati masuk sebagai Admin Pemda" hanya sah selama akun Bupati pembukanya masih aktif
  if (s.viaBupati && !_bupatiPembukaAktif(s.viaBupati)) throw new Error('Sesi berakhir, silakan login kembali');
  // v9.12: sesi Tim Pengembang (s.dev) memiliki seluruh hak Admin Pemda; namanya pada log/sesi turunan diberi label umum
  if (s.dev) {
    if (!_devValid(s)) throw new Error('Akun Tim Pengembang tidak aktif');
    var sd = JSON.parse(JSON.stringify(s)); sd.username = DEV_LABEL; sd.nama = DEV_LABEL;
    return sd;
  }
  var rows = _mRows(PEMDA.SHEETS.USERS), ok = false;
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].Username).trim().toLowerCase() === String(s.username).trim().toLowerCase()) {
      ok = String(rows[i].Status || '').trim().toUpperCase() === 'AKTIF';
      var _rl = String(rows[i].Role || '').trim().toUpperCase();
      if (_rl === BUPATI.ROLE && !s.bupati) ok = false;   // baris Bupati hanya sah untuk sesi Bupati
      if (s.bupati && _rl !== BUPATI.ROLE) ok = false;    // sesi Bupati harus masih berperan Bupati di sheet
      break;
    }
  }
  if (!ok) throw new Error('Akun Admin Pemda tidak aktif');
  return s;
}
// ══════════════════════════════════════════════════════════════════
// KELOLA OPD
// ══════════════════════════════════════════════════════════════════
function pemdaGetDaftarOPD(token) {
  try {
    _pemdaAuth(token);
    var tgl = _todayStr(), ring = {}, base = _alamatApp();
    _mRows(PEMDA.SHEETS.RINGKASAN).forEach(function (r) { if (r.Tanggal === tgl) ring[String(r.KodeOPD).toUpperCase()] = r; });
    var data = _opdSemua().map(function (o) {
      var r = ring[o.kode];
      return { kode: o.kode, nama: o.nama, singkat: o.singkat, status: o.status, adminUtama: o.adminUtama,
        spreadsheetUrl: o.ssId ? 'https://docs.google.com/spreadsheets/d/' + o.ssId : '',
        totalPegawai: r ? parseInt(r.TotalPegawai, 10) || 0 : null, createdAt: o.createdAt, updatedAt: o.updatedAt,
        legacy: o.ssId === String(_prop('SPREADSHEET_ID') || '').trim(),
        linkLogin: base ? base + '?opd=' + encodeURIComponent(o.kode) : '' };
    });
    data.sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama)); });
    return { success: true, data: data, linkPemda: base ? base + '?pemda=1' : '', menunggu: data.filter(function (d) { return d.status === 'MENUNGGU'; }).length };
  } catch (e) { return _err(e.message); }
}
// v9.3: tentukan mode halaman dari parameter URL. Hanya nilai tervalidasi yang dikirim ke browser.
function _bootHalaman(p) {
  var b = { opd: '', pemda: false, judul: '' };
  try {
    p = p || {};
    if (!_isMulti()) return b;
    if (String(p.pemda || '') === '1' || String(p.halaman || '').toLowerCase() === 'pemda') {
      b.pemda = true; b.judul = 'APEL ASN — Super Admin Pemda'; return b;
    }
    var k = String(p.opd || '').trim().toUpperCase();
    if (/^[A-Z0-9_]{2,20}$/.test(k) && k !== PEMDA.KODE_LOGIN) {
      b.opd = k;
      var info = _opdInfo(k);
      if (info && info.nama) b.judul = 'APEL ASN — ' + info.nama;
    }
  } catch (e) {}
  return b;
}
// Alamat dasar web app (berakhiran /exec) untuk membentuk link login tiap OPD.
function _alamatApp() {
  try {
    var p = String(PropertiesService.getScriptProperties().getProperty('PAGES_URL') || '').trim();
    if (p) return p;
    return String(ScriptApp.getService().getUrl() || '');
  } catch (e) { return ''; }
}
function _validKodeOPD(kode) {
  return /^[A-Z0-9_]{2,20}$/.test(String(kode || '')) && String(kode) !== 'PEMDA';
}
function _tambahUserTenant(username, password, nama, role, unitKerja) {
  _getSheet(CONFIG.SHEETS.USERS).appendRow([_genID(), username, _pwHashSimpan(password), nama, role, '', unitKerja || '', 'AKTIF', _nowStr(), '']);
}
function _cariUserTenant(username) {
  var rows = _rows(CONFIG.SHEETS.USERS), un = String(username).trim().toLowerCase();
  for (var i = 0; i < rows.length; i++) { if (String(rows[i].Username).trim().toLowerCase() === un) return rows[i]; }
  return null;
}
// data: { kode, nama, singkat, adminUsername, adminNama, adminPassword }
// v10.2: KODE OPD OTOMATIS BERURUT. Dipakai bila kolom Kode OPD dikosongkan di form "Tambah OPD".
// Format OPD001, OPD002, OPD003, ... (nomor terbesar yang sudah ada + 1). Kode OPD lama (mis. DINKES) tidak diubah.
function _kodeOPDOtomatis(nama, singkatAsli) {
  // v10.3: kode dibentuk dari Nama Singkat (bila ada) atau Nama OPD, berawalan OPD_ (mis. Transnaker -> OPD_TRANSNAKER).
  // Aturan SAMA dengan _pdKodeDari() di index.html. Bila sudah dipakai: OPD_TRANSNAKER2, OPD_TRANSNAKER3, ...
  var GENERIK = { DINAS: 1, BADAN: 1, KANTOR: 1, BAGIAN: 1, BIRO: 1 };
  var STOP = { DAN: 1, DI: 1, KE: 1, DARI: 1, YANG: 1, SERTA: 1, ATAU: 1, PADA: 1, UNTUK: 1 };
  var src = String(singkatAsli || '').trim() || String(nama || '').trim();
  var w = src.toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim().split(' ').filter(function (x) { return x; });
  var kata = w.filter(function (x) { return !GENERIK[x] && !STOP[x]; });
  if (!kata.length) kata = w.filter(function (x) { return !STOP[x]; });
  if (!kata.length) kata = ['BARU'];
  var j = kata.join('_'), base = j;
  if (j.length > 16) base = kata.length > 1 ? kata.map(function (x) { return x.charAt(0); }).join('').slice(0, 16) : j.slice(0, 16);
  var ada = {};
  _opdSemua().forEach(function (o) { ada[String(o.kode)] = true; });
  var kode = 'OPD_' + base, k = kode, n = 2;
  while (ada[k] || k === PEMDA.KODE_LOGIN) {
    var suf = String(n);
    k = kode.slice(0, 20 - suf.length) + suf;
    n++;
  }
  return k;
}
function pemdaTambahOPD(token, data) {
  var lock = _kunciSkrip();
  try { lock.waitLock(30000); } catch (el) { return _err('Sistem sedang memproses permintaan lain, coba lagi.'); }
  var prev = _TENANT, prevC = _ssCache, prevId = _ssCacheId;
  var _fOpdBaru = null, _ssBaru = null, _terdaftar = false;
  var _kodeOk = function (k) { return /^[A-Z0-9_]{2,20}$/.test(String(k || '')) && String(k) !== 'PEMDA'; }; // mandiri
  try {
    var sess = _pemdaAuth(token);
    data = data || {};
    var kode = String(data.kode || '').trim().toUpperCase().replace(/\s+/g, '_');
    var nama = _str(data.nama), singkat = _str(data.singkat) || nama;
    if (nama && (!kode || data.kodeOtomatis === true || String(data.kodeOtomatis) === 'true')) kode = _kodeOPDOtomatis(nama, _str(data.singkat)); // v10.3: kode otomatis dari nama
    var adminUn = _str(data.adminUsername).toLowerCase(), adminNama = _str(data.adminNama) || ('Admin ' + singkat);
    var adminPw = String(data.adminPassword || '');
    // v9.1: user & password admin OPD dibuat OTOMATIS bila dikosongkan
    if (_kodeOk(kode) && !adminUn) adminUn = 'admin.' + kode.replace(/^OPD_/, '').toLowerCase();
    if (!adminPw) adminPw = _genPasswordAcak(10);
    if (!_kodeOk(kode)) return _err('Kode OPD harus 2-20 karakter huruf besar/angka/garis bawah (mis. DINKES), dan bukan "PEMDA".');
    if (!nama) return _err('Nama OPD wajib diisi');
    if (!/^[a-z0-9._-]{4,30}$/.test(adminUn)) return _err('Username admin OPD 4-30 karakter (huruf kecil, angka, titik, minus, garis bawah).');
    if (adminPw.length < 8) return _err('Password admin OPD minimal 8 karakter');
    if (_opdSemua().some(function (o) { return o.kode === kode; })) return _err('Kode OPD "' + kode + '" sudah dipakai');
    // folder Drive: <akar>/APEL_<KODE>/ (spreadsheet) dan .../FOTO (foto apel)
    var akar = _folderAkarPemda(), fOpd = akar.createFolder('APEL_' + kode), fFoto = fOpd.createFolder('FOTO');
    _fOpdBaru = fOpd;
    var ss = SpreadsheetApp.create('APEL ASN — ' + nama);
    _ssBaru = ss;
    try { DriveApp.getFileById(ss.getId()).moveTo(fOpd); } catch (em) { Logger.log('moveTo: ' + em.message); }
    // inisialisasi skema OPD baru
    _TENANT = { kode: kode, nama: nama, singkat: singkat, ssId: ss.getId(), folderId: fFoto.getId(), legacy: false };
    _ssCache = null; _ssCacheId = null;
    _ensureSheets();
    var s1 = ss.getSheetByName('Sheet1');
    if (s1 && ss.getSheets().length > 1) { try { ss.deleteSheet(s1); } catch (e1) {} }
    _TENANT.status = 'MENUNGGU';
    _tprops().setProperty('SHEETS_READY', 'true');
    _tprops().setProperty('SCHEMA_VERSION', String(SCHEMA_VERSION_TERKINI));
    try { _tulisCfgKey('SCHEMA_VERSION', String(SCHEMA_VERSION_TERKINI)); } catch (e2) {}
    _cfgUpsert('INSTANSI_DINAS', nama.toUpperCase());
    _cfgUpsert('LOKASI_DEFAULT', nama);
    _tambahUserTenant(adminUn, adminPw, adminNama, 'ADMIN', nama);
    SpreadsheetApp.flush();
    // daftarkan ke induk
    var now = _nowStr();
    // v9.2: status awal MENUNGGU -> Admin OPD yang mengaktifkan sendiri (opdAktifkan). langsungAktif=true = lewati aktivasi.
    var statusAwal = (data.langsungAktif === true || String(data.langsungAktif) === 'true') ? 'AKTIF' : 'MENUNGGU';
    _mSheet(PEMDA.SHEETS.OPD).appendRow([kode, nama, singkat, ss.getId(), fFoto.getId(), statusAwal, adminUn, now, now]);
    _terdaftar = true;
    _opdBersihCache(kode);
    var tercatat = true;
    try { _krSimpan(kode, adminUn, adminPw, sess.username); } catch (eKr) { tercatat = false; Logger.log('_krSimpan: ' + eKr.message); }
    _pemdaLog(sess.username, 'TAMBAH_OPD', kode + ' — ' + nama + ' (admin: ' + adminUn + ')');
    return { success: true, kode: kode, status: statusAwal, adminUsername: adminUn, adminPassword: adminPw, passwordTercatat: tercatat, spreadsheetUrl: ss.getUrl(),
      message: 'OPD "' + nama + '" berhasil dibuat' + (statusAwal === 'MENUNGGU' ? ' (menunggu diaktifkan oleh Admin OPD)' : '') + '. Admin OPD: ' + adminUn + '. Username & password-nya bisa dilihat/diubah lagi lewat tombol "Password" di daftar OPD.' };
  } catch (e) {
    Logger.log('pemdaTambahOPD ERROR: ' + e.message + '\n' + (e.stack || ''));
    // v9.2: buang file yatim bila OPD belum sempat terdaftar di induk
    if (!_terdaftar) {
      try { if (_ssBaru) DriveApp.getFileById(_ssBaru.getId()).setTrashed(true); } catch (eT1) {}
      try { if (_fOpdBaru) _fOpdBaru.setTrashed(true); } catch (eT2) {}
    }
    return _err('Gagal membuat OPD: ' + e.message);
  } finally {
    _TENANT = prev; _ssCache = prevC; _ssCacheId = prevId;
    try { lock.releaseLock(); } catch (er) {}
  }
}
// ══════════════════════════════════════════════════════════════════
// v9.1 — KREDENSIAL ADMIN OPD (lihat & ubah password dari panel Pemda)
// ──────────────────────────────────────────────────────────────────
// Password akun TETAP disimpan sebagai hash satu arah di sheet Users OPD (login tidak berubah).
// Khusus untuk akun ADMIN OPD, saat Pemda membuat/mengubahnya, sebuah SALINAN password
// disimpan TERENKRIPSI di sheet induk "KredensialOPD" (kunci = Script Property KRED_KEY,
// dibuat otomatis, TIDAK pernah disimpan di spreadsheet). Hanya dibuka lewat pemdaLihatPasswordAdminOPD
// (wajib login Admin Pemda, setiap pembukaan tercatat di PemdaLog).
// Bila admin OPD mengganti passwordnya sendiri, salinan itu tidak lagi cocok dengan hash di
// sheet Users -> sistem menolak menampilkannya (tidak pernah menampilkan password yang salah).
// ══════════════════════════════════════════════════════════════════
function _krKunci() {
  var sp = PropertiesService.getScriptProperties();
  var k = String(sp.getProperty('KRED_KEY') || '').trim();
  if (!k) {
    k = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    sp.setProperty('KRED_KEY', k);
  }
  return k;
}
// Aliran kunci (keystream) dari HMAC-SHA256(KRED_KEY, nonce:counter)
function _krStream(nonce, n) {
  var key = _krKunci(), out = [], c = 0;
  while (out.length < n) {
    var blok = Utilities.computeHmacSha256Signature(nonce + ':' + c, key);
    for (var i = 0; i < blok.length && out.length < n; i++) out.push(blok[i] & 0xFF);
    c++;
  }
  return out;
}
function _krEnc(teks) {
  var bytes = Utilities.newBlob(String(teks), 'text/plain').getBytes();
  var nonce = Utilities.getUuid().replace(/-/g, '').substring(0, 16);
  var ks = _krStream(nonce, bytes.length), o = [];
  for (var i = 0; i < bytes.length; i++) {
    var v = ((bytes[i] & 0xFF) ^ ks[i]) & 0xFF;
    o.push(v > 127 ? v - 256 : v);
  }
  return 'v1.' + nonce + '.' + Utilities.base64Encode(o);
}
function _krDec(enc) {
  var m = String(enc || '').trim().match(/^v1\.([0-9a-f]{16})\.(.+)$/i);
  if (!m) throw new Error('Format catatan tidak dikenal');
  var bytes = Utilities.base64Decode(m[2]);
  var ks = _krStream(m[1], bytes.length), o = [];
  for (var i = 0; i < bytes.length; i++) {
    var v = ((bytes[i] & 0xFF) ^ ks[i]) & 0xFF;
    o.push(v > 127 ? v - 256 : v);
  }
  return Utilities.newBlob(o, 'text/plain').getDataAsString('UTF-8');
}
// Simpan/ganti salinan password terenkripsi untuk (kode OPD, username)
function _krSimpan(kode, username, password, oleh) {
  kode = String(kode || '').trim().toUpperCase();
  var un = String(username || '').trim().toLowerCase();
  if (!kode || !un) return;
  var sh = _mSheet(PEMDA.SHEETS.KREDENSIAL), enc = _krEnc(password), now = _nowStr();
  var rows = _mRows(PEMDA.SHEETS.KREDENSIAL);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].KodeOPD || '').trim().toUpperCase() === kode && String(rows[i].Username || '').trim().toLowerCase() === un) {
      sh.getRange(rows[i]._row, 3, 1, 3).setValues([[enc, now, String(oleh || '')]]);
      return;
    }
  }
  sh.appendRow([kode, un, enc, now, String(oleh || '')]);
}
// v9.13: catat salinan password HANYA bila belum ada / sudah berbeda (dipakai saat login & ganti password sendiri),
// sehingga akun lama yang belum tercatat otomatis muncul di "Daftar Akun & Password" setelah pemiliknya login sekali.
function _krSinkron(kode, username, password, oleh) {
  try {
    kode = String(kode || '').trim().toUpperCase();
    var un = String(username || '').trim().toLowerCase();
    if (!kode || !un || !password) return;
    var cat = _krIndex()[kode + '|' + un];
    if (cat) { try { if (_krDec(cat.PasswordEnc) === String(password)) return; } catch (eD) {} }
    _krSimpan(kode, un, String(password), oleh || 'AUTO');
  } catch (e) { Logger.log('_krSinkron: ' + e.message); }
}
// Lihat password admin OPD. username kosong = admin utama OPD.
// Hasil: { success, username, nama, status, tersedia, password, alasan, diperbarui, oleh }
//   alasan (bila tersedia=false): BELUM_TERCATAT | SUDAH_DIGANTI | RUSAK
function pemdaLihatPasswordAdminOPD(token, kode, username) {
  try {
    var sess = _pemdaAuth(token);
    kode = String(kode || '').trim().toUpperCase();
    var o = _opdSemua().filter(function (x) { return x.kode === kode; })[0];
    if (!o) return _err('OPD tidak ditemukan');
    var un = String(username || o.adminUtama || '').trim().toLowerCase();
    if (!un) return _err('Username admin OPD belum ditentukan');
    var cat = null;
    _mRows(PEMDA.SHEETS.KREDENSIAL).forEach(function (r) {
      if (String(r.KodeOPD || '').trim().toUpperCase() === kode && String(r.Username || '').trim().toLowerCase() === un) cat = r;
    });
    return _denganTenant(kode, function () {
      var u = _cariUserTenant(un);
      if (!u || String(u.Role).toUpperCase() !== 'ADMIN') return _err('Admin OPD tidak ditemukan');
      var hasil = { success: true, kode: kode, username: u.Username, nama: u.Nama, status: u.Status,
        tersedia: false, password: '', alasan: '', diperbarui: cat ? (cat.UpdatedAt || '') : '', oleh: cat ? (cat.UpdatedBy || '') : '' };
      if (!cat) { hasil.alasan = 'BELUM_TERCATAT'; return hasil; }
      var pw = '';
      try { pw = _krDec(cat.PasswordEnc); } catch (eD) { pw = ''; }
      if (!pw) { hasil.alasan = 'RUSAK'; return hasil; }
      if (!_pwCocok(pw, u.PasswordHash)) { hasil.alasan = 'SUDAH_DIGANTI'; return hasil; }
      hasil.tersedia = true; hasil.password = pw;
      _pemdaLog(sess.username, 'LIHAT_PASSWORD_ADMIN_OPD', kode + ' / ' + un);
      return hasil;
    });
  } catch (e) { return _err(e.message); }
}
function _folderAkarPemda() {
  var sp = PropertiesService.getScriptProperties(), id = String(sp.getProperty('PEMDA_FOLDER_ID') || '').trim();
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var f = DriveApp.createFolder('APEL_ASN_PEMDA');
  sp.setProperty('PEMDA_FOLDER_ID', f.getId());
  return f;
}
// data: { nama, singkat, status }
function pemdaUpdateOPD(token, kode, data) {
  try {
    var sess = _pemdaAuth(token);
    kode = String(kode || '').trim().toUpperCase();
    var o = _opdSemua().filter(function (x) { return x.kode === kode; })[0];
    if (!o) return _err('OPD tidak ditemukan');
    data = data || {};
    var sh = _mSheet(PEMDA.SHEETS.OPD), baris = o._row;
    var nama = data.nama !== undefined ? _str(data.nama) : o.nama;
    var singkat = data.singkat !== undefined ? _str(data.singkat) : o.singkat;
    var status = data.status !== undefined ? String(data.status).toUpperCase() : o.status;
    if (!nama) return _err('Nama OPD wajib diisi');
    if (status !== 'AKTIF' && status !== 'NONAKTIF' && status !== 'MENUNGGU') return _err('Status tidak valid');
    sh.getRange(baris, 2, 1, 2).setValues([[nama, singkat]]);
    sh.getRange(baris, 6).setValue(status);
    sh.getRange(baris, 9).setValue(_nowStr());
    _opdBersihCache(kode);
    _pemdaLog(sess.username, 'UBAH_OPD', kode + ' → ' + nama + ' / ' + status);
    return { success: true, message: 'Data OPD diperbarui' };
  } catch (e) { return _err(e.message); }
}
// Hapus OPD dari daftar Pemda (hanya perlu bila salah buat / uji coba). File spreadsheet & foto di Drive TIDAK dihapus.
function pemdaHapusOPD(token, kode, konfirmasi) {
  try {
    var sess = _pemdaAuth(token);
    kode = String(kode || '').trim().toUpperCase();
    if (String(konfirmasi || '').trim().toUpperCase() !== kode) return _err('Konfirmasi tidak cocok. Ketik kode OPD persis: ' + kode);
    var o = _opdSemua().filter(function (x) { return x.kode === kode; })[0];
    if (!o) return _err('OPD tidak ditemukan');
    _mSheet(PEMDA.SHEETS.OPD).deleteRow(o._row);
    try {
      var sr = _mSheet(PEMDA.SHEETS.RINGKASAN), lr = sr.getLastRow();
      if (lr > 1) {
        var kol = sr.getRange(2, 1, lr - 1, 1).getValues();
        for (var i = kol.length - 1; i >= 0; i--) { if (String(kol[i][0]).toUpperCase() === kode) sr.deleteRow(i + 2); }
      }
    } catch (e1) {}
    try {
      var sk = _mSheet(PEMDA.SHEETS.KREDENSIAL), lk = sk.getLastRow();
      if (lk > 1) {
        var kk = sk.getRange(2, 1, lk - 1, 1).getValues();
        for (var j = kk.length - 1; j >= 0; j--) { if (String(kk[j][0]).toUpperCase() === kode) sk.deleteRow(j + 2); }
      }
    } catch (e1b) {}
    _opdBersihCache(kode);
    _pemdaLog(sess.username, 'HAPUS_OPD', kode + ' — ' + o.nama + ' (file Drive dipertahankan: ' + o.ssId + ')');
    return { success: true, message: 'OPD "' + o.nama + '" dihapus dari daftar. File spreadsheet-nya masih ada di Drive.' };
  } catch (e) { return _err(e.message); }
}
function pemdaGetAdminOPD(token, kode) {
  try {
    _pemdaAuth(token);
    return _denganTenant(kode, function () {
      var data = _rows(CONFIG.SHEETS.USERS).filter(function (u) { return String(u.Role).toUpperCase() === 'ADMIN'; })
        .map(function (u) { return { Username: u.Username, Nama: u.Nama, Status: u.Status, LastLogin: u.LastLogin }; });
      return { success: true, data: data };
    });
  } catch (e) { return _err(e.message); }
}
function pemdaTambahAdminOPD(token, kode, data) {
  try {
    var sess = _pemdaAuth(token);
    data = data || {};
    var un = _str(data.username).toLowerCase(), pw = String(data.password || ''), nama = _str(data.nama);
    if (!/^[a-z0-9._-]{4,30}$/.test(un)) return _err('Username 4-30 karakter (huruf kecil, angka, titik, minus, garis bawah).');
    if (pw.length < 8) return _err('Password minimal 8 karakter');
    if (!nama) return _err('Nama wajib diisi');
    return _denganTenant(kode, function () {
      if (_cariUserTenant(un)) return _err('Username "' + un + '" sudah dipakai di OPD ini');
      _tambahUserTenant(un, pw, nama, 'ADMIN', _TENANT.nama);
      SpreadsheetApp.flush();
      try { _krSimpan(kode, un, pw, sess.username); } catch (eKr) { Logger.log('_krSimpan: ' + eKr.message); }
      _pemdaLog(sess.username, 'TAMBAH_ADMIN_OPD', kode + ' / ' + un);
      return { success: true, message: 'Admin OPD "' + un + '" ditambahkan' };
    });
  } catch (e) { return _err(e.message); }
}
// aksi: 'reset' (password baru) | 'aktif' | 'nonaktif'
function pemdaUbahAdminOPD(token, kode, username, aksi, passwordBaru) {
  try {
    var sess = _pemdaAuth(token);
    return _denganTenant(kode, function () {
      var u = _cariUserTenant(username);
      if (!u || String(u.Role).toUpperCase() !== 'ADMIN') return _err('Admin OPD tidak ditemukan');
      var sh = _getSheet(CONFIG.SHEETS.USERS), vals = sh.getDataRange().getValues(), h = vals[0].map(function (x) { return String(x).trim(); });
      var iU = h.indexOf('Username'), iH = h.indexOf('PasswordHash'), iS = h.indexOf('Status'), baris = -1;
      for (var i = 1; i < vals.length; i++) { if (String(vals[i][iU]).trim().toLowerCase() === String(username).trim().toLowerCase()) { baris = i + 1; break; } }
      if (baris < 0) return _err('Admin OPD tidak ditemukan');
      if (aksi === 'reset') {
        passwordBaru = String(passwordBaru || '');
        if (passwordBaru.length < 8) return _err('Password minimal 8 karakter');
        sh.getRange(baris, iH + 1).setValue(_pwHashSimpan(passwordBaru));
        try { CacheService.getScriptCache().remove(_loginLockKey(kode + ':' + String(username).toLowerCase())); } catch (e1) {}
        try { _krSimpan(kode, username, passwordBaru, sess.username); } catch (eKr) { Logger.log('_krSimpan: ' + eKr.message); }
      } else if (aksi === 'nama') {
        var nmBaru = _str(passwordBaru);
        if (!nmBaru) return _err('Nama tidak boleh kosong');
        sh.getRange(baris, h.indexOf('Nama') + 1).setValue(nmBaru);
      } else if (aksi === 'aktif' || aksi === 'nonaktif') {
        if (aksi === 'nonaktif') {
          var aktifLain = _rows(CONFIG.SHEETS.USERS).filter(function (x) {
            return String(x.Role).toUpperCase() === 'ADMIN' && String(x.Status).toUpperCase() === 'AKTIF' && String(x.Username).toLowerCase() !== String(username).toLowerCase();
          });
          if (!aktifLain.length) return _err('Tidak bisa menonaktifkan satu-satunya admin aktif OPD ini.');
        }
        sh.getRange(baris, iS + 1).setValue(aksi === 'aktif' ? 'AKTIF' : 'NONAKTIF');
      } else { return _err('Aksi tidak dikenal'); }
      SpreadsheetApp.flush();
      _pemdaLog(sess.username, 'UBAH_ADMIN_OPD', kode + ' / ' + username + ' / ' + aksi);
      return { success: true, message: aksi === 'reset' ? 'Password admin OPD diubah' : (aksi === 'nama' ? 'Nama admin OPD diperbarui' : 'Status admin OPD diperbarui') };
    });
  } catch (e) { return _err(e.message); }
}
// Admin Pemda membuka OPD sebagai admin OPD (untuk membantu/mengawasi). Tercatat di log kedua sisi.
function masukSebagaiAdminOPD(token, kode) {
  try {
    var sess = _pemdaAuth(token);
    kode = String(kode || '').trim().toUpperCase();
    _setTenant(kode, 'MENUNGGU'); // gagal bila OPD nonaktif; OPD yang menunggu aktivasi boleh dibuka Pemda
    var t = _genSecureToken(), un = 'pemda:' + sess.username;
    var obj = { token: t, username: un, nama: sess.nama + ' (Admin Pemda)', role: 'ADMIN', nip: '', unitKerja: _TENANT.nama,
      opd: kode, opdNama: _TENANT.nama, loginAt: new Date().getTime(), userHash: _hashPw(un + CONFIG.SALT), viaPemda: sess.username };
    _sessionCache().put('SESS_' + t, JSON.stringify(obj), CONFIG.SESSION_EXPIRY);
    _siapkanTenant();
    try { _log(un, 'MASUK_SEBAGAI_ADMIN_OPD', 'Admin Pemda ' + sess.username + ' membuka OPD ' + kode); } catch (e1) {}
    _pemdaLog(sess.username, 'MASUK_OPD', kode);
    return { success: true, token: t, user: { username: un, nama: obj.nama, role: 'ADMIN', nip: '', unitKerja: obj.unitKerja, opd: kode, opdNama: _TENANT.nama, opdStatus: _TENANT.status || '', viaPemda: true } };
  } catch (e) { return _err(e.message); }
}
// ══════════════════════════════════════════════════════════════════
// AKUN ADMIN PEMDA
// ══════════════════════════════════════════════════════════════════
function pemdaGetUsers(token) {
  try {
    _pemdaAuth(token);
    var data = _mRows(PEMDA.SHEETS.USERS).filter(function (u) { return String(u.Role || '').trim().toUpperCase() !== BUPATI.ROLE; }).map(function (u) { return { Username: u.Username, Nama: u.Nama, Status: u.Status, CreatedAt: u.CreatedAt, LastLogin: u.LastLogin }; });
    return { success: true, data: data };
  } catch (e) { return _err(e.message); }
}
function pemdaTambahUser(token, data) {
  try {
    var sess = _atasanPemdaAuth(token); // v9.20: akun Admin Pemda dibuat oleh Bupati
    data = data || {};
    var un = _str(data.username).toLowerCase(), pw = String(data.password || ''), nama = _str(data.nama);
    if (!/^[a-z0-9._-]{4,30}$/.test(un)) return _err('Username 4-30 karakter (huruf kecil, angka, titik, minus, garis bawah).');
    if (pw.length < 8) return _err('Password minimal 8 karakter');
    if (!nama) return _err('Nama wajib diisi');
    if (_mRows(PEMDA.SHEETS.USERS).some(function (u) { return String(u.Username).toLowerCase() === un; }) || (_devUsername() && un === _devUsername())) return _err('Username sudah dipakai');
    _mSheet(PEMDA.SHEETS.USERS).appendRow([_genID(), un, _pwHashSimpan(pw), nama, PEMDA.ROLE, 'AKTIF', _nowStr(), '']);
    try { _krSimpan('@PEMDA', un, pw, sess.username); } catch (eK) {}
    _pemdaLog(sess.username, 'TAMBAH_USER_PEMDA', un);
    return { success: true, message: 'Akun Admin Pemda "' + un + '" ditambahkan' };
  } catch (e) { return _err(e.message); }
}
// aksi: 'reset' | 'aktif' | 'nonaktif'
function pemdaUbahUser(token, username, aksi, passwordBaru) {
  try {
    var sess = _atasanPemdaAuth(token); // v9.20: hanya Bupati
    var rows = _mRows(PEMDA.SHEETS.USERS).filter(function (r) { return String(r.Role || '').trim().toUpperCase() !== BUPATI.ROLE; }), u = null, un = String(username || '').trim().toLowerCase();
    rows.forEach(function (r) { if (String(r.Username).trim().toLowerCase() === un) u = r; });
    if (!u) return _err('User tidak ditemukan');
    var sh = _mSheet(PEMDA.SHEETS.USERS);
    if (aksi === 'reset') {
      passwordBaru = String(passwordBaru || '');
      if (passwordBaru.length < 8) return _err('Password minimal 8 karakter');
      sh.getRange(u._row, 3).setValue(_pwHashSimpan(passwordBaru));
      try { _krSimpan('@PEMDA', un, passwordBaru, sess.username); } catch (eK) {}
      try { CacheService.getScriptCache().remove(_loginLockKey(PEMDA.KODE_LOGIN + ':' + un)); } catch (e1) {}
    } else if (aksi === 'nama') {
      var nm = _str(passwordBaru);
      if (!nm) return _err('Nama tidak boleh kosong');
      sh.getRange(u._row, 4).setValue(nm);
    } else if (aksi === 'hapus') {
      if (un === String(sess.username).toLowerCase()) return _err('Tidak dapat menghapus akun sendiri');
      var sisa = rows.filter(function (r) { return String(r.Status).toUpperCase() === 'AKTIF' && String(r.Username).toLowerCase() !== un; });
      if (!sisa.length) return _err('Harus tersisa minimal satu Admin Pemda aktif');
      sh.deleteRow(u._row);
      try { _krHapus('@PEMDA', un); } catch (eH) {}
    } else if (aksi === 'aktif' || aksi === 'nonaktif') {
      if (aksi === 'nonaktif') {
        if (un === String(sess.username).toLowerCase()) return _err('Tidak dapat menonaktifkan akun sendiri');
        var lain = rows.filter(function (r) { return String(r.Status).toUpperCase() === 'AKTIF' && String(r.Username).toLowerCase() !== un; });
        if (!lain.length) return _err('Harus tersisa minimal satu Admin Pemda aktif');
      }
      sh.getRange(u._row, 6).setValue(aksi === 'aktif' ? 'AKTIF' : 'NONAKTIF');
    } else { return _err('Aksi tidak dikenal'); }
    _pemdaLog(sess.username, 'UBAH_USER_PEMDA', un + ' / ' + aksi);
    return { success: true, message: aksi === 'reset' ? 'Password direset' : (aksi === 'nama' ? 'Nama diperbarui' : (aksi === 'hapus' ? 'Akun dihapus' : 'Status diperbarui')) };
  } catch (e) { return _err(e.message); }
}
function pemdaGantiPasswordSaya(token, passwordLama, passwordBaru) {
  try {
    var sess = _pemdaAuth(token);
    passwordBaru = String(passwordBaru || '');
    if (passwordBaru.length < 8) return _err('Password baru minimal 8 karakter');
    var u = _mRows(PEMDA.SHEETS.USERS).filter(function (r) { return String(r.Username).toLowerCase() === String(sess.username).toLowerCase(); })[0];
    if (!u) return _err('Akun tidak ditemukan');
    if (!_pwCocok(String(passwordLama || ''), u.PasswordHash)) return _err('Password lama salah');
    _mSheet(PEMDA.SHEETS.USERS).getRange(u._row, 3).setValue(_pwHashSimpan(passwordBaru));
    if (!sess.bupati) { try { _krSinkron('@PEMDA', sess.username, passwordBaru, 'SENDIRI'); } catch (eKr) {} }
    _pemdaLog(sess.username, 'GANTI_PASSWORD', '');
    return { success: true, message: 'Password berhasil diganti' };
  } catch (e) { return _err(e.message); }
}
// ══════════════════════════════════════════════════════════════════
// RINGKASAN KEHADIRAN SEMUA OPD (dibaca dasbor Pemda)
// ══════════════════════════════════════════════════════════════════
// Baca baris sheet tenant yang tanggalnya = tglNorm tanpa memuat seluruh sheet (hanya kolom Tanggal dulu).
function _rowsTanggal(sheetName, tglNorm) {
  var sh = _getSheet(sheetName), lr = sh.getLastRow(), lc = sh.getLastColumn();
  if (lr < 2 || lc < 1) return [];
  var hdr = sh.getRange(1, 1, 1, lc).getValues()[0].map(function (x) { return String(x).trim(); });
  var iT = hdr.indexOf('Tanggal');
  if (iT < 0) return [];
  var kol = sh.getRange(2, iT + 1, lr - 1, 1).getValues(), idx = [];
  for (var i = 0; i < kol.length; i++) { if (_normalizeTanggalSafe(kol[i][0]) === tglNorm) idx.push(i + 2); }
  if (!idx.length) return [];
  var runs = [], awal = idx[0], akhir = idx[0];
  for (var k = 1; k < idx.length; k++) {
    if (idx[k] - akhir > 100) { runs.push([awal, akhir]); awal = idx[k]; }
    akhir = idx[k];
  }
  runs.push([awal, akhir]);
  var out = [];
  runs.forEach(function (r) {
    var v = sh.getRange(r[0], 1, r[1] - r[0] + 1, lc).getValues();
    v.forEach(function (row) {
      if (_normalizeTanggalSafe(row[iT]) !== tglNorm) return;
      var o = {};
      for (var j = 0; j < hdr.length; j++) { if (hdr[j]) o[hdr[j]] = (row[j] === null || row[j] === undefined) ? '' : (row[j] instanceof Date ? '' : String(row[j])); }
      out.push(o);
    });
  });
  return out;
}
function _hitungSesi(rows) {
  var c = { hadir: 0, wfh: 0, sakit: 0, izin: 0, dl: 0, cuti: 0, alpha: 0 };
  var map = { HADIR: 'hadir', APEL: 'hadir', WFH: 'wfh', SAKIT: 'sakit', IZIN: 'izin', CUTI: 'cuti', SPT_DL: 'dl', ALPHA: 'alpha' };
  rows.forEach(function (r) { c[map[String(r.JenisApel || '').toUpperCase()] || 'alpha']++; });
  return c;
}
// Hitung ringkasan satu OPD untuk satu tanggal (tenant harus sudah ditetapkan).
function _ringkasOPDHariIni(tgl) {
  var peg = _rows(CONFIG.SHEETS.PEGAWAI).filter(function (p) { return String(p.Status || 'AKTIF').toUpperCase() === 'AKTIF'; });
  var pg = _hitungSesi(_rowsTanggal(CONFIG.SHEETS.APEL_PAGI, tgl));
  var sr = _hitungSesi(_rowsTanggal(CONFIG.SHEETS.APEL_SORE, tgl));
  var foto = _rowsTanggal(CONFIG.SHEETS.FOTO, tgl).filter(function (f) { var st = String(f.StatusFoto || '').toUpperCase(); return !st || st === 'BERHASIL'; });
  var fp = 0, fs = 0;
  foto.forEach(function (f) { var t = String(f.TipeApel || '').toUpperCase(); if (t === 'PAGI') fp = 1; else if (t === 'SORE') fs = 1; });
  var libur = 0;
  try { libur = (_isWeekend(tgl) || _isHariLibur(tgl)) ? 1 : 0; } catch (e) {}
  return [peg.length,
    pg.hadir, pg.wfh, pg.sakit, pg.izin, pg.dl, pg.cuti, pg.alpha,
    sr.hadir, sr.wfh, sr.sakit, sr.izin, sr.dl, sr.cuti, sr.alpha,
    fp, fs, libur];
}
// Perbarui RingkasanHarian untuk tanggal tertentu. kodeList kosong = semua OPD aktif.
// Batas waktu 4,5 menit; sisanya dikerjakan pada putaran berikut (OPD paling lama belum diperbarui didahulukan).
// Kunci urut kronologis dari teks 'dd/MM/yyyy HH:mm:ss' -> 'yyyyMMddHHmmss' ('' bila kosong = paling lama).
function _tsKey(s) {
  var m = String(s || '').match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})/);
  return m ? (m[3] + m[2] + m[1] + m[4] + m[5] + m[6]) : '';
}
function pemdaSinkronRingkasan(tgl, kodeList) {
  if (!_isMulti()) return { success: true, jumlah: 0 };
  // v9.16: bagian LAMBAT (membaca tiap OPD, sampai ~4,5 menit) berjalan di LUAR kunci supaya absen ASN tidak antre.
  // Kunci hanya dipakai saat menulis ke sheet induk (dibaca ulang di dalam kunci -> tidak ada baris OPD ganda).
  try {
    return _sinkronRingkasanInti(tgl, kodeList);
  } catch (e) {
    if (String(e.message).indexOf('sibuk') >= 0) return { success: false, message: 'Sinkron sedang berjalan, coba lagi sebentar.', jumlah: 0, gagal: [], selesai: false };
    throw e;
  }
}
function _sinkronRingkasanInti(tgl, kodeList) {
  tgl = _normalizeTanggalSafe(tgl || _todayStr());
  var mulai = new Date().getTime();
  var sh = _mSheet(PEMDA.SHEETS.RINGKASAN), lr = sh.getLastRow();
  var peta = {};
  if (lr > 1) {
    var kol = sh.getRange(2, 1, lr - 1, 2).getValues();
    for (var i = 0; i < kol.length; i++) { peta[String(kol[i][0]).toUpperCase() + '|' + _normalizeTanggalSafe(kol[i][1])] = i + 2; }
  }
  var lastUp = {};
  if (lr > 1) {
    var up = sh.getRange(2, 1, lr - 1, PEMDA.HEADERS.RINGKASAN.length).getValues();
    for (var u = 0; u < up.length; u++) { if (_normalizeTanggalSafe(up[u][1]) === tgl) lastUp[String(up[u][0]).toUpperCase()] = _tsKey(up[u][20] instanceof Date ? Utilities.formatDate(up[u][20], CONFIG.TIMEZONE, 'dd/MM/yyyy HH:mm:ss') : up[u][20]); }
  }
  var daftar = _opdAktifList();
  if (kodeList && kodeList.length) { daftar = daftar.filter(function (o) { return kodeList.indexOf(o.kode) >= 0; }); }
  daftar.sort(function (a, b) { return String(lastUp[a.kode] || '').localeCompare(String(lastUp[b.kode] || '')); }); // terlama diperbarui didahulukan
  var kumpul = [], jumlah = 0, gagal = [];
  var prev = _TENANT, prevC = _ssCache, prevId = _ssCacheId;
  try {
    for (var d = 0; d < daftar.length; d++) {
      if (new Date().getTime() - mulai > 270000) break;
      var o = daftar[d];
      try {
        _setTenant(o.kode);
        var v = _ringkasOPDHariIni(tgl);
        var baris = [o.kode, tgl].concat(v).concat([_nowStr()]);
        kumpul.push({ kode: o.kode, baris: baris });
        jumlah++;
      } catch (eo) { gagal.push(o.kode + ': ' + eo.message); Logger.log('Sinkron ' + o.kode + ' gagal: ' + eo.message); }
    }
  } finally { _TENANT = prev; _ssCache = prevC; _ssCacheId = prevId; }
  _denganKunci(function () {
    var sh2 = _mSheet(PEMDA.SHEETS.RINGKASAN), lr2 = sh2.getLastRow(), peta2 = {}, baru2 = [];
    if (lr2 > 1) {
      var kol2 = sh2.getRange(2, 1, lr2 - 1, 2).getValues();
      for (var i2 = 0; i2 < kol2.length; i2++) { peta2[String(kol2[i2][0]).toUpperCase() + '|' + _normalizeTanggalSafe(kol2[i2][1])] = i2 + 2; }
    }
    kumpul.forEach(function (it) {
      var pos2 = peta2[String(it.kode).toUpperCase() + '|' + tgl];
      if (pos2) { sh2.getRange(pos2, 1, 1, it.baris.length).setValues([it.baris]); }
      else { baru2.push(it.baris); }
    });
    if (baru2.length) { sh2.getRange(sh2.getLastRow() + 1, 1, baru2.length, baru2[0].length).setValues(baru2); }
    _pangkasRingkasan(sh2);
  }, 25000);
  return { success: true, jumlah: jumlah, gagal: gagal, tanggal: tgl, selesai: jumlah + gagal.length >= daftar.length };
}
// simpan 70 hari terakhir saja
function _pangkasRingkasan(sh) {
  try {
    var lr = sh.getLastRow();
    if (lr < 4000) return;
    var v = sh.getRange(2, 2, lr - 1, 1).getValues(), batas = new Date().getTime() - 70 * 86400000, hapus = 0;
    for (var i = 0; i < v.length; i++) {
      var m = String(v[i][0]).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
      if (m && new Date(+m[3], +m[2] - 1, +m[1]).getTime() < batas) hapus++; else break;
    }
    if (hapus > 0) sh.deleteRows(2, hapus);
  } catch (e) {}
}
// Pemicu tiap 30 menit: hanya bekerja pukul 05:00–19:59 WITA agar hemat kuota.
function triggerSinkronPemda() {
  try {
    if (!_isMulti()) return;
    var jam = parseInt(Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'H'), 10);
    if (jam < 5 || jam > 19) return;
    pemdaSinkronRingkasan(_todayStr());
  } catch (e) { Logger.log('triggerSinkronPemda: ' + e.message); }
}
// Tandai OPD "ada perubahan" setiap ada panggilan yang menulis data; dasbor Pemda lalu menyegarkan OPD tsb otomatis.
function _tandaiKotor(fn) {
  try {
    if (!_isMulti() || !_TENANT) return;
    if (/^(get|pub|validate|login|logout|cek|load|list|export|pemda|masuk|opdStatus)/i.test(fn)) return;
    CacheService.getScriptCache().put('DIRTY_' + _TENANT.kode, '1', 21600);
  } catch (e) {}
}
function _persen(a, b) { return b > 0 ? Math.round(a / b * 1000) / 10 : 0; }
function _barisDashboard(o, r) {
  function n(x) { return parseInt(x, 10) || 0; }
  var total = r ? n(r.TotalPegawai) : 0;
  var pg = r ? { hadir: n(r.PagiHadir), wfh: n(r.PagiWFH), sakit: n(r.PagiSakit), izin: n(r.PagiIzin), dl: n(r.PagiDL), cuti: n(r.PagiCuti), alpha: n(r.PagiAlpha) } : null;
  var sr = r ? { hadir: n(r.SoreHadir), wfh: n(r.SoreWFH), sakit: n(r.SoreSakit), izin: n(r.SoreIzin), dl: n(r.SoreDL), cuti: n(r.SoreCuti), alpha: n(r.SoreAlpha) } : null;
  function sum(s) { return s ? s.hadir + s.wfh + s.sakit + s.izin + s.dl + s.cuti + s.alpha : 0; }
  return {
    kode: o.kode, nama: o.nama, singkat: o.singkat || o.nama, total: total,
    pagi: pg, sore: sr,
    sudahPagi: sum(pg) > 0, sudahSore: sum(sr) > 0,
    persenPagi: pg ? _persen(pg.hadir + pg.wfh, total) : 0, persenSore: sr ? _persen(sr.hadir + sr.wfh, total) : 0,
    fotoPagi: r ? n(r.FotoPagi) === 1 : false, fotoSore: r ? n(r.FotoSore) === 1 : false,
    libur: r ? n(r.LiburAtauWeekend) === 1 : false,
    updatedAt: r ? String(r.UpdatedAt || '') : '', belumSinkron: !r
  };
}
// opsi: { segarkan: true, kode: 'DINKES' }  (segarkan = hitung ulang langsung dari spreadsheet OPD)
function pemdaGetDashboard(token, tanggal, opsi) {
  try {
    _pemdaAuth(token);
    opsi = opsi || {};
    var tgl = _normalizeTanggalSafe(tanggal || _todayStr());
    var info = null;
    if (opsi.segarkan) { info = pemdaSinkronRingkasan(tgl, opsi.kode ? [String(opsi.kode).toUpperCase()] : null); }
    else if (tgl === _todayStr()) {
      // segarkan otomatis hanya OPD yang baru ada inputan sejak sinkron terakhir (hampir real-time)
      var aktifL = _opdAktifList(), cch = CacheService.getScriptCache();
      var got = cch.getAll(aktifL.map(function (x) { return 'DIRTY_' + x.kode; }));
      var kotor = aktifL.filter(function (x) { return got['DIRTY_' + x.kode]; }).slice(0, 15).map(function (x) { return x.kode; });
      if (kotor.length) { info = pemdaSinkronRingkasan(tgl, kotor); cch.removeAll(kotor.map(function (k) { return 'DIRTY_' + k; })); }
    }
    var ring = {};
    _mRows(PEMDA.SHEETS.RINGKASAN).forEach(function (r) { if (r.Tanggal === tgl) ring[String(r.KodeOPD).toUpperCase()] = r; });
    var data = _opdAktifList().map(function (o) { return _barisDashboard(o, ring[o.kode]); });
    data.sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama)); });
    var tot = { opd: data.length, pegawai: 0, hadirPagi: 0, hadirSore: 0, alphaPagi: 0, sudahPagi: 0, sudahSore: 0, fotoPagi: 0, fotoSore: 0 };
    data.forEach(function (d) {
      tot.pegawai += d.total;
      if (d.pagi) { tot.hadirPagi += d.pagi.hadir + d.pagi.wfh; tot.alphaPagi += d.pagi.alpha; }
      if (d.sore) { tot.hadirSore += d.sore.hadir + d.sore.wfh; }
      if (d.sudahPagi) tot.sudahPagi++;
      if (d.sudahSore) tot.sudahSore++;
      if (d.fotoPagi) tot.fotoPagi++;
      if (d.fotoSore) tot.fotoSore++;
    });
    tot.persenPagi = _persen(tot.hadirPagi, tot.pegawai);
    tot.persenSore = _persen(tot.hadirSore, tot.pegawai);
    // v9.2: OPD yang sudah dibuat tetapi belum diaktifkan Admin OPD-nya (belum ikut dihitung di atas)
    var menunggu = _opdSemua().filter(function (o) { return o.status === 'MENUNGGU'; })
      .map(function (o) { return { kode: o.kode, nama: o.nama, singkat: o.singkat || o.nama, adminUtama: o.adminUtama }; });
    tot.menunggu = menunggu.length;
    return { success: true, tanggal: tgl, hari: _hari(tgl), data: data, total: tot, menunggu: menunggu, sinkron: info };
  } catch (e) { return _err(e.message); }
}
// Rekap bulanan semua OPD dari sheet Rekapitulasi masing-masing OPD.
function pemdaGetRekapBulanan(token, bulan, tahun, segarkan) {
  try {
    _pemdaAuth(token);
    bulan = parseInt(bulan, 10); tahun = parseInt(tahun, 10);
    if (!(bulan >= 1 && bulan <= 12) || !(tahun >= 2020 && tahun <= 2100)) return _err('Bulan/tahun tidak valid');
    var ck = 'PEMDA_REKAP_' + tahun + '_' + bulan, cache = CacheService.getScriptCache();
    if (!segarkan) { var raw = cache.get(ck); if (raw) { try { var o0 = JSON.parse(raw); o0.cache = true; return o0; } catch (e0) {} } }
    var mulai = new Date().getTime(), data = [], prev = _TENANT, prevC = _ssCache, prevId = _ssCacheId;
    var daftar = _opdAktifList();
    try {
      daftar.forEach(function (o) {
        var b = { kode: o.kode, nama: o.nama, singkat: o.singkat || o.nama, pegawai: 0, hadir: 0, wfh: 0, sakit: 0, izin: 0, dl: 0, cuti: 0, alpha: 0, ada: false };
        if (new Date().getTime() - mulai > 270000) { b.terlewat = true; data.push(b); return; }
        try {
          _setTenant(o.kode);
          // v9.10: dihitung LANGSUNG dari data apel (tidak lagi bergantung pada sheet Rekapitulasi yang
          // baru terisi setelah admin OPD menekan "Generate Rekap"), dan alpha hanya untuk hari yang sudah lewat.
          var hr = _hitungRekapBulanan(bulan, tahun);
          hr.forEach(function (x) {
            b.pegawai++;
            b.hadir += x.hadir; b.wfh += x.wfh; b.sakit += x.sakit; b.izin += x.izin;
            b.dl += x.dl; b.cuti += x.cuti; b.alpha += x.alpha;
          });
          b.ada = b.pegawai > 0;
        } catch (eo) { b.error = eo.message; }
        var tt = b.hadir + b.wfh + b.sakit + b.izin + b.dl + b.cuti + b.alpha;
        b.persen = _persen(b.hadir + b.wfh, tt);
        data.push(b);
      });
    } finally { _TENANT = prev; _ssCache = prevC; _ssCacheId = prevId; }
    data.sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama)); });
    var t = { pegawai: 0, hadir: 0, wfh: 0, sakit: 0, izin: 0, dl: 0, cuti: 0, alpha: 0 };
    data.forEach(function (d) { Object.keys(t).forEach(function (k) { t[k] += d[k] || 0; }); });
    t.persen = _persen(t.hadir + t.wfh, t.hadir + t.wfh + t.sakit + t.izin + t.dl + t.cuti + t.alpha);
    var out = { success: true, bulan: bulan, tahun: tahun, data: data, total: t, waktu: _nowStr() };
    try { var js = JSON.stringify(out); if (js.length < 90000) cache.put(ck, js, 300); } catch (ec) {}
    return out;
  } catch (e) { return _err(e.message); }
}
function pemdaGetLog(token) {
  try {
    var sessL = _pemdaAuth(token);
    var r = _mRows(PEMDA.SHEETS.LOG).filter(function (x) { return sessL.username === DEV_LABEL || String(x.User || '') !== DEV_LABEL; }), n = r.length, out = r.slice(Math.max(0, n - 100)).reverse()
      .map(function (x) { return { Timestamp: x.Timestamp, User: x.User, Aksi: x.Aksi, Detail: x.Detail }; });
    return { success: true, data: out };
  } catch (e) { return _err(e.message); }
}

// ══════════════════════════════════════════════════════════════════
// v9.2 — AKTIVASI OPD OLEH ADMIN OPD
// ──────────────────────────────────────────────────────────────────
// Alur: (1) Pemda membuat OPD + akun Admin OPD  -> status MENUNGGU
//       (2) Admin OPD login (pilih OPD-nya), mengatur lokasi/konfigurasi, membuat akun ASN
//       (3) Admin OPD menekan "Aktifkan OPD"     -> status AKTIF (ASN dapat login, OPD tampil di dasbor Pemda)
// Pemda tetap dapat mengubah status kapan saja (AKTIF / NONAKTIF / MENUNGGU) lewat Kelola OPD.
// Admin OPD TIDAK dapat membuka kembali OPD yang dinonaktifkan Pemda.
// ══════════════════════════════════════════════════════════════════
function _krMasihPasswordAwal(kode, username) {
  // true bila password admin masih sama dengan password awal yang dicatat Pemda (belum diganti)
  try {
    var un = String(username || '').trim().toLowerCase(), cat = null;
    _mRows(PEMDA.SHEETS.KREDENSIAL).forEach(function (r) {
      if (String(r.KodeOPD || '').trim().toUpperCase() === kode && String(r.Username || '').trim().toLowerCase() === un) cat = r;
    });
    if (!cat) return false;
    var pw = _krDec(cat.PasswordEnc), u = _cariUserTenant(un);
    return !!(pw && u && _pwCocok(pw, u.PasswordHash));
  } catch (e) { return false; }
}
function _cfgAda(key) { try { return String(_getCfgVal(key, '') || '').trim() !== ''; } catch (e) { return false; } }
// Checklist kesiapan OPD untuk Admin OPD. Hanya informasi; tidak memblokir aktivasi.
function opdStatusAktivasi(token) {
  try {
    var s = _auth(token);
    if (String(s.role).toUpperCase() !== 'ADMIN') return _err('Akses ditolak. Hanya Admin OPD.');
    if (!_isMulti() || !_TENANT) return { success: true, multi: false, status: 'AKTIF', cek: [] };
    var info = _opdInfo(_TENANT.kode) || {};
    var peg = _rows(CONFIG.SHEETS.PEGAWAI).filter(function (p) { return String(p.Status || 'AKTIF').toUpperCase() === 'AKTIF'; }).length;
    var asn = _rows(CONFIG.SHEETS.USERS).filter(function (u) { return String(u.Role).toUpperCase() === 'ASN' && String(u.Status).toUpperCase() === 'AKTIF'; }).length;
    var pwAwal = s.viaPemda ? false : _krMasihPasswordAwal(_TENANT.kode, s.username);
    var cek = [
      { kunci: 'password', ok: !pwAwal, teks: 'Password admin sudah diganti dari password awal' },
      { kunci: 'lokasi', ok: _cfgAda('KANTOR_LAT') && _cfgAda('KANTOR_LNG'), teks: 'Titik koordinat lokasi apel sudah diatur (Pengaturan)' },
      { kunci: 'pegawai', ok: peg > 0, teks: 'Data pegawai sudah diisi (' + peg + ' pegawai aktif)' },
      { kunci: 'akun', ok: asn > 0, teks: 'Akun ASN sudah dibuat (' + asn + ' akun aktif)' }
    ];
    return { success: true, multi: true, kode: _TENANT.kode, nama: _TENANT.nama, status: String(info.status || _TENANT.status || ''),
      pegawai: peg, akunASN: asn, cek: cek, bolehAktifkan: String(info.status) === 'MENUNGGU' };
  } catch (e) { return _err(e.message); }
}
function opdAktifkan(token) {
  var lock = _kunciSkrip(), hasil;
  try { lock.waitLock(15000); } catch (el) { return _err('Sistem sedang sibuk, coba lagi.'); }
  try { hasil = _opdAktifkanInti(token); }
  finally { try { lock.releaseLock(); } catch (er) {} }
  // v9.3: sinkron dasbor dijalankan SETELAH kunci dilepas (pemdaSinkronRingkasan memakai kunci yang sama)
  if (hasil && hasil.success && hasil.baruAktif) {
    try { pemdaSinkronRingkasan(_todayStr(), [hasil.kode]); } catch (e2) {}
  }
  if (hasil) { delete hasil.baruAktif; delete hasil.kode; }
  return hasil;
}
function _opdAktifkanInti(token) {
  try {
    var s = _auth(token);
    if (String(s.role).toUpperCase() !== 'ADMIN') return _err('Akses ditolak. Hanya Admin OPD.');
    if (!_isMulti() || !_TENANT) return { success: true, message: 'Mode satu OPD: tidak perlu aktivasi.' };
    var kode = _TENANT.kode, o = _opdSemua().filter(function (x) { return x.kode === kode; })[0];
    if (!o) return _err('OPD tidak ditemukan');
    if (o.status === 'AKTIF') return { success: true, status: 'AKTIF', message: 'OPD sudah aktif.' };
    if (o.status !== 'MENUNGGU') return _err('OPD ini dinonaktifkan oleh Admin Pemda. Hubungi Admin Pemda untuk mengaktifkannya kembali.');
    var sh = _mSheet(PEMDA.SHEETS.OPD);
    sh.getRange(o._row, 6).setValue('AKTIF');
    sh.getRange(o._row, 9).setValue(_nowStr());
    _opdBersihCache(kode);
    _TENANT.status = 'AKTIF';
    try { _suketFolder(); } catch (eFd) { Logger.log('Folder bukti dukung OPD ' + kode + ': ' + eFd.message); }   // v9.16: folder BUKTI_DUKUNG per OPD
    _pemdaLog(s.viaPemda ? s.viaPemda : s.username, 'AKTIVASI_OPD', kode + ' — ' + o.nama + (s.viaPemda ? ' (oleh Admin Pemda via mode admin OPD)' : ' (oleh Admin OPD ' + s.username + ')'));
    try { _log(s.username, 'AKTIVASI_OPD', 'OPD ' + kode + ' diaktifkan'); } catch (e1) {}
    // sinkron ke dasbor Pemda dilakukan oleh opdAktifkan() setelah kunci dilepas
    return { success: true, status: 'AKTIF', baruAktif: true, kode: kode, message: 'OPD "' + o.nama + '" berhasil diaktifkan. ASN kini dapat login dan data absensi tampil di dasbor Pemda.' };
  } catch (e) { return _err(e.message); }
}
// ══════════════════════════════════════════════════════════════════
// v9.2 — DETAIL ABSENSI PER PEGAWAI SATU OPD (dasbor Pemda, hanya-baca)
// ══════════════════════════════════════════════════════════════════
function pemdaGetDetailOPD(token, kode, tanggal) {
  try {
    _pemdaAuth(token);
    return _detailOPDInti(kode, tanggal);
  } catch (e) { return _err(e.message); }
}
// v9.11: inti daftar hadir per pegawai, dipakai bersama oleh Admin Pemda & Tim PIC (Pic.gs)
function _detailOPDInti(kode, tanggal) {
  try {
    kode = String(kode || '').trim().toUpperCase();
    var tgl = _normalizeTanggalSafe(tanggal || _todayStr());
    return _denganTenant(kode, function () {
      var pegawai = _rows(CONFIG.SHEETS.PEGAWAI).filter(function (p) { return String(p.Status || 'AKTIF').toUpperCase() === 'AKTIF'; });
      var pg = {}, sr = {};
      _rowsTanggal(CONFIG.SHEETS.APEL_PAGI, tgl).forEach(function (r) { pg[String(r.NIP || '').trim()] = r; });
      _rowsTanggal(CONFIG.SHEETS.APEL_SORE, tgl).forEach(function (r) { sr[String(r.NIP || '').trim()] = r; });
      var data = pegawai.map(function (p) {
        var nip = String(p.NIP || '').trim(), a = pg[nip], b = sr[nip];
        return { nip: nip, nama: p.Nama || '', jabatan: p.Jabatan || '',
          pagi: a ? { status: String(a.JenisApel || '').toUpperCase(), ket: a.Keterangan || '', oleh: a.InputBy || '' } : null,
          sore: b ? { status: String(b.JenisApel || '').toUpperCase(), ket: b.Keterangan || '', oleh: b.InputBy || '' } : null };
      });
      data = _sortByJenjang(data.map(function (d) { d.Jabatan = d.jabatan; d.Nama = d.nama; return d; })); // v9.3: hasil sort dipakai (sebelumnya terbuang)
      var rp = _hitungSesi(_rowsTanggal(CONFIG.SHEETS.APEL_PAGI, tgl)), rs = _hitungSesi(_rowsTanggal(CONFIG.SHEETS.APEL_SORE, tgl));
      var belumPagi = data.filter(function (d) { return !d.pagi; }).length;
      var belumSore = data.filter(function (d) { return !d.sore; }).length;
      return { success: true, kode: kode, nama: _TENANT.nama, tanggal: tgl, hari: _hari(tgl), total: data.length,
        ringkasPagi: rp, ringkasSore: rs, belumPagi: belumPagi, belumSore: belumSore, data: data };
    });
  } catch (e) { return _err(e.message); }
}
// ══════════════════════════════════════════════════════════════════
// PASANG SEMUA SEKALI KLIK  (jalankan fungsi ini dari editor Apps Script)
// ══════════════════════════════════════════════════════════════════
function pasangSemua() {
  _WEB_MODE = false;
  var L = [];
  var sp = PropertiesService.getScriptProperties();
  try {
    if (!String(sp.getProperty('SALT') || '').trim()) {
      setupLogin();
      L.push('1) setupLogin selesai (SALT dibuat).');
    } else { L.push('1) setupLogin sudah pernah dijalankan (dilewati).'); }
  } catch (e) { L.push('1) setupLogin GAGAL: ' + e.message); }
  try { L.push('2) ' + String(setupPemda()).replace(/\n/g, ' | ')); }
  catch (e2) { L.push('2) setupPemda GAGAL: ' + e2.message); }
  try { L.push('3) ' + buatAdminPemdaMubar()); }
  catch (e3) { L.push('3) Akun Admin Pemda GAGAL: ' + e3.message); }
  try { L.push('4) ' + buatAdminPemdaMunabarat26()); }
  catch (e4) { L.push('4) Akun munabarat26 GAGAL: ' + e4.message); }
  var hasil = '\n=========== HASIL PASANG SEMUA ===========\n' + L.join('\n') + '\n\n' + cekStatusPemda() + '\n==========================================';
  Logger.log(hasil);
  return hasil;
}
function cekStatusPemda() {
  var sp = PropertiesService.getScriptProperties(), L = [];
  L.push('SALT ada            : ' + (!!sp.getProperty('SALT') ? 'YA' : 'TIDAK  <-- jalankan pasangSemua'));
  L.push('Spreadsheet induk   : ' + (sp.getProperty('PEMDA_SPREADSHEET_ID') ? 'ADA' : 'BELUM ADA  <-- jalankan pasangSemua'));
  _multiFlag = null;
  L.push('Mode multi-OPD      : ' + (_isMulti() ? 'AKTIF' : 'TIDAK AKTIF'));
  if (_isMulti()) {
    try { L.push('Akun Admin Pemda    : ' + _mRows(PEMDA.SHEETS.USERS).map(function (u) { return u.Username + ' [' + u.Status + ']'; }).join(', ')); } catch (e) { L.push('Akun Admin Pemda    : ERROR ' + e.message); }
    try { L.push('Daftar OPD          : ' + _opdSemua().map(function (o) { return o.kode + ' [' + o.status + ']'; }).join(', ')); } catch (e2) { L.push('Daftar OPD          : ERROR ' + e2.message); }
  }
  var s = L.join('\n');
  Logger.log(s);
  return s;
}

// ══════════════════════════════════════════════════════════════════
// v9.8 — USER ASN PER OPD (dilihat Admin Pemda)
// Daftar akun ASN sebuah OPD, password awal (bila belum diganti ASN),
// reset ke password awal, dan masuk sebagai ASN.
// Password yang sudah diganti ASN tersimpan sebagai hash dan TIDAK bisa dilihat.
// ══════════════════════════════════════════════════════════════════
function _daftarUserASNTenant() {
  var dpw = '', hDef = '';
  try { dpw = _defaultPw(); if (dpw) hDef = String(_hashPw(dpw)).toLowerCase(); } catch (e) {}
  var out = [];
  _rows(CONFIG.SHEETS.USERS).forEach(function (u) {
    if (String(u.Role || '').trim().toUpperCase() !== 'ASN') return;
    var st = '', pa = '', hs = String(u.PasswordHash || '').trim().toLowerCase();
    if (hDef && hs) { if (hs === hDef) { st = 'AWAL'; pa = dpw; } else st = 'DIGANTI'; }
    out.push({ Username: u.Username, Nama: u.Nama, NIP: u.NIP, UnitKerja: u.UnitKerja, Status: u.Status, LastLogin: u.LastLogin, PwStatus: st, PwAwal: pa });
  });
  return out;
}
function pemdaGetUserOPD(token, kode) {
  try {
    _pemdaAuth(token);
    return _denganTenant(kode, function () {
      var data = _daftarUserASNTenant();
      return { success: true, data: data, total: data.length, pwDefaultAda: !!_defaultPw() };
    });
  } catch (e) { return _err(e.message); }
}
function pemdaResetPasswordASN(token, kode, username) {
  try {
    var sess = _pemdaAuth(token);
    return _denganTenant(kode, function () {
      var dp = _defaultPw();
      if (!dp) return _err('Password default OPD ini belum diisi (Manajemen User > Password Default ASN).');
      var u = _prfCariBarisUser(username);
      if (!u) return _err('User tidak ditemukan');
      if (u.role !== 'ASN') return _err('Reset hanya untuk akun ASN.');
      u.sheet.getRange(u.baris, u.kolHash).setValue(_hashPw(dp));
      SpreadsheetApp.flush();
      try { resetKunciLogin(String(username).trim().toLowerCase()); } catch (e1) {}
      _pemdaLog(sess.username, 'RESET_PASSWORD_ASN', String(kode) + ' / ' + username);
      return { success: true, passwordAwal: dp, message: 'Password ' + username + ' direset ke password awal.' };
    });
  } catch (e) { return _err(e.message); }
}
function pemdaMasukSebagaiASN(token, kode, username) {
  try {
    var sess = _pemdaAuth(token);
    kode = String(kode || '').trim().toUpperCase();
    _setTenant(kode, 'MENUNGGU');
    _siapkanTenant();
    var un = String(username || '').trim().toLowerCase(), found = null;
    _rows(CONFIG.SHEETS.USERS).forEach(function (r) { if (!found && String(r.Username || '').trim().toLowerCase() === un) found = r; });
    if (!found) return _err('User tidak ditemukan');
    if (String(found.Role || '').trim().toUpperCase() !== 'ASN') return _err('Hanya untuk akun ASN.');
    var t = _genSecureToken();
    var obj = {
      token: t, username: String(found.Username), nama: String(found.Nama || ''), role: 'ASN',
      nip: String(found.NIP || ''), unitKerja: String(found.UnitKerja || ''),
      loginAt: new Date().getTime(), userHash: _hashPw(String(found.Username) + CONFIG.SALT),
      impersonasi: 'pemda:' + sess.username, opd: kode, opdNama: _TENANT.nama, viaPemda: sess.username
    };
    _sessionCache().put('SESS_' + t, JSON.stringify(obj), CONFIG.SESSION_EXPIRY);
    try { _log('pemda:' + sess.username, 'LIHAT_SEBAGAI_ASN', 'Admin Pemda membuka mode ASN ' + found.Username); } catch (e1) {}
    _pemdaLog(sess.username, 'MASUK_SEBAGAI_ASN', kode + ' / ' + found.Username);
    return { success: true, token: t, user: { username: obj.username, nama: obj.nama, role: 'ASN', nip: obj.nip, unitKerja: obj.unitKerja,
      opd: kode, opdNama: _TENANT.nama, opdStatus: _TENANT.status || '', impersonasi: obj.impersonasi } };
  } catch (e) { return _err(e.message); }
}
// ══════════════════════════════════════════════════════════════════
// v9.12 — DAFTAR AKUN & PASSWORD ADMIN (Admin Pemda) + TIM PENGEMBANG
// ──────────────────────────────────────────────────────────────────
// • Daftar seluruh akun Admin OPD & PIC beserta password-nya (tombol mata di tampilan).
//   Password dibaca dari salinan TERENKRIPSI di sheet KredensialOPD (lihat _krEnc/_krDec).
//   Akun yang dibuat sebelum fitur ini, atau yang password-nya sudah diganti pemiliknya sendiri,
//   tidak dapat ditampilkan -> Pemda cukup menekan "Atur" untuk menetapkan password baru.
//   Kode khusus pada kolom KodeOPD: '@PIC' = akun PIC, '@PEMDA' = akun Admin Pemda.
// • Tim Pengembang: SATU akun, masuk lewat login Pemda dengan user & password tersendiri yang
//   disimpan di Script Properties (DEV_USERNAME, DEV_PWHASH). Tidak ada di sheet PemdaUsers, jadi
//   tidak tampil di daftar akun Pemda. Hak: semua hak Admin Pemda + menu Tim Pengembang
//   (membuat/mengelola akun Admin Pemda, melihat password-nya). Admin Pemda TIDAK bisa
//   memakai fungsi dev* (ditolak server). Aktivitas pengembang tetap tercatat di PemdaLog
//   dengan label "Tim Pengembang" (username aslinya tidak ditampilkan).
// PASANG: jalankan setupDeveloper('usernameDev', 'PasswordKuat123') SEKALI dari editor Apps Script.
// ══════════════════════════════════════════════════════════════════
var DEV_LABEL = 'Tim Pengembang';
function _devUsername() { try { return String(PropertiesService.getScriptProperties().getProperty('DEV_USERNAME') || '').trim().toLowerCase(); } catch (e) { return ''; } }
function _devPwHash() { try { return String(PropertiesService.getScriptProperties().getProperty('DEV_PWHASH') || '').trim().toLowerCase(); } catch (e) { return ''; } }
function _devValid(s) { var u = _devUsername(); return !!(u && _devPwHash() && s && String(s.username || '').trim().toLowerCase() === u); }
// Otorisasi fungsi khusus Tim Pengembang (Admin Pemda biasa ditolak)
function _devAuth(token) {
  var s = _auth(token);
  if (String(s.role).toUpperCase() !== PEMDA.ROLE || s.viaPemda || !s.dev || !_devValid(s)) throw new Error('Akses ditolak. Hanya Tim Pengembang.');
  var sd = JSON.parse(JSON.stringify(s)); sd.username = DEV_LABEL; sd.nama = DEV_LABEL;
  return sd;
}
function setupDeveloper(username, passwordBaru) {
  _WEB_MODE = false;
  var un = String(username || '').trim().toLowerCase(), pw = String(passwordBaru || '');
  if (!/^[a-z0-9._-]{4,30}$/.test(un)) throw new Error('Username 4-30 karakter (huruf kecil, angka, titik, minus, garis bawah).');
  if (!String(_prop('SALT') || '').trim()) throw new Error('SALT belum ada. Jalankan setupLogin() dulu.');
  if (_isMulti() && _mRows(PEMDA.SHEETS.USERS).some(function (u) { return String(u.Username).trim().toLowerCase() === un; })) throw new Error('Username sudah dipakai akun Admin Pemda. Pilih username lain.');
  var acak = false;
  if (!pw) { pw = _genPasswordAcak(12); acak = true; }
  if (pw.length < 8) throw new Error('Password minimal 8 karakter');
  var sp = PropertiesService.getScriptProperties();
  sp.setProperty('DEV_USERNAME', un); sp.setProperty('DEV_PWHASH', _pwHashSimpan(pw));
  try { CacheService.getScriptCache().remove(_loginLockKey(PEMDA.KODE_LOGIN + ':' + un)); } catch (e) {}
  var msg = 'AKUN TIM PENGEMBANG DISET -> username: ' + un + (acak ? '   password: ' + pw + '   (catat!)' : '   (password sesuai yang Anda isi)') + '. Login lewat halaman Login Super Admin Pemda.';
  Logger.log(msg); return msg;
}
function _loginDev(username, password) {
  var rl;
  try { rl = _checkLoginRateLimit(PEMDA.KODE_LOGIN + ':' + username); } catch (le) { return _err(le.message); }
  var ok = _devPwHash() && _pwCocok(password, _devPwHash());
  if (!ok) { try { _recordFailedLogin(rl, username); } catch (le2) { return _err(le2.message); } return _err('Username atau password salah'); }
  try { _clearFailedLogin(rl); } catch (ce) {}
  var token = _genSecureToken();
  var sess = { token: token, username: username, nama: DEV_LABEL, role: PEMDA.ROLE, dev: true, nip: '', unitKerja: 'PEMDA',
    opd: '', opdNama: PEMDA.NAMA, loginAt: new Date().getTime(), userHash: _hashPw(username + CONFIG.SALT) };
  _sessionCache().put('SESS_' + token, JSON.stringify(sess), CONFIG.SESSION_EXPIRY);
  _pemdaLog(DEV_LABEL, 'LOGIN_DEV', 'Login Tim Pengembang');
  return { success: true, token: token, user: { username: username, nama: DEV_LABEL, role: PEMDA.ROLE, dev: true, nip: '', unitKerja: 'PEMDA', opd: '', opdNama: PEMDA.NAMA } };
}
function devGantiPasswordSaya(token, passwordLama, passwordBaru) {
  try {
    _devAuth(token);
    passwordBaru = String(passwordBaru || '');
    if (passwordBaru.length < 8) return _err('Password baru minimal 8 karakter');
    if (!_pwCocok(String(passwordLama || ''), _devPwHash())) return _err('Password lama salah');
    PropertiesService.getScriptProperties().setProperty('DEV_PWHASH', _pwHashSimpan(passwordBaru));
    _pemdaLog(DEV_LABEL, 'GANTI_PASSWORD_DEV', '');
    return { success: true, message: 'Password berhasil diganti' };
  } catch (e) { return _err(e.message); }
}
function _krHapus(kode, username) {
  kode = String(kode || '').trim().toUpperCase(); var un = String(username || '').trim().toLowerCase();
  var sh = _mSheet(PEMDA.SHEETS.KREDENSIAL), rows = _mRows(PEMDA.SHEETS.KREDENSIAL);
  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i].KodeOPD || '').trim().toUpperCase() === kode && String(rows[i].Username || '').trim().toLowerCase() === un) sh.deleteRow(rows[i]._row);
  }
}
function _krIndex() {
  var m = {};
  _mRows(PEMDA.SHEETS.KREDENSIAL).forEach(function (r) { m[String(r.KodeOPD || '').trim().toUpperCase() + '|' + String(r.Username || '').trim().toLowerCase()] = r; });
  return m;
}
// Status salinan password untuk satu akun. Password hanya diberikan bila masih cocok dengan hash akun.
function _krStatus(idx, kode, un, hash) {
  var cat = idx[String(kode).toUpperCase() + '|' + String(un || '').trim().toLowerCase()];
  var h = { tersedia: false, password: '', alasan: '', diperbarui: '', oleh: '' };
  if (!cat) { h.alasan = 'BELUM_TERCATAT'; return h; }
  h.diperbarui = cat.UpdatedAt || ''; h.oleh = cat.UpdatedBy || '';
  var pw = ''; try { pw = _krDec(cat.PasswordEnc); } catch (e) { pw = ''; }
  if (!pw) { h.alasan = 'RUSAK'; return h; }
  if (!_pwCocok(pw, hash)) { h.alasan = 'SUDAH_DIGANTI'; return h; }
  h.tersedia = true; h.password = pw; return h;
}
// Daftar seluruh akun Admin OPD + PIC (user & password) untuk Admin Pemda / Tim Pengembang
function pemdaDaftarKredensial(token) {
  try {
    var sess = _pemdaAuth(token), idx = _krIndex(), out = [], mulai = new Date().getTime(), terlewat = 0;
    var opd = _opdSemua(), nm = {};
    opd.sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama)); });
    opd.forEach(function (o) { nm[o.kode] = o.singkat || o.nama; });
    opd.forEach(function (o) {
      if (new Date().getTime() - mulai > 240000) { terlewat++; return; }
      try {
        _denganTenant(o.kode, function () {
          _rows(CONFIG.SHEETS.USERS).forEach(function (u) {
            if (String(u.Role || '').toUpperCase() !== 'ADMIN') return;
            var k = _krStatus(idx, o.kode, u.Username, u.PasswordHash);
            out.push({ jenis: 'ADMIN_OPD', kode: o.kode, area: o.singkat || o.nama, nama: u.Nama, username: u.Username, status: u.Status,
              tersedia: k.tersedia, password: k.password, alasan: k.alasan, diperbarui: k.diperbarui });
          });
        });
      } catch (eo) {
        out.push({ jenis: 'ADMIN_OPD', kode: o.kode, area: o.singkat || o.nama, nama: '', username: '', status: '', tersedia: false, password: '', alasan: 'ERROR', galat: eo.message });
      }
    });
    _picRows().forEach(function (r) {
      var k = _krStatus(idx, '@PIC', r.Username, r.PasswordHash), ks = _picKodeList(r.OPDDiawasi);
      out.push({ jenis: 'PIC', kode: '', area: ks.map(function (c) { return nm[c] || c; }).join(', ') || '—', nama: r.Nama, username: r.Username, status: r.Status,
        tersedia: k.tersedia, password: k.password, alasan: k.alasan, diperbarui: k.diperbarui });
    });
    _pemdaLog(sess.username, 'LIHAT_DAFTAR_KREDENSIAL', out.length + ' akun');
    return { success: true, data: out, terlewat: terlewat };
  } catch (e) { return _err(e.message); }
}
// ── Khusus Tim Pengembang ───────────────────────────────────────────
function devGetAkunPemda(token) {
  try {
    var sess = _devAuth(token), idx = _krIndex();
    var data = _mRows(PEMDA.SHEETS.USERS).map(function (u) {
      var k = _krStatus(idx, '@PEMDA', u.Username, u.PasswordHash);
      return { Username: u.Username, Nama: u.Nama, Status: u.Status, CreatedAt: u.CreatedAt, LastLogin: u.LastLogin,
        tersedia: k.tersedia, password: k.password, alasan: k.alasan };
    });
    _pemdaLog(sess.username, 'LIHAT_AKUN_PEMDA', data.length + ' akun');
    return { success: true, data: data };
  } catch (e) { return _err(e.message); }
}
function devRingkasan(token) {
  try {
    _devAuth(token);
    var opd = _opdSemua(), c = { AKTIF: 0, MENUNGGU: 0, NONAKTIF: 0 };
    opd.forEach(function (o) { c[o.status] = (c[o.status] || 0) + 1; });
    var pic = _picRows(), pem = _mRows(PEMDA.SHEETS.USERS);
    return { success: true, opdTotal: opd.length, opdAktif: c.AKTIF, opdMenunggu: c.MENUNGGU, opdNonaktif: c.NONAKTIF,
      picTotal: pic.length, picAktif: pic.filter(function (r) { return String(r.Status).toUpperCase() === 'AKTIF'; }).length,
      pemdaTotal: pem.length, pemdaAktif: pem.filter(function (r) { return String(r.Status).toUpperCase() === 'AKTIF'; }).length };
  } catch (e) { return _err(e.message); }
}

// ══════════════════════════════════════════════════════════════════
// v9.19 — PEMANTAUAN & PERBAIKAN SISTEM (khusus Tim Pengembang)
// Dipakai kartu "Pemantauan Sistem", "Uji Tiap OPD" dan "Perbaikan Sistem" di panel pemda-dev.
// Semuanya hanya-baca kecuali aksi bertanda ubah=true pada devDaftarPerbaikan().
// ══════════════════════════════════════════════════════════════════
// Waktu "dd/MM/yyyy HH:mm:ss" (zona Asia/Makassar = UTC+8) atau objek Date -> milidetik epoch
function _devWaktuMs(v) {
  if (v instanceof Date) return v.getTime();
  var m = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(String(v || '').trim());
  if (!m) return 0;
  return Date.UTC(+m[3], +m[2] - 1, +m[1], +(m[4] || 0) - 8, +(m[5] || 0), +(m[6] || 0));
}
function devPantauSistem(token) {
  try {
    _devAuth(token);
    var d = {
      opd: { total: 0, aktif: 0, menunggu: 0, nonaktif: 0 },
      hariIni: { sudahPagi: 0, sudahSore: 0 },
      aktivitas: { total24: 0, bermasalah24: 0, top: [], terbaru: [] },
      performa: [], drive: {}, trigger: [], triggerPenting: [], konfigurasi: [],
      waktuServer: _nowStr(), zona: CONFIG.TIMEZONE
    };
    function ukur(nama, fn, ketFn) {
      var t = new Date().getTime();
      try {
        var r = fn();
        d.performa.push({ nama: nama, ok: true, ms: new Date().getTime() - t, ket: ketFn ? ketFn(r) : '' });
        return r;
      } catch (e) {
        d.performa.push({ nama: nama, ok: false, ms: new Date().getTime() - t, ket: e.message });
        return null;
      }
    }
    // 1) OPD
    var opd = ukur('Daftar OPD (spreadsheet induk)', _opdSemua, function (r) { return r.length + ' OPD terdaftar'; }) || [];
    d.opd.total = opd.length;
    opd.forEach(function (o) {
      if (o.status === 'AKTIF') d.opd.aktif++; else if (o.status === 'MENUNGGU') d.opd.menunggu++; else d.opd.nonaktif++;
    });
    // 2) Ringkasan hari ini
    var ring = ukur('Ringkasan kehadiran hari ini', function () { return _mRows(PEMDA.SHEETS.RINGKASAN); }, function (r) { return r.length + ' baris ringkasan'; }) || [];
    var hari = _todayStr(), n = function (x) { return Number(x) || 0; };
    ring.forEach(function (r) {
      if (String(r.Tanggal) !== hari) return;
      var pagi = n(r.PagiHadir) + n(r.PagiWFH) + n(r.PagiSakit) + n(r.PagiIzin) + n(r.PagiDL) + n(r.PagiCuti);
      var sore = n(r.SoreHadir) + n(r.SoreWFH) + n(r.SoreSakit) + n(r.SoreIzin) + n(r.SoreDL) + n(r.SoreCuti);
      if (pagi > 0) d.hariIni.sudahPagi++;
      if (sore > 0) d.hariIni.sudahSore++;
    });
    // 3) Log Pemda 24 jam terakhir
    ukur('Log aktivitas Pemda', function () {
      var sh = _mSheet(PEMDA.SHEETS.LOG), lr = sh.getLastRow();
      if (lr < 2) return 0;
      var awal = Math.max(2, lr - 1999);
      var v = sh.getRange(awal, 1, lr - awal + 1, 5).getValues();
      var batas = new Date().getTime() - 24 * 3600 * 1000, hitung = {}, daftar = [];
      v.forEach(function (r) {
        var w = _devWaktuMs(r[1]);
        if (!w || w < batas) return;
        var aksi = String(r[3] || '');
        d.aktivitas.total24++;
        if (/GAGAL|ERROR|DITOLAK|SALAH/i.test(aksi)) d.aktivitas.bermasalah24++;
        hitung[aksi] = (hitung[aksi] || 0) + 1;
        daftar.push({
          waktu: r[1] instanceof Date ? Utilities.formatDate(r[1], CONFIG.TIMEZONE, 'dd/MM/yyyy HH:mm:ss') : String(r[1]),
          user: String(r[2] || ''), aksi: aksi, detail: String(r[4] || '').substring(0, 120)
        });
      });
      d.aktivitas.top = Object.keys(hitung).map(function (k) { return { aksi: k, jumlah: hitung[k] }; })
        .sort(function (a, b) { return b.jumlah - a.jumlah; }).slice(0, 8);
      d.aktivitas.terbaru = daftar.slice(-10).reverse();
      return d.aktivitas.total24;
    }, function (r) { return r + ' entri / 24 jam'; });
    // 4) Penyimpanan Drive
    try {
      var pakai = DriveApp.getStorageUsed(), batasDrive = DriveApp.getStorageLimit();
      d.drive = { pakai: pakai, batas: batasDrive, persen: batasDrive > 0 ? Math.round(pakai / batasDrive * 1000) / 10 : 0 };
    } catch (eD) { d.drive = { error: eD.message }; }
    // 5) Trigger
    var tr = [];
    try { tr = ScriptApp.getProjectTriggers().map(function (t) { return { fungsi: t.getHandlerFunction() }; }); } catch (eT) {}
    d.trigger = tr;
    var penting = ['triggerAlphaHarian', 'triggerRekapBulanan', 'triggerBackupBulanan'];
    if (_isMulti()) penting.push('triggerSinkronPemda');
    d.triggerPenting = penting.map(function (f) {
      return { fungsi: f, ada: tr.some(function (t) { return t.fungsi === f; }) };
    });
    // 6) Konfigurasi (hanya ada/tidak; nilai TIDAK dikirim)
    [['SALT', ''], ['PEMDA_SPREADSHEET_ID', ''], ['FOLDER_ID', 'opsional'], ['DEFAULT_PASSWORD', ''],
     ['KRED_KEY', 'dibuat otomatis'], ['DEV_USERNAME', ''], ['DEV_PWHASH', ''],
     ['PAGES_URL', 'opsional (GitHub Pages)'], ['RP_ID', 'opsional (biometrik)'], ['ORIGIN_DIIZINKAN', 'opsional (biometrik)']
    ].forEach(function (k) {
      var ada = !!_prop(k[0]);
      d.konfigurasi.push({ nama: k[0], ada: ada, catatan: ada ? '' : k[1] });
    });
    return { success: true, data: d };
  } catch (e) { return _err(e.message); }
}
function devPantauOPD(token) {
  try {
    _devAuth(token);
    var t0 = new Date().getTime(), BATAS_MS = 270000, hasil = [];
    _opdSemua().filter(function (o) { return o.status === 'AKTIF'; }).forEach(function (o) {
      var item = { kode: o.kode, nama: o.nama, ms: null, pegawai: 0, suketDraft: 0, suketTerkirim: 0 };
      if (new Date().getTime() - t0 > BATAS_MS) { item.error = 'dilewati (batas waktu uji)'; hasil.push(item); return; }
      var t = new Date().getTime();
      try {
        _denganTenant(o.kode, function () {
          var peg = _rows(CONFIG.SHEETS.PEGAWAI);
          item.ms = new Date().getTime() - t;
          item.pegawai = peg.filter(function (p) {
            var st = String(p.Status === undefined ? 'AKTIF' : p.Status).trim().toUpperCase();
            return st === 'AKTIF' || st === '';
          }).length;
          try {
            _rows(CONFIG.SHEETS.SUKET).forEach(function (s) {
              var st = String(s.Status || '').trim().toUpperCase();
              if (st === 'DRAFT') item.suketDraft++; else if (st === 'TERKIRIM') item.suketTerkirim++;
            });
          } catch (eS) {}
        });
      } catch (e) {
        item.ms = new Date().getTime() - t;
        item.error = String(e.message || e).substring(0, 120);
      }
      hasil.push(item);
    });
    return { success: true, data: hasil, durasiMs: new Date().getTime() - t0 };
  } catch (e) { return _err(e.message); }
}
// Daftar aksi perawatan yang boleh dijalankan dari menu (daftar putih; tidak ada eksekusi bebas)
function devDaftarPerbaikan(token) {
  try {
    _devAuth(token);
    return { success: true, data: [
      { id: 'versi', label: 'Cek versi backend', ket: 'Menampilkan penanda versi Code.gs yang sedang berjalan (untuk memastikan deploy terbaru aktif).', ubah: false },
      { id: 'status_pemda', label: 'Status modul Pemda', ket: 'Memeriksa SALT, spreadsheet induk, mode multi-OPD, akun Admin Pemda dan daftar OPD.', ubah: false },
      { id: 'audit_api', label: 'Audit pemeriksaan sesi API', ket: 'Mendaftar fungsi API tanpa pemeriksaan sesi/peran (yang menulis data diutamakan).', ubah: false },
      { id: 'bersihkan_cache', label: 'Bersihkan cache daftar OPD', ket: 'Membuang cache daftar OPD agar perubahan terbaca ulang dari spreadsheet induk.', ubah: true },
      { id: 'pasang_trigger', label: 'Pasang ulang trigger otomatis', ket: 'Menghapus SEMUA trigger proyek lalu memasang ulang (alpha 23:00, rekap & cadangan bulanan, sinkron Pemda).', ubah: true }
    ] };
  } catch (e) { return _err(e.message); }
}
function devJalankanPerbaikan(token, id, param) {
  try {
    _devAuth(token);
    id = String(id || '').trim();
    var t0 = new Date().getTime(), out = '';
    if (id === 'versi') {
      out = 'Versi backend: ' + versiBackend();
    } else if (id === 'status_pemda') {
      out = cekStatusPemda();
    } else if (id === 'audit_api') {
      var a = auditAPIFuncs();
      out = 'TANPA pemeriksaan sesi (' + a.tanpaSesi.length + '):\n' + (a.tanpaSesi.join('\n') || '-') +
        '\n\nBER-SESI tanpa pemeriksaan peran (' + a.tanpaPeran.length + '):\n' + (a.tanpaPeran.join('\n') || '-');
    } else if (id === 'bersihkan_cache') {
      _opdBersihCache();
      _opdSemua().forEach(function (o) { _opdBersihCache(o.kode); });
      out = 'Cache daftar OPD dibersihkan.';
    } else if (id === 'pasang_trigger') {
      out = setupTriggers().message;
    } else {
      return _err('Aksi tidak dikenal: ' + id);
    }
    _pemdaLog(DEV_LABEL, 'DEV_PERBAIKAN', id + (param ? ' (' + String(param).substring(0, 60) + ')' : ''));
    return { success: true, message: out, durasi: Math.round((new Date().getTime() - t0) / 100) / 10 };
  } catch (e) { return _err(e.message); }
}

// ══════════════════════════════════════════════════════════════════
// v9.18 — ALAT PERBAIKAN LOGIN ADMIN PEMDA (jalankan MANUAL dari editor Apps Script)
//  1) Diagnosa saja (tidak mengubah data) + uji password:  diagnosaLoginPemda('munabarat26', 'munabarat26')
//  2) Perbaiki + atur password (min. 8 karakter) + uji login: perbaikiLoginPemda('munabarat26', 'PasswordBaru123')
//  Hasil ada di "Execution log". Setelah berhasil masuk, segera ganti password lewat menu aplikasi.
// ══════════════════════════════════════════════════════════════════
// Kolom (nomor 1..n) berdasarkan NAMA header, bukan posisi tetap.
function _plKolom(sh) {
  var lc = sh.getLastColumn(), m = {};
  if (lc < 1) return m;
  var h = sh.getRange(1, 1, 1, lc).getValues()[0];
  for (var i = 0; i < h.length; i++) {
    var k = String(h[i]).trim();
    if (k && m[k] === undefined) m[k] = i + 1;
  }
  return m;
}
function _plFormatHash(s) {
  s = String(s || '').trim();
  if (!s) return 'KOSONG';
  if (typeof _pwAdalahV2 === 'function' && _pwAdalahV2(s)) return 'v2 (PBKDF2)';
  if (/^[0-9a-f]{64}$/i.test(s)) return 'lama (SHA-256)';
  return 'TIDAK DIKENAL (panjang ' + s.length + ')';
}

// Pemeriksaan prasyarat. Mengembalikan { ok, sh, kol } dan mengisi array L dengan laporan.
function _plPeriksa(L, un) {
  _WEB_MODE = false;
  _multiFlag = null;
  _masterCache = null;
  var sp = PropertiesService.getScriptProperties(), ok = true;
  var salt = String(sp.getProperty('SALT') || '').trim();
  if (!salt) { L.push('❌ Script Property SALT kosong. Pulihkan SALT LAMA (jangan buat baru), lalu ulangi.'); ok = false; }
  else L.push('✅ SALT terisi (' + salt.length + ' karakter). Bila SALT ini berbeda dari SALT saat akun dibuat, semua password lama tidak akan cocok.');
  if (!String(sp.getProperty('PEMDA_SPREADSHEET_ID') || '').trim()) { L.push('❌ PEMDA_SPREADSHEET_ID kosong. Jalankan setupPemda() atau isi Script Property ini.'); ok = false; }
  else L.push('✅ PEMDA_SPREADSHEET_ID terisi');
  var fungsi = [['_pwCocok (Keamanan.gs)', typeof _pwCocok === 'function'], ['_pwHashSimpan (Keamanan.gs)', typeof _pwHashSimpan === 'function'], ['_denganKunci (Kunci.gs)', typeof _denganKunci === 'function']];
  fungsi.forEach(function (f) { if (!f[1]) { L.push('❌ Fungsi ' + f[0] + ' tidak ditemukan -> file tersebut belum/ tidak ikut terpasang di proyek.'); ok = false; } });
  if (!ok) return { ok: false };
  var sh;
  try { sh = _mSheet(PEMDA.SHEETS.USERS); } catch (e) { L.push('❌ Sheet ' + PEMDA.SHEETS.USERS + ' tidak bisa dibuka: ' + e.message); return { ok: false }; }
  var kol = _plKolom(sh);
  var wajib = ['Username', 'PasswordHash', 'Status', 'Role'];
  var hilang = wajib.filter(function (k) { return !kol[k]; });
  if (hilang.length) { L.push('❌ Header sheet ' + PEMDA.SHEETS.USERS + ' tidak lengkap, kolom hilang: ' + hilang.join(', ') + '. Baris 1 harus: ' + PEMDA.HEADERS.USERS.join(' | ')); return { ok: false }; }
  L.push('✅ Sheet ' + PEMDA.SHEETS.USERS + ' ada, kolom wajib lengkap');
  // Fungsi lain di Pemda.gs menulis ke kolom 3 (hash), 6 (status), 8 (LastLogin) secara tetap.
  var tetap = { PasswordHash: 3, Status: 6, LastLogin: 8 };
  Object.keys(tetap).forEach(function (k) {
    if (kol[k] && kol[k] !== tetap[k]) L.push('⚠️ Kolom ' + k + ' ada di kolom ' + kol[k] + ', padahal kode menulis ke kolom ' + tetap[k] + '. Kembalikan urutan kolom sesuai header standar.');
  });
  // Daftar akun
  var rows = _mRows(PEMDA.SHEETS.USERS), hitung = {};
  rows.forEach(function (r) { var k = String(r.Username || '').trim().toLowerCase(); hitung[k] = (hitung[k] || 0) + 1; });
  L.push('Akun di ' + PEMDA.SHEETS.USERS + ' (' + rows.length + '):');
  rows.forEach(function (r) {
    var k = String(r.Username || '').trim().toLowerCase();
    L.push('   - ' + r.Username + ' | status=' + r.Status + ' | role=' + r.Role + ' | hash=' + _plFormatHash(r.PasswordHash) + (hitung[k] > 1 ? ' | ⚠️ USERNAME GANDA (baris pertama yang dipakai login)' : ''));
  });
  // Bentrok dengan akun Tim Pengembang
  var du = _devUsername();
  if (du && un && du === un) {
    L.push('❌ Username "' + un + '" sama dengan DEV_USERNAME (akun Tim Pengembang). Login akan diarahkan ke akun pengembang dan memakai DEV_PWHASH, bukan sheet. Pakai username Admin Pemda lain, atau atur ulang akun pengembang dengan setupDeveloper(usernameLain, password).');
    return { ok: false };
  }
  try {
    var kunci = CacheService.getScriptCache().get(_loginLockKey(PEMDA.KODE_LOGIN + ':' + un));
    if (kunci) { var d = JSON.parse(kunci); L.push('ℹ️ Percobaan gagal tercatat untuk "' + un + '": ' + (d.count || 0) + (d.lockedAt ? ' (TERKUNCI)' : '')); }
  } catch (eC) {}
  return { ok: true, sh: sh, kol: kol, rows: rows };
}

// Diagnosa saja. passwordUji opsional: bila diisi, dilaporkan cocok/tidak dengan hash tersimpan.
function diagnosaLoginPemda(username, passwordUji) {
  var L = [], un = String(username || 'munabarat26').trim().toLowerCase();
  var k = _plPeriksa(L, un);
  if (k.ok) {
    var ada = k.rows.filter(function (r) { return String(r.Username || '').trim().toLowerCase() === un; })[0];
    if (!ada) L.push('❌ Akun "' + un + '" TIDAK ADA di ' + PEMDA.SHEETS.USERS + '. Jalankan perbaikiLoginPemda("' + un + '", "PasswordBaru123") untuk membuatnya.');
    else {
      if (String(ada.Status || '').trim().toUpperCase() !== 'AKTIF') L.push('❌ Status akun "' + un + '" = "' + ada.Status + '" (harus AKTIF).');
      if (String(ada.Role || '').trim().toUpperCase() !== PEMDA.ROLE) L.push('⚠️ Role akun "' + un + '" = "' + ada.Role + '" (seharusnya ' + PEMDA.ROLE + ').');
      if (passwordUji !== undefined && passwordUji !== null && String(passwordUji) !== '') {
        var cocok = false;
        try { cocok = _pwCocok(String(passwordUji), ada.PasswordHash); } catch (eP) { L.push('❌ Pencocokan hash error: ' + eP.message); }
        L.push(cocok ? '✅ Password uji COCOK dengan hash tersimpan.' : '❌ Password uji TIDAK cocok dengan hash tersimpan (password berbeda, atau SALT berubah sejak akun dibuat).');
      }
    }
  }
  var teks = '\n===== DIAGNOSA LOGIN PEMDA =====\n' + L.join('\n') + '\n================================';
  Logger.log(teks);
  return teks;
}

// Perbaiki: pastikan akun ada, AKTIF, ber-role ADMIN_PEMDA, dengan password baru; buka kunci login;
// lalu uji login sungguhan lewat fungsi login() yang sama dengan yang dipakai halaman web.
function perbaikiLoginPemda(username, passwordBaru) {
  // Dijalankan lewat tombol Run tanpa isian -> perbaiki kedua akun Admin Pemda dengan password bawaan di perbaikiLoginPemdaSemua().
  if (!username && !passwordBaru) return perbaikiLoginPemdaSemua();
  var L = [], un = String(username || 'munabarat26').trim().toLowerCase(), pw = String(passwordBaru || '');
  if (pw.length < 8) throw new Error('Password minimal 8 karakter. Contoh: perbaikiLoginPemda("' + un + '", "PasswordBaru123")');
  var k = _plPeriksa(L, un);
  if (!k.ok) { var t0 = '\n===== PERBAIKI LOGIN PEMDA (DIHENTIKAN) =====\n' + L.join('\n') + '\n=============================================='; Logger.log(t0); return t0; }
  if (k.rows.some(function (r) { return String(r.Username || '').trim().toLowerCase() === un && String(r.Role || '').trim().toUpperCase() === BUPATI.ROLE; })) {
    throw new Error('Username ini milik Bupati. Pakai resetPasswordBupati("PasswordBaru123").');
  }
  var sh = k.sh, kol = k.kol, hash = _pwHashSimpan(pw), dipakai = 0;
  k.rows.forEach(function (r) {
    if (String(r.Username || '').trim().toLowerCase() !== un) return;
    sh.getRange(r._row, kol.PasswordHash).setNumberFormat('@').setValue(hash);
    sh.getRange(r._row, kol.Status).setValue('AKTIF');
    if (kol.Role) sh.getRange(r._row, kol.Role).setValue(PEMDA.ROLE);
    dipakai++;
  });
  if (dipakai) L.push('🔧 Akun "' + un + '" diperbarui (' + dipakai + ' baris): password diatur ulang, status AKTIF, role ' + PEMDA.ROLE + '.');
  else {
    var lebar = sh.getLastColumn(), baris = [], nilai = {
      ID: _genID(), Username: un, PasswordHash: hash, Nama: 'Administrator Pemda Muna Barat',
      Role: PEMDA.ROLE, Status: 'AKTIF', CreatedAt: _nowStr(), LastLogin: ''
    };
    for (var i = 0; i < lebar; i++) baris.push('');
    Object.keys(nilai).forEach(function (h) { if (kol[h]) baris[kol[h] - 1] = nilai[h]; });
    sh.appendRow(baris);
    L.push('🔧 Akun "' + un + '" TIDAK ADA -> dibuat baru dengan password yang Anda berikan.');
  }
  try { CacheService.getScriptCache().remove(_loginLockKey(PEMDA.KODE_LOGIN + ':' + un)); L.push('🔧 Kunci login (percobaan gagal) untuk "' + un + '" dibuka.'); } catch (eK) {}
  // Uji end-to-end memakai fungsi login() yang sama dengan halaman web
  try {
    SpreadsheetApp.flush();
    var r = login(un, pw, PEMDA.KODE_LOGIN, '');
    if (r && r.success) {
      L.push('✅ UJI LOGIN BERHASIL: "' + un + '" bisa masuk lewat Login Pemda. Sekarang coba di halaman web.');
      try { logout(r.token); } catch (eL) {}
    } else {
      L.push('❌ UJI LOGIN MASIH GAGAL: ' + (r && r.message ? r.message : 'tanpa pesan') + '  -> kirim isi log ini ke pengembang.');
    }
  } catch (eT) { L.push('❌ Uji login error: ' + eT.message); }
  var teks = '\n===== PERBAIKI LOGIN PEMDA =====\n' + L.join('\n') + '\n================================';
  Logger.log(teks);
  return teks;
}

// ══════════════════════════════════════════════════════════════════
// v9.18 — TOMBOL SATU KLIK: pilih "perbaikiLoginPemdaSemua" di dropdown editor lalu klik Run.
// Mengatur ulang KEDUA akun Admin Pemda ke password di bawah, membuka kunci login, dan menguji login.
// Ubah PASSWORD_BARU bila ingin password lain (minimal 8 karakter). SEGERA ganti password lewat menu aplikasi setelah masuk.
// ══════════════════════════════════════════════════════════════════
function perbaikiLoginPemdaSemua() {
  var PASSWORD_BARU = 'munabarat26';
  var hasil = [];
  ['munabarat26', 'pemdamubar26'].forEach(function (un) {
    try { hasil.push(perbaikiLoginPemda(un, PASSWORD_BARU)); }
    catch (e) { hasil.push('❌ ' + un + ': ' + e.message); }
  });
  var teks = hasil.join('\n');
  Logger.log(teks);
  return teks;
}

// ▓▓ BAGIAN: Pemisah.gs (dulu file terpisah) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
// ══════════════════════════════════════════════════════════════════
// PEMISAHAN.GS — v1.0  (file BARU: Editor Apps Script > tanda + > Script > beri nama "Pemisahan")
//
// TUJUAN: setiap OPD memiliki file spreadsheet SENDIRI, terpisah dari spreadsheet INDUK Pemda.
//   * OPD baru yang dibuat lewat menu "Kelola OPD & Admin" sudah otomatis punya file sendiri.
//   * Fungsi di file ini memindahkan OPD LAMA yang datanya masih menumpang di file induk
//     (SpreadsheetID OPD = PEMDA_SPREADSHEET_ID) ke file barunya sendiri.
//
// CARA PAKAI (jalankan dari EDITOR, pilih fungsi lalu Run; hasil di Execution log):
//   1. periksaPemisahanOPD()               -> hanya MEMERIKSA, tidak mengubah apa pun
//   2. pisahkanOPDKeFileSendiri('KODE')    -> memisahkan satu OPD (kosongkan = semua yang masih satu file dengan induk)
//   3. Cek hasilnya (login sebagai OPD itu), pakai beberapa hari.
//   4. Bila sudah yakin, hapus tab "_ARSIP_..." yang tersembunyi di file induk.
//   (darurat) batalkanPemisahanOPD('KODE','YA')
//
// KEAMANAN DATA
//   * Data DISALIN, bukan dipindah. Tab asli di file induk hanya diberi awalan "_ARSIP_" dan disembunyikan.
//   * Sebelum mendaftarkan file baru, jumlah baris/kolom DAN sidik jari kolom pertama tiap tab dibandingkan.
//     Bila ada yang beda, proses dibatalkan dan file baru dibuang; data lama tidak tersentuh.
//   * Berjalan di dalam kunci skrip. Jalankan di luar jam apel, saat tidak ada ASN yang sedang absen.
//   * Foto apel tetap di folder Drive yang sama (FolderID tidak berubah).
// ══════════════════════════════════════════════════════════════════
var PISAH = { PREFIX_ARSIP: '_ARSIP_' };
// Nama tab yang milik INDUK Pemda (tidak ikut disalin ke file OPD).
function _pisahNamaTabInduk() {
  var o = {};
  Object.keys(PEMDA.SHEETS).forEach(function (k) {
    o[PEMDA.SHEETS[k]] = true;
  });
  if (typeof MUT !== 'undefined') {
    Object.keys(MUT.SHEETS).forEach(function (k) {
      o[MUT.SHEETS[k]] = true;
    });
  }
  return o;
}
// Tab milik OPD pada sebuah spreadsheet (semua tab selain tab induk, tab arsip, dan "Sheet1" kosong).
function _pisahTabOpd(ss) {
  var induk = _pisahNamaTabInduk();
  return ss.getSheets().filter(function (sh) {
    var n = sh.getName();
    if (induk[n]) return false;
    if (n.indexOf(PISAH.PREFIX_ARSIP) === 0) return false;
    if (n === 'Sheet1' && sh.getLastRow() === 0) return false;
    return true;
  });
}
// Sidik jari isi tab: jumlah baris/kolom + MD5 kolom pertama.
function _pisahCap(sh) {
  var lr = sh.getLastRow(),
    lc = sh.getLastColumn(),
    md5 = '';
  if (lr > 0 && lc > 0) {
    var kol = sh.getRange(1, 1, lr, 1).getValues();
    var b = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(kol));
    md5 = b
      .map(function (x) {
        return ((x < 0 ? x + 256 : x) + 256).toString(16).substring(1);
      })
      .join('');
  }
  return lr + 'x' + lc + ':' + md5;
}
// ── 1) PERIKSA (read-only) ─────────────────────────────────────────
function periksaPemisahanOPD() {
  _WEB_MODE = false;
  var induk = _propWajib('PEMDA_SPREADSHEET_ID'),
    L = [];
  L.push('Induk Pemda: ' + SpreadsheetApp.openById(induk).getUrl());
  _opdSemua().forEach(function (o) {
    try {
      var ss = SpreadsheetApp.openById(o.ssId),
        tab = _pisahTabOpd(ss);
      var peg = ss.getSheetByName(CONFIG.SHEETS.PEGAWAI),
        ap = ss.getSheetByName(CONFIG.SHEETS.APEL_PAGI);
      var sama = o.ssId === induk;
      L.push(
        (sama ? '⚠️ SATU FILE DENGAN INDUK' : '✅ file sendiri') +
          ' | ' + o.kode + ' (' + o.nama + ')' +
          ' | tab OPD: ' + tab.length +
          ' | pegawai: ' + (peg ? Math.max(peg.getLastRow() - 1, 0) : 0) +
          ' | baris ApelPagi: ' + (ap ? Math.max(ap.getLastRow() - 1, 0) : 0) +
          ' | ' + ss.getUrl(),
      );
    } catch (e) {
      L.push('❌ ' + o.kode + ': ' + e.message);
    }
  });
  Logger.log('\n' + L.join('\n'));
  return L;
}
// ── 2) PISAHKAN ────────────────────────────────────────────────────
function pisahkanOPDKeFileSendiri(kodeOPD) {
  _WEB_MODE = false;
  var induk = _propWajib('PEMDA_SPREADSHEET_ID'),
    kode = String(kodeOPD || '').trim().toUpperCase();
  var daftar = _opdSemua().filter(function (o) {
    return o.ssId === induk && (!kode || o.kode === kode);
  });
  if (!daftar.length) {
    var m = kode ? 'OPD ' + kode + ' tidak ditemukan, atau sudah memiliki file sendiri.' : 'Tidak ada OPD yang masih satu file dengan induk. Tidak ada yang perlu dipisahkan.';
    Logger.log(m);
    return m;
  }
  var hasil = [];
  daftar.forEach(function (o) {
    try {
      hasil.push('✅ ' + _denganKunci(function () { return _pisahSatuOPD(o); }, 120000));
    } catch (e) {
      hasil.push('❌ ' + o.kode + ': ' + e.message + ' (data lama tidak diubah)');
    }
  });
  var teks = hasil.join('\n');
  Logger.log('\n===== PEMISAHAN OPD =====\n' + teks + '\n=========================');
  return teks;
}
function _pisahSatuOPD(o) {
  var src = SpreadsheetApp.openById(o.ssId),
    tabs = _pisahTabOpd(src);
  var adaPeg = tabs.some(function (sh) {
    return sh.getName() === CONFIG.SHEETS.PEGAWAI;
  });
  if (!adaPeg) throw new Error('Tab "' + CONFIG.SHEETS.PEGAWAI + '" tidak ditemukan di file induk; dibatalkan.');
  var akar = _folderAkarPemda(),
    namaF = 'APEL_' + o.kode,
    it = akar.getFoldersByName(namaF),
    fOpd = it.hasNext() ? it.next() : akar.createFolder(namaF);
  var dst = SpreadsheetApp.create('APEL ASN — ' + o.nama),
    dstId = dst.getId(),
    terdaftar = false;
  try {
    try {
      DriveApp.getFileById(dstId).moveTo(fOpd);
    } catch (eM) {
      Logger.log('moveTo: ' + eM.message);
    }
    try {
      dst.setSpreadsheetTimeZone(src.getSpreadsheetTimeZone());
      dst.setSpreadsheetLocale(src.getSpreadsheetLocale());
    } catch (eZ) {
      Logger.log('zona waktu: ' + eZ.message);
    }
    var bawaan = dst.getSheets()[0],
      salinan = [];
    tabs.forEach(function (sh, i) {
      var c = sh.copyTo(dst);
      c.setName('__tmp_' + i);
      salinan.push({ asal: sh, salin: c, nama: sh.getName() });
    });
    dst.deleteSheet(bawaan);
    SpreadsheetApp.flush();
    // verifikasi SEBELUM mendaftarkan apa pun
    var rincian = [];
    salinan.forEach(function (x) {
      var a = _pisahCap(x.asal),
        b = _pisahCap(x.salin);
      if (a !== b) throw new Error('Tab "' + x.nama + '" tidak identik setelah disalin (' + a.split(':')[0] + ' vs ' + b.split(':')[0] + ').');
      rincian.push(x.nama + ' ' + Math.max(x.asal.getLastRow() - 1, 0) + ' baris');
    });
    salinan.forEach(function (x, i) {
      x.salin.setName(x.nama);
      dst.setActiveSheet(x.salin);
      dst.moveActiveSheet(i + 1);
    });
    SpreadsheetApp.flush();
    // daftarkan file baru di induk (kolom 4 = SpreadsheetID, kolom 9 = UpdatedAt)
    var sh = _mSheet(PEMDA.SHEETS.OPD);
    sh.getRange(o._row, 4).setValue(dstId);
    sh.getRange(o._row, 9).setValue(_nowStr());
    terdaftar = true;
    // OPD lama (legacy) memakai Script Property SPREADSHEET_ID; ikutkan ke file baru agar tetap dikenali sebagai OPD lama
    if (_prop('SPREADSHEET_ID') === o.ssId) PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', dstId);
    _opdBersihCache(o.kode);
    try {
      CacheService.getScriptCache().removeAll(['DIRTY_' + o.kode, 'OPDLIST']);
    } catch (eC) {}
    // tab asli di induk: beri awalan ARSIP & sembunyikan (cadangan; hapus manual setelah yakin)
    tabs.forEach(function (t) {
      try {
        t.setName(PISAH.PREFIX_ARSIP + t.getName());
        t.hideSheet();
      } catch (eA) {
        Logger.log('arsip tab ' + t.getName() + ': ' + eA.message);
      }
    });
    _pemdaLog('SYSTEM', 'PISAH_OPD', o.kode + ' -> ' + dstId);
    return o.kode + ' (' + o.nama + ') kini punya file sendiri: ' + dst.getUrl() + '\n   Tab disalin & terverifikasi: ' + rincian.join('; ') + '\n   Tab asli di induk diberi awalan "' + PISAH.PREFIX_ARSIP + '" dan disembunyikan (hapus setelah yakin).';
  } catch (e) {
    if (!terdaftar) {
      try {
        DriveApp.getFileById(dstId).setTrashed(true);
      } catch (eT) {}
    }
    throw e;
  }
}
// ── (darurat) Batalkan pemisahan ───────────────────────────────────
// PERINGATAN: data yang masuk SESUDAH pemisahan (absen baru, dll.) ada di file OPD baru dan TIDAK ikut kembali.
// Pakai hanya bila pemisahan baru saja dilakukan dan terjadi masalah. Wajib: batalkanPemisahanOPD('KODE','YA')
function batalkanPemisahanOPD(kodeOPD, konfirmasi) {
  _WEB_MODE = false;
  if (String(konfirmasi) !== 'YA') throw new Error("Tambahkan argumen kedua 'YA' untuk melanjutkan. Data yang masuk setelah pemisahan tidak ikut kembali.");
  var induk = _propWajib('PEMDA_SPREADSHEET_ID'),
    kode = String(kodeOPD || '').trim().toUpperCase();
  var o = _opdSemua().filter(function (x) {
    return x.kode === kode;
  })[0];
  if (!o) throw new Error('OPD ' + kode + ' tidak ditemukan');
  if (o.ssId === induk) return 'OPD ' + kode + ' sudah berada di file induk.';
  var ind = SpreadsheetApp.openById(induk);
  var arsip = ind.getSheets().filter(function (s) {
    return s.getName().indexOf(PISAH.PREFIX_ARSIP) === 0;
  });
  if (!arsip.length) throw new Error('Tab arsip tidak ada di file induk; tidak dapat dibatalkan otomatis.');
  var idBaru = o.ssId;
  arsip.forEach(function (s) {
    s.setName(s.getName().substring(PISAH.PREFIX_ARSIP.length));
    s.showSheet();
  });
  var sh = _mSheet(PEMDA.SHEETS.OPD);
  sh.getRange(o._row, 4).setValue(induk);
  sh.getRange(o._row, 9).setValue(_nowStr());
  if (_prop('SPREADSHEET_ID') === idBaru) PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', induk);
  _opdBersihCache(kode);
  _pemdaLog('SYSTEM', 'BATAL_PISAH_OPD', kode + ' kembali ke induk');
  var m = 'Pemisahan ' + kode + ' dibatalkan. OPD kembali memakai file induk. File OPD terpisah dibiarkan di Drive: ' + idBaru;
  Logger.log(m);
  return m;
}

// ▓▓ BAGIAN: Isolasi.gs (dulu file terpisah) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
// ══════════════════════════════════════════════════════════════════
// ISOLASI.GS — v1.0  (file BARU: Editor Apps Script > tanda + > Script > beri nama "Isolasi")
//
// TUJUAN: memastikan data & berkas setiap OPD benar-benar TERPISAH.
//   Satu OPD  = satu SpreadsheetID  = satu FolderID foto (APEL_<KODE>/FOTO)  = satu folder bukti dukung.
//
// CARA PAKAI (jalankan dari EDITOR, pilih fungsi lalu Run; hasil di Execution log):
//   1. periksaIsolasiDataOPD()                 -> hanya MEMERIKSA, tidak mengubah apa pun
//   2. rapikanFolderOPD()                      -> RENCANA perbaikan (dry-run), belum mengubah apa pun
//      rapikanFolderOPD('KODE','YA')           -> menjalankan perbaikan untuk satu OPD
//      rapikanFolderOPD('','YA')               -> menjalankan untuk semua OPD yang bermasalah
//   3. pindahkanFotoOPD('KODE')                -> memindahkan foto LAMA OPD itu ke foldernya sendiri
//                                                 (ulangi sampai "sisa: 0"; aman diulang)
//   4. periksaIsolasiDataOPD() lagi            -> semua harus ✅
//
// KEAMANAN
//   * Tidak ada data yang dihapus. Foto hanya DIPINDAH (ID file tidak berubah, jadi laporan & thumbnail tetap jalan).
//   * Yang dipindah hanya file yang tercatat di sheet Foto OPD itu sendiri.
//   * OPD lama (legacy) yang memang memakai folder FOLDER_ID global TIDAK diubah.
//   * Jalankan di luar jam apel.
// ══════════════════════════════════════════════════════════════════

// ── Pembantu: jalankan fn() pada OPD tertentu dengan memo bersih (memakai _mutDiOPD dari Mutasi.gs bila ada) ──
function _isoDiOPD(kode, fn) {
  return typeof _mutDiOPD === 'function' ? _mutDiOPD(kode, fn) : _denganTenant(kode, fn);
}

// ── Pembantu ────────────────────────────────────────────────────────
function _isoFolderCoba(id) {
  id = String(id || '').trim();
  if (id.length < 20) return null;
  try {
    var f = DriveApp.getFolderById(id);
    return f.isTrashed() ? null : f;
  } catch (e) { return null; }
}
function _isoInduk(folder) {
  try { var p = folder.getParents(); return p.hasNext() ? p.next() : null; } catch (e) { return null; }
}
// Cari subfolder (tidak di tempat sampah) bernama `nama` di dalam `induk`; null bila tidak ada.
function _isoCariSub(induk, nama) {
  var it = induk.getFoldersByName(nama);
  while (it.hasNext()) { var f = it.next(); if (!f.isTrashed()) return f; }
  return null;
}
// Daftarkan FolderID baru ke: (1) registri OPD di induk Pemda, (2) Config milik OPD itu sendiri.
function _isoDaftarkanFolder(o, folderId) {
  var sh = _mSheet(PEMDA.SHEETS.OPD);
  sh.getRange(o._row, 5).setValue(folderId);   // kolom 5 = FolderID
  sh.getRange(o._row, 9).setValue(_nowStr());  // kolom 9 = UpdatedAt
  _opdBersihCache(o.kode);
  try {
    _isoDiOPD(o.kode, function () { _cfgUpsert('FOLDER_ID', folderId); });
  } catch (e) { Logger.log('Config FOLDER_ID ' + o.kode + ': ' + e.message); }
  _pemdaLog('SYSTEM', 'RAPIKAN_FOLDER_OPD', o.kode + ' -> ' + folderId);
}

// ── Dipakai oleh _getOrCreateFolder() (lihat Panduan) ──────────────
// Dalam konteks OPD aktif: kembalikan folder <akar>/APEL_<KODE>/FOTO; buat bila belum ada, lalu daftarkan.
// TIDAK PERNAH mencari folder berdasarkan nama umum, jadi tidak mungkin mengambil folder OPD lain.
function _isolasiFolderFotoOPD() {
  if (!_TENANT || !_TENANT.kode) throw new Error('Konteks OPD belum ditentukan.');
  var kode = _TENANT.kode;
  return _denganKunci(function () {
    var rootId = String(_prop('OPD_ROOT__' + kode) || '').trim();
    var fOpd = rootId ? _isoFolderCoba(rootId) : null;   // folder Drive OPD yang diisi Admin Pemda (menu 📁 Drive)
    if (!fOpd) {
      var akar = _folderAkarPemda();
      fOpd = _isoCariSub(akar, 'APEL_' + kode) || akar.createFolder('APEL_' + kode);
    }
    var fFoto = _isoCariSub(fOpd, 'FOTO') || fOpd.createFolder('FOTO');
    var o = _opdSemua().filter(function (x) { return x.kode === kode; })[0];
    if (o) {
      var sh = _mSheet(PEMDA.SHEETS.OPD);
      sh.getRange(o._row, 5).setValue(fFoto.getId());
      sh.getRange(o._row, 9).setValue(_nowStr());
      _opdBersihCache(kode);
    }
    try { _cfgUpsert('FOLDER_ID', fFoto.getId()); } catch (e) {}
    _TENANT.folderId = fFoto.getId();
    return fFoto;
  }, 20000);
}

// ── 1) PERIKSA (read-only) ─────────────────────────────────────────
function periksaIsolasiDataOPD() {
  _WEB_MODE = false;
  var induk = _propWajib('PEMDA_SPREADSHEET_ID'),
    folderGlobal = _prop('FOLDER_ID'),
    kodeLama = _kodeOPDLama(),
    semua = _opdSemua(),
    L = [],
    masalah = 0;
  var hitSs = {}, hitFolder = {}, hitNama = {};
  semua.forEach(function (o) {
    if (o.ssId) (hitSs[o.ssId] = hitSs[o.ssId] || []).push(o.kode);
    if (o.folderId) (hitFolder[o.folderId] = hitFolder[o.folderId] || []).push(o.kode);
    var n = _suketNamaAman(o.nama, 90).toLowerCase();
    (hitNama[n] = hitNama[n] || []).push(o.kode);
  });
  function bad(kode, teks) { masalah++; L.push('   ❌ ' + kode + ': ' + teks); }
  function warn(kode, teks) { L.push('   ⚠️ ' + kode + ': ' + teks); }

  L.push('Jumlah OPD terdaftar: ' + semua.length + (kodeLama ? ' | OPD lama (legacy): ' + kodeLama : ''));
  semua.forEach(function (o) {
    L.push('— ' + o.kode + ' (' + o.nama + ') [' + o.status + ']');
    // Spreadsheet
    if (!o.ssId) bad(o.kode, 'SpreadsheetID kosong');
    else {
      if (o.ssId === induk) warn(o.kode, 'masih SATU FILE dengan induk Pemda (jalankan pisahkanOPDKeFileSendiri)');
      if (hitSs[o.ssId].length > 1) bad(o.kode, 'SpreadsheetID dipakai BERSAMA oleh: ' + hitSs[o.ssId].join(', ') + ' → data ASN tercampur!');
    }
    // Folder foto
    if (!o.folderId) bad(o.kode, 'FolderID kosong → backup/foto bisa jatuh ke folder global');
    else {
      if (hitFolder[o.folderId].length > 1) bad(o.kode, 'FolderID dipakai BERSAMA oleh: ' + hitFolder[o.folderId].join(', ') + ' → foto & backup tercampur!');
      if (folderGlobal && o.folderId === folderGlobal && o.kode !== kodeLama) bad(o.kode, 'memakai FOLDER_ID global (milik OPD lama)');
      var f = _isoFolderCoba(o.folderId);
      if (!f) bad(o.kode, 'FolderID tidak bisa dibuka / sudah di tempat sampah');
      else {
        var p = _isoInduk(f);
        if (o.kode !== kodeLama && (!p || p.getName() !== 'APEL_' + o.kode)) {
          warn(o.kode, 'folder foto tidak berada di bawah "APEL_' + o.kode + '" (induk: ' + (p ? p.getName() : '-') + ')');
        }
      }
    }
    // Nama OPD kembar (folder bukti dukung lama memakai NAMA OPD)
    if (hitNama[_suketNamaAman(o.nama, 90).toLowerCase()].length > 1) {
      bad(o.kode, 'nama OPD sama/mirip dengan ' + hitNama[_suketNamaAman(o.nama, 90).toLowerCase()].join(', ') + ' → folder bukti dukung bisa bercampur');
    }
    // Config OPD vs registri
    if (o.ssId && o.folderId) {
      try {
        var cfg = _isoDiOPD(o.kode, function () { return String(_getCfgVal('FOLDER_ID', '') || '').trim(); });
        if (cfg && cfg !== o.folderId) warn(o.kode, 'Config FOLDER_ID (' + cfg + ') berbeda dengan registri (' + o.folderId + ')');
      } catch (eC) { warn(o.kode, 'Config tidak terbaca: ' + eC.message); }
      // Contoh 25 foto terakhir: apakah file-nya ada di folder OPD ini?
      try {
        var hasil = _isoDiOPD(o.kode, function () {
          var rows = _rows(CONFIG.SHEETS.FOTO), ids = [], luar = 0, cek = 0;
          for (var i = rows.length - 1; i >= 0 && ids.length < 25; i--) {
            var fid = String(rows[i].DriveFileID || '').trim();
            if (fid) ids.push(fid);
          }
          ids.forEach(function (fid) {
            try {
              var ps = DriveApp.getFileById(fid).getParents(), ada = false;
              while (ps.hasNext()) { if (ps.next().getId() === o.folderId) { ada = true; break; } }
              cek++; if (!ada) luar++;
            } catch (e) {}
          });
          return { cek: cek, luar: luar };
        });
        if (hasil.cek && hasil.luar) warn(o.kode, hasil.luar + ' dari ' + hasil.cek + ' foto contoh berada di luar foldernya (jalankan pindahkanFotoOPD)');
      } catch (eF) { /* sheet Foto belum ada: abaikan */ }
    }
  });
  if (!_isMulti() && _prop('SUKET_ROOT_FOLDER_ID') === '') {
    L.push('ℹ️ SUKET_ROOT_FOLDER_ID belum diatur di Script Properties: kode memakai ID bawaan yang tertanam di Suket.gs (sebaiknya diisi sendiri lalu ID tertanam dihapus).');
  }
  L.push(masalah ? '\n❌ ' + masalah + ' masalah ditemukan. Jalankan rapikanFolderOPD() untuk melihat rencana perbaikan.' : '\n✅ Tidak ada percampuran SpreadsheetID/FolderID antar OPD.');
  Logger.log('\n===== PEMERIKSAAN ISOLASI OPD =====\n' + L.join('\n') + '\n===================================');
  return L;
}

// ── 2) RAPIKAN FOLDER ──────────────────────────────────────────────
// Tanpa argumen kedua 'YA' = hanya menampilkan rencana. Tidak ada yang dihapus.
function rapikanFolderOPD(kodeOPD, konfirmasi) {
  _WEB_MODE = false;
  var jalan = String(konfirmasi) === 'YA',
    kode = String(kodeOPD || '').trim().toUpperCase(),
    folderGlobal = _prop('FOLDER_ID'),
    kodeLama = _kodeOPDLama(),
    semua = _opdSemua(),
    hitFolder = {};
  semua.forEach(function (o) { if (o.folderId) (hitFolder[o.folderId] = hitFolder[o.folderId] || []).push(o.kode); });
  var L = [];
  semua.forEach(function (o) {
    if (kode && o.kode !== kode) return;
    var alasan = '';
    if (!o.folderId) alasan = 'FolderID kosong';
    else if (!_isoFolderCoba(o.folderId)) alasan = 'FolderID tidak bisa dibuka';
    else if (hitFolder[o.folderId].length > 1) {
      // Folder bersama: OPD lama (legacy) boleh mempertahankannya; OPD lain dipindah ke folder sendiri.
      if (o.kode !== kodeLama) alasan = 'FolderID dipakai bersama ' + hitFolder[o.folderId].join(', ');
    } else if (folderGlobal && o.folderId === folderGlobal && o.kode !== kodeLama) alasan = 'memakai FOLDER_ID global';
    if (!alasan) return;
    if (!jalan) { L.push('📝 RENCANA ' + o.kode + ': ' + alasan + ' → dibuat/dipakai APEL_' + o.kode + '/FOTO lalu didaftarkan.'); return; }
    try {
      var fBaru = _isoDiOPD(o.kode, function () { return _isolasiFolderFotoOPD(); });
      L.push('✅ ' + o.kode + ': ' + alasan + ' → FolderID baru ' + fBaru.getId() + ' (' + fBaru.getUrl() + ')\n   Lanjutkan: pindahkanFotoOPD(\'' + o.kode + '\') untuk memindahkan foto lama.');
    } catch (e) { L.push('❌ ' + o.kode + ': ' + e.message); }
  });
  if (!L.length) L.push('Tidak ada OPD yang perlu dirapikan.');
  if (!jalan && L[0].indexOf('RENCANA') >= 0) L.push('\nUntuk menjalankan: rapikanFolderOPD(\'' + (kode || '') + '\',\'YA\')');
  Logger.log('\n===== RAPIKAN FOLDER OPD =====\n' + L.join('\n') + '\n==============================');
  return L.join('\n');
}

// ── 3) PINDAHKAN FOTO LAMA ─────────────────────────────────────────
// Hanya file yang tercatat di sheet Foto OPD itu. Berhenti sebelum batas waktu; jalankan lagi sampai sisa: 0.
function pindahkanFotoOPD(kodeOPD) {
  _WEB_MODE = false;
  var kode = String(kodeOPD || '').trim().toUpperCase();
  if (!kode) throw new Error('Isi kode OPD, mis. pindahkanFotoOPD(\'DINKES\').');
  var o = _opdSemua().filter(function (x) { return x.kode === kode; })[0];
  if (!o) throw new Error('OPD ' + kode + ' tidak ditemukan');
  if (kode === _kodeOPDLama() && o.folderId === _prop('FOLDER_ID')) return 'OPD lama memakai folder global; tidak ada yang dipindah.';
  var tujuan = _isoFolderCoba(o.folderId);
  if (!tujuan) throw new Error('FolderID OPD ini belum valid. Jalankan rapikanFolderOPD(\'' + kode + '\',\'YA\') dulu.');
  var mulai = new Date().getTime(), pindah = 0, sudah = 0, gagal = 0, sisa = 0;
  _isoDiOPD(kode, function () {
    var rows = _rows(CONFIG.SHEETS.FOTO), seen = {};
    rows.forEach(function (r) {
      var fid = String(r.DriveFileID || '').trim();
      if (!fid || seen[fid]) return;
      seen[fid] = true;
      if (new Date().getTime() - mulai > 270000) { sisa++; return; }
      try {
        var file = DriveApp.getFileById(fid), ps = file.getParents(), ada = false;
        while (ps.hasNext()) { if (ps.next().getId() === tujuan.getId()) { ada = true; break; } }
        if (ada) { sudah++; return; }
        file.moveTo(tujuan); pindah++;
      } catch (e) { gagal++; Logger.log('[PINDAH FOTO ' + kode + '] ' + fid + ': ' + e.message); }
    });
  });
  var m = kode + ' → dipindah: ' + pindah + ', sudah benar: ' + sudah + ', gagal: ' + gagal + ', sisa: ' + sisa;
  _pemdaLog('SYSTEM', 'PINDAH_FOTO_OPD', m);
  Logger.log(m);
  return m;
}

// ▓▓ BAGIAN: HubungkanSheet.gs (dulu file terpisah) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
// ══════════════════════════════════════════════════════════════════
// HUBUNGKANSHEET.GS — v1.0  (file BARU: Editor Apps Script > tanda + > Script > beri nama "HubungkanSheet")
//
// TUJUAN: dari menu Admin Pemda, setiap OPD dapat dihubungkan ke Sheet ID-nya sendiri.
//   Sheet A = induk Pemda (registri OPD, akun Pemda, rekap, log)
//   Sheet B = data absensi/pegawai Dinas Transmigrasi
//   Sheet C = data absensi/pegawai Dinas Perdagangan, dst.
//
// TIGA MODE:
//   KOSONG : Sheet tujuan masih KOSONG -> sistem membuat semua tab OPD + akun admin OPD baru.
//   SALIN  : Sheet tujuan KOSONG -> data OPD yang sekarang DISALIN ke sana (diverifikasi), lalu OPD dialihkan.
//   PAKAI  : Sheet tujuan SUDAH berisi data OPD ini (mis. file yang dibuat/dipindah manual) -> hanya didaftarkan.
//
// PRASYARAT: Sheet tujuan harus dibagikan sebagai EDITOR ke akun Google pemilik proyek skrip ini.
// Data lama TIDAK dihapus. Bila gagal di tengah jalan, pendaftaran dikembalikan ke Sheet ID semula.
// WAJIB bersama Isolasi.gs (memakai _isoDiOPD).
// ══════════════════════════════════════════════════════════════════

function _hsAmbilId(s) {
  s = String(s || '').trim();
  var m = s.match(/\/d\/([a-zA-Z0-9_-]{20,})/);
  if (m) return m[1];
  return /^[a-zA-Z0-9_-]{20,}$/.test(s) ? s : '';
}
function _hsKosong(ss) {
  return ss.getSheets().every(function (sh) { return sh.getLastRow() === 0 && sh.getLastColumn() === 0; });
}

// Periksa dulu (tidak mengubah apa pun). Dipakai tombol "Periksa" di form.
function pemdaPeriksaSheetID(token, kode, input) {
  try {
    _pemdaAuth(token);
    kode = String(kode || '').trim().toUpperCase();
    var id = _hsAmbilId(input);
    if (!id) return _err('Sheet ID / link tidak valid. Tempel link spreadsheet atau ID-nya saja.');
    if (id === _propWajib('PEMDA_SPREADSHEET_ID')) return _err('Itu adalah spreadsheet INDUK Pemda (Sheet A). Data OPD tidak boleh dicampur ke induk.');
    var dipakai = _opdSemua().filter(function (o) { return o.ssId === id && o.kode !== kode; })[0];
    if (dipakai) return _err('Sheet ini sudah dipakai OPD ' + dipakai.kode + ' (' + dipakai.nama + '). Satu OPD wajib satu Sheet.');
    var ss;
    try { ss = SpreadsheetApp.openById(id); }
    catch (e) {
      var em = ''; try { em = Session.getEffectiveUser().getEmail(); } catch (e2) {}
      return _err('Sheet tidak bisa dibuka. Bagikan sebagai Editor ke akun pemilik skrip' + (em ? ' (' + em + ')' : '') + ', lalu coba lagi.');
    }
    var peg = ss.getSheetByName(CONFIG.SHEETS.PEGAWAI);
    return {
      success: true, id: id, nama: ss.getName(), url: ss.getUrl(),
      kosong: _hsKosong(ss), adaPegawai: !!peg,
      jumlahPegawai: peg ? Math.max(peg.getLastRow() - 1, 0) : 0,
      tab: ss.getSheets().map(function (s) { return s.getName(); }).slice(0, 15)
    };
  } catch (e) { return _err(e.message); }
}

// mode: 'KOSONG' | 'SALIN' | 'PAKAI'
function pemdaHubungkanSheetOPD(token, kode, input, mode) {
  var lock = _kunciSkrip();
  try { lock.waitLock(30000); } catch (el) { return _err('Sistem sedang memproses permintaan lain, coba lagi.'); }
  var prev = _TENANT, prevC = _ssCache, prevId = _ssCacheId;
  var terdaftar = false, lamaId = '', baruId = '', o = null, salinTmp = [], dst = null, propDiubah = false;
  try {
    var sess = _pemdaAuth(token);
    kode = String(kode || '').trim().toUpperCase();
    mode = String(mode || 'KOSONG').trim().toUpperCase();
    if (['KOSONG', 'SALIN', 'PAKAI'].indexOf(mode) < 0) return _err('Mode tidak dikenal.');
    o = _opdSemua().filter(function (x) { return x.kode === kode; })[0];
    if (!o) return _err('OPD tidak ditemukan');
    var chk = pemdaPeriksaSheetID(token, kode, input);
    if (!chk.success) return chk;
    if (chk.id === o.ssId) return _err('OPD ini sudah memakai Sheet ID tersebut.');
    if (mode === 'PAKAI' && !chk.adaPegawai) return _err('Mode PAKAI butuh Sheet yang sudah berisi tab "' + CONFIG.SHEETS.PEGAWAI + '". Pilih mode KOSONG atau SALIN untuk Sheet kosong.');
    if (mode !== 'PAKAI' && !chk.kosong) return _err('Sheet tujuan tidak kosong (tab: ' + chk.tab.join(', ') + '). Gunakan Sheet kosong, atau pilih mode PAKAI bila isinya memang data OPD ini.');

    dst = SpreadsheetApp.openById(chk.id);
    baruId = chk.id; lamaId = o.ssId;
    var induk = _propWajib('PEMDA_SPREADSHEET_ID'), rincian = '', tabsAsal = [];

    // ── SALIN: salin tab OPD saat ini ke Sheet tujuan, verifikasi SEBELUM mendaftarkan ──
    if (mode === 'SALIN') {
      var src = SpreadsheetApp.openById(lamaId);
      tabsAsal = _pisahTabOpd(src);
      if (!tabsAsal.some(function (s) { return s.getName() === CONFIG.SHEETS.PEGAWAI; })) throw new Error('Tab "' + CONFIG.SHEETS.PEGAWAI + '" tidak ditemukan di Sheet asal; dibatalkan.');
      var bawaan = dst.getSheets()[0], info = [];
      tabsAsal.forEach(function (sh, i) {
        var c = sh.copyTo(dst); c.setName('__tmp_' + i);
        salinTmp.push({ asal: sh, salin: c, nama: sh.getName() });
      });
      SpreadsheetApp.flush();
      salinTmp.forEach(function (x) {
        var a = _pisahCap(x.asal), b = _pisahCap(x.salin);
        if (a !== b) throw new Error('Tab "' + x.nama + '" tidak identik setelah disalin (' + a.split(':')[0] + ' vs ' + b.split(':')[0] + ').');
        info.push(x.nama + ' ' + Math.max(x.asal.getLastRow() - 1, 0) + ' baris');
      });
      if (dst.getSheets().length > salinTmp.length) { try { dst.deleteSheet(bawaan); } catch (eb) {} }
      salinTmp.forEach(function (x, i) {
        x.salin.setName(x.nama); dst.setActiveSheet(x.salin); dst.moveActiveSheet(i + 1);
      });
      SpreadsheetApp.flush();
      rincian = 'Tab disalin & terverifikasi: ' + info.join('; ');
    }

    // ── Daftarkan Sheet ID baru di induk ──
    var shO = _mSheet(PEMDA.SHEETS.OPD);
    shO.getRange(o._row, 4).setValue(baruId);
    shO.getRange(o._row, 9).setValue(_nowStr());
    terdaftar = true;
    if (_prop('SPREADSHEET_ID') === lamaId) { PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', baruId); propDiubah = true; }
    _opdBersihCache(kode);
    try { CacheService.getScriptCache().removeAll(['DIRTY_' + kode, 'OPDLIST']); } catch (eC) {}

    // ── Siapkan skema di Sheet baru (dengan konteks OPD ini) ──
    var adminBaru = null;
    _isoDiOPD(kode, function () {
      if (mode === 'KOSONG') {
        _ensureSheets();
        var s1 = _ss().getSheetByName('Sheet1');
        if (s1 && _ss().getSheets().length > 1) { try { _ss().deleteSheet(s1); } catch (e1) {} }
        _tprops().setProperty('SHEETS_READY', 'true');
        _tprops().setProperty('SCHEMA_VERSION', String(SCHEMA_VERSION_TERKINI));
        try { _tulisCfgKey('SCHEMA_VERSION', String(SCHEMA_VERSION_TERKINI)); } catch (e2) {}
        _cfgUpsert('INSTANSI_DINAS', String(o.nama).toUpperCase());
        _cfgUpsert('LOKASI_DEFAULT', o.nama);
        var un = String(o.adminUtama || '').trim().toLowerCase() || ('admin.' + kode.toLowerCase());
        if (!_cariUserTenant(un)) {
          var pw = _genPasswordAcak(10);
          _tambahUserTenant(un, pw, 'Admin ' + (o.singkat || o.nama), 'ADMIN', o.nama);
          try { _krSimpan(kode, un, pw, sess.username); } catch (eK) { Logger.log('_krSimpan: ' + eK.message); }
          adminBaru = { username: un, password: pw };
        }
      } else {
        // SALIN / PAKAI: biarkan pemeriksa skema berjalan ulang pada permintaan berikutnya (menambah tab yang kurang)
        _tprops().deleteProperty('SHEETS_READY');
        _ensureSheets();
      }
      try { _cfgUpsert('SPREADSHEET_ID', baruId); } catch (e3) {}
    });
    SpreadsheetApp.flush();

    // Sumber di INDUK: arsipkan (sembunyikan) agar tidak terbaca dua kali; Sheet asal lain dibiarkan apa adanya.
    if (mode === 'SALIN' && lamaId === induk) {
      tabsAsal.forEach(function (t) {
        try { t.setName(PISAH.PREFIX_ARSIP + t.getName()); t.hideSheet(); } catch (eA) { Logger.log('arsip ' + t.getName() + ': ' + eA.message); }
      });
    }
    if (o.adminUtama === '' && adminBaru) { shO.getRange(o._row, 7).setValue(adminBaru.username); }
    _pemdaLog(sess.username, 'HUBUNGKAN_SHEET_OPD', kode + ' [' + mode + ']: ' + lamaId + ' -> ' + baruId);
    return {
      success: true, kode: kode, mode: mode, url: dst.getUrl(), adminBaru: adminBaru,
      message: 'OPD ' + o.nama + ' kini terhubung ke Sheet "' + dst.getName() + '". ' + rincian +
        (mode === 'SALIN' ? ' Data lama tetap ada di ' + (lamaId === induk ? 'induk (tab berawalan "' + PISAH.PREFIX_ARSIP + '", tersembunyi).' : 'Sheet asal (tidak dihapus).') : '')
    };
  } catch (e) {
    Logger.log('pemdaHubungkanSheetOPD ERROR: ' + e.message + '\n' + (e.stack || ''));
    // kembalikan pendaftaran & properti bila sudah terlanjur diubah
    if (terdaftar && o && lamaId) {
      try { var s2 = _mSheet(PEMDA.SHEETS.OPD); s2.getRange(o._row, 4).setValue(lamaId); s2.getRange(o._row, 9).setValue(_nowStr()); } catch (er1) {}
      if (propDiubah) { try { PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', lamaId); } catch (er2) {} }
      _opdBersihCache(o.kode);
    }
    // buang salinan sementara di Sheet tujuan (tab bawaan masih ada, sehingga Sheet tetap kosong)
    salinTmp.forEach(function (x) { try { if (dst && dst.getSheets().length > 1) dst.deleteSheet(x.salin); } catch (er3) {} });
    return _err('Gagal menghubungkan Sheet: ' + e.message + ' (pendaftaran dikembalikan ke Sheet semula).');
  } finally {
    _TENANT = prev; _ssCache = prevC; _ssCacheId = prevId;
    try { lock.releaseLock(); } catch (er) {}
  }
}

// ▓▓ BAGIAN: FolderDrive.gs (dulu file terpisah) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
// ══════════════════════════════════════════════════════════════════
// FOLDERDRIVE.GS — v1.0  (file BARU: Editor Apps Script > tanda + > Script > beri nama "FolderDrive")
// WAJIB bersama HubungkanSheet.gs (file ini memanggil pemdaHubungkanSheetOPD).
//
// TUJUAN: Admin Pemda cukup memasukkan ALAMAT FOLDER GOOGLE DRIVE milik sebuah OPD. Sistem lalu otomatis membuat
//   di dalam folder itu:  - Spreadsheet "APEL ASN — <Nama OPD>"  (Sheet ID OPD)
//                         - Subfolder "FOTO"                      (Folder ID foto & backup OPD)
//   dan mendaftarkan keduanya ke registri OPD di induk Pemda.
//
// MODE (untuk spreadsheet yang BARU dibuat):
//   SALIN  : data OPD yang sekarang disalin ke spreadsheet baru (diverifikasi) -> untuk OPD yang sudah berjalan
//   KOSONG : mulai baru, tab & akun admin OPD dibuat otomatis                 -> untuk OPD baru
//   Bila di folder itu sudah ada spreadsheet "APEL ASN — <Nama OPD>" berisi data OPD, dipakai apa adanya (mode PAKAI otomatis).
//
// PRASYARAT: folder dibagikan sebagai EDITOR ke akun Google pemilik proyek skrip.
// Tidak ada yang dihapus. Foto lama dipindah terpisah lewat pindahkanFotoOPD('KODE') (Isolasi.gs).
// WAJIB bersama Isolasi.gs (memakai _isoDiOPD).
// ══════════════════════════════════════════════════════════════════

function _fdAmbilId(s) {
  s = String(s || '').trim();
  var m = s.match(/\/folders\/([a-zA-Z0-9_-]{20,})/) || s.match(/[?&]id=([a-zA-Z0-9_-]{20,})/);
  if (m) return m[1];
  return /^[a-zA-Z0-9_-]{20,}$/.test(s) ? s : '';
}
function _fdCariSub(induk, nama) {
  var it = induk.getFoldersByName(nama);
  while (it.hasNext()) { var f = it.next(); if (!f.isTrashed()) return f; }
  return null;
}
// Kembalikan teks kesalahan bila folder ini tidak boleh dipakai sebagai folder OPD `kode`; '' bila boleh.
function _fdTolak(id, kode) {
  var sp = PropertiesService.getScriptProperties();
  var sistem = [sp.getProperty('PEMDA_FOLDER_ID'), sp.getProperty('FOLDER_ID'), sp.getProperty('SUKET_ROOT_FOLDER_ID'),
    (typeof SUKET_ROOT_FOLDER_ID_DEFAULT !== 'undefined' ? SUKET_ROOT_FOLDER_ID_DEFAULT : '')]
    .map(function (x) { return String(x || '').trim(); });
  if (sistem.indexOf(id) >= 0) return 'Itu folder sistem (akar Pemda / foto global / bukti dukung). Gunakan folder khusus untuk OPD ini.';
  var semua = _opdSemua(), i, o, p;
  for (i = 0; i < semua.length; i++) {
    o = semua[i];
    if (o.kode === kode) continue;
    if (String(sp.getProperty('OPD_ROOT__' + o.kode) || '').trim() === id || o.folderId === id) return 'Folder ini sudah dipakai OPD ' + o.kode + ' (' + o.nama + ').';
    if (o.folderId) {
      try {
        p = DriveApp.getFolderById(o.folderId).getParents();
        while (p.hasNext()) { if (p.next().getId() === id) return 'Folder ini sudah menjadi folder induk OPD ' + o.kode + ' (' + o.nama + ').'; }
      } catch (e) {}
    }
  }
  return '';
}

// Periksa folder (hanya membaca; uji tulis memakai subfolder sementara yang langsung dibuang).
function pemdaPeriksaFolderDrive(token, kode, input) {
  try {
    _pemdaAuth(token);
    kode = String(kode || '').trim().toUpperCase();
    var o = _opdSemua().filter(function (x) { return x.kode === kode; })[0];
    if (!o) return _err('OPD tidak ditemukan');
    var id = _fdAmbilId(input);
    if (!id) return _err('Alamat folder tidak valid. Tempel link folder Google Drive (…/folders/…) atau ID-nya.');
    var tolak = _fdTolak(id, kode);
    if (tolak) return _err(tolak);
    var f;
    try { f = DriveApp.getFolderById(id); if (f.isTrashed()) return _err('Folder ini ada di tempat sampah.'); }
    catch (e) {
      var em = ''; try { em = Session.getEffectiveUser().getEmail(); } catch (e2) {}
      return _err('Folder tidak bisa dibuka. Bagikan sebagai Editor ke akun pemilik skrip' + (em ? ' (' + em + ')' : '') + ', lalu coba lagi.');
    }
    try { var t = f.createFolder('__uji_tulis_' + new Date().getTime()); t.setTrashed(true); }
    catch (e3) { return _err('Folder hanya bisa dibaca. Akun pemilik skrip harus berstatus Editor pada folder ini.'); }
    var namaSs = 'APEL ASN — ' + o.nama, sudah = null, it = f.getFilesByType(MimeType.GOOGLE_SHEETS);
    while (it.hasNext()) { var fl = it.next(); if (!fl.isTrashed() && fl.getName() === namaSs) { sudah = fl; break; } }
    var adaPeg = false;
    if (sudah) { try { adaPeg = !!SpreadsheetApp.openById(sudah.getId()).getSheetByName(CONFIG.SHEETS.PEGAWAI); } catch (e4) {} }
    return {
      success: true, id: id, nama: f.getName(), url: f.getUrl(), namaSpreadsheet: namaSs,
      adaSpreadsheet: !!sudah, spreadsheetBerisiData: adaPeg, adaFoto: !!_fdCariSub(f, 'FOTO')
    };
  } catch (e) { return _err(e.message); }
}

// mode: 'SALIN' | 'KOSONG'  (diabaikan bila sudah ada spreadsheet berisi data OPD di folder itu)
function pemdaSiapkanDriveOPD(token, kode, input, mode) {
  var lock = _kunciSkrip();
  try { lock.waitLock(30000); } catch (el) { return _err('Sistem sedang memproses permintaan lain, coba lagi.'); }
  var dibuatId = '';
  try {
    var sess = _pemdaAuth(token);
    kode = String(kode || '').trim().toUpperCase();
    mode = String(mode || 'SALIN').trim().toUpperCase();
    if (mode !== 'SALIN' && mode !== 'KOSONG') return _err('Mode tidak dikenal.');
    var o = _opdSemua().filter(function (x) { return x.kode === kode; })[0];
    if (!o) return _err('OPD tidak ditemukan');
    var chk = pemdaPeriksaFolderDrive(token, kode, input);
    if (!chk.success) return chk;
    var folder = DriveApp.getFolderById(chk.id);

    // 1) Folder FOTO di dalam folder OPD
    var fFoto = _fdCariSub(folder, 'FOTO') || folder.createFolder('FOTO');

    // 2) Spreadsheet OPD di dalam folder OPD (pakai yang ada, atau buat baru)
    var namaSs = chk.namaSpreadsheet, ssId = '', modeEf = mode, it = folder.getFilesByType(MimeType.GOOGLE_SHEETS);
    while (it.hasNext()) { var fl = it.next(); if (!fl.isTrashed() && fl.getName() === namaSs) { ssId = fl.getId(); break; } }
    if (ssId) {
      if (chk.spreadsheetBerisiData) modeEf = 'PAKAI';
    } else {
      var baru = SpreadsheetApp.create(namaSs);
      dibuatId = baru.getId();
      DriveApp.getFileById(dibuatId).moveTo(folder);
      ssId = dibuatId;
    }

    // 3) Hubungkan spreadsheet ke OPD (verifikasi + pengembalian otomatis bila gagal ada di dalamnya)
    var hasil = { success: true, message: 'Spreadsheet OPD sudah terhubung.' };
    if (ssId !== o.ssId) {
      hasil = pemdaHubungkanSheetOPD(token, kode, ssId, modeEf);
      if (!hasil || !hasil.success) {
        if (dibuatId) { try { DriveApp.getFileById(dibuatId).setTrashed(true); } catch (eT) {} }
        return hasil || _err('Gagal menghubungkan spreadsheet.');
      }
    }

    // 4) Daftarkan folder FOTO (registri induk + Config OPD) dan catat folder akar OPD
    var sh = _mSheet(PEMDA.SHEETS.OPD);
    var o2 = _opdSemua().filter(function (x) { return x.kode === kode; })[0] || o;
    sh.getRange(o2._row, 5).setValue(fFoto.getId());
    sh.getRange(o2._row, 9).setValue(_nowStr());
    PropertiesService.getScriptProperties().setProperty('OPD_ROOT__' + kode, chk.id);
    _opdBersihCache(kode);
    try { _isoDiOPD(kode, function () { _cfgUpsert('FOLDER_ID', fFoto.getId()); }); } catch (eC) { Logger.log('Config FOLDER_ID ' + kode + ': ' + eC.message); }
    _pemdaLog(sess.username, 'SIAPKAN_DRIVE_OPD', kode + ' folder=' + chk.id + ' ss=' + ssId + ' foto=' + fFoto.getId() + ' [' + modeEf + ']');

    return {
      success: true, kode: kode, mode: modeEf, adminBaru: hasil.adminBaru || null,
      urlFolder: folder.getUrl(), urlSpreadsheet: 'https://docs.google.com/spreadsheets/d/' + ssId, urlFoto: fFoto.getUrl(),
      message: 'OPD ' + o.nama + ' siap. Spreadsheet & folder FOTO dibuat/dipakai di folder "' + folder.getName() + '". ' + (hasil.message || '') +
        ' Foto lama (jika ada) dipindah dengan pindahkanFotoOPD(\'' + kode + '\') dari editor.'
    };
  } catch (e) {
    Logger.log('pemdaSiapkanDriveOPD ERROR: ' + e.message + '\n' + (e.stack || ''));
    if (dibuatId) { try { DriveApp.getFileById(dibuatId).setTrashed(true); } catch (eT2) {} }
    return _err('Gagal menyiapkan Drive OPD: ' + e.message);
  } finally {
    try { lock.releaseLock(); } catch (er) {}
  }
}

// ▓▓ BAGIAN: Mutasi.gs (dulu file terpisah) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
// ══════════════════════════════════════════════════════════════════
// MUTASI.GS — v1.1 (v10.0 sistem)  (file BARU: Editor Apps Script > tanda + di samping "Files" > Script > beri nama "Mutasi")
//
// ISI FILE INI
//   A. Mutasi pegawai antar-OPD (alur 2 langkah: Admin OPD asal mengajukan -> Admin OPD tujuan menerima)
//        - riwayat absensi TETAP di spreadsheet/folder OPD asal (arsip, dikunci, tidak disalin)
//        - OPD tujuan mulai mencatat dari tanggal efektif
//        - indeks NIP se-Pemda (1 NIP aktif di 1 OPD) + riwayat penempatan
//        - rekap lintas OPD per pegawai (read-only) untuk Admin Pemda
//   B. Pembantu isolasi data antar-OPD:
//        _resetMemoTenant()  : kosongkan memo global saat berpindah OPD
//        _suketFolderOpd()   : folder bukti dukung per KODE OPD (bukan per nama)
//
// SETELAH MENEMPEL FILE INI, lakukan tambalan di file lama sesuai PANDUAN_PATCH.md, lalu Deploy ulang
// (Deploy > Manage deployments > Edit > Version: New version).
//
// Sheet baru di spreadsheet INDUK Pemda (dibuat otomatis saat pertama dipakai):
//   IndeksPegawai      : NIP | Nama | KodeOPD | Status | UpdatedAt
//   RiwayatPenempatan  : ID | NIP | Nama | KodeOPD | TglMulai | TglSelesai | Jenis | NoSK | DicatatOleh | DicatatAt
//   MutasiPegawai      : ID | NIP | Nama | KodeAsal | KodeTujuan | TglEfektif | NoSK | Keterangan | Status | ... 
// Kolom baru di sheet Pegawai tiap OPD (dibuat otomatis): TglMulaiTugas | TglSelesaiTugas | KeteranganMutasi
//
// ATURAN INTI
//   * TglMulaiTugas   = hari pertama pegawai bertugas di OPD ini (kosong = sejak awal).
//   * TglSelesaiTugas = hari TERAKHIR bertugas di OPD ini (kosong = masih bertugas).
//   * Tanggal efektif mutasi = hari pertama di OPD baru; di OPD lama TglSelesaiTugas = efektif - 1 hari.
//   * Mutasi baru bisa DITERIMA pada/setelah tanggal efektif (supaya absensi di OPD asal tidak terputus).
//   * Pegawai yang dimutasi TIDAK dihapus: Status=NONAKTIF + TglSelesaiTugas terisi, akun ASN dinonaktifkan.
// ══════════════════════════════════════════════════════════════════
var MUT = {
  SHEETS: { INDEKS: 'IndeksPegawai', RIWAYAT: 'RiwayatPenempatan', MUTASI: 'MutasiPegawai' },
  HEADERS: {
    INDEKS: ['NIP', 'Nama', 'KodeOPD', 'Status', 'UpdatedAt'],
    RIWAYAT: ['ID', 'NIP', 'Nama', 'KodeOPD', 'TglMulai', 'TglSelesai', 'Jenis', 'NoSK', 'DicatatOleh', 'DicatatAt'],
    MUTASI: ['ID', 'NIP', 'Nama', 'KodeAsal', 'KodeTujuan', 'TglEfektif', 'NoSK', 'Keterangan', 'Status', 'DiajukanOleh', 'DiajukanAt', 'DiprosesOleh', 'DiprosesAt', 'Catatan']
  },
  KOLOM_PEG: ['TglMulaiTugas', 'TglSelesaiTugas', 'KeteranganMutasi'],
  OTOMATIS: ['SYSTEM', 'SYSTEM_AUTO'] // nilai kolom InputBy untuk baris buatan sistem (alpha/cuti/sore otomatis)
};
// ══════════════════════════════════════════════════════════════════
// B. ISOLASI ANTAR-OPD
// ══════════════════════════════════════════════════════════════════
// Memo global yang TIDAK boleh terbawa dari satu OPD ke OPD lain dalam satu eksekusi.
function _resetMemoTenant() {
  _pegIdByNipCache = null;
  _rekapIdCounter = null;
  _cfgMemo = null;
}
// Jalankan fn() pada OPD tertentu dengan memo bersih (sebelum & sesudah).
function _mutDiOPD(kode, fn) {
  _resetMemoTenant();
  try {
    return _denganTenant(kode, fn);
  } finally {
    _resetMemoTenant();
  }
}
// Folder bukti dukung per KODE OPD: "KODE - Nama". Bila sudah ada tepat satu folder bernama lama
// (hanya nama OPD), foldernya diganti nama (isi tidak berpindah, tautan file tetap hidup).
function _suketFolderOpd(akar, namaLama, kode) {
  kode = String(kode || (typeof _tenantKode === 'function' ? _tenantKode() : '') || '').trim();
  if (!kode) return _suketSubfolder(akar, namaLama);
  var namaBaru = _suketNamaAman(kode + ' - ' + namaLama, 90);
  var it = akar.getFoldersByName(namaBaru);
  while (it.hasNext()) {
    var f = it.next();
    if (!f.isTrashed()) return f;
  }
  var lama = [],
    it2 = akar.getFoldersByName(namaLama);
  while (it2.hasNext()) {
    var g = it2.next();
    if (!g.isTrashed()) lama.push(g);
  }
  if (lama.length === 1) {
    lama[0].setName(namaBaru);
    return lama[0];
  }
  return akar.createFolder(namaBaru);
}
// ══════════════════════════════════════════════════════════════════
// PEMBANTU UMUM
// ══════════════════════════════════════════════════════════════════
function _mutU(x) {
  return String(x === undefined || x === null ? '' : x)
    .trim()
    .toUpperCase();
}
function _mutT(x) {
  return String(x === undefined || x === null ? '' : x).trim();
}
function _mutParseTgl(v) {
  if (!v) return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : new Date(v.getFullYear(), v.getMonth(), v.getDate());
  var s = String(v).trim(),
    m;
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) return new Date(+m[3], +m[2] - 1, +m[1]);
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return new Date(+m[1], +m[2] - 1, +m[3]);
  var d = new Date(s);
  return isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function _mutFmt(d) {
  return Utilities.formatDate(d, CONFIG.TIMEZONE, 'dd/MM/yyyy');
}
function _mutHariIni() {
  return _mutParseTgl(_todayStr());
}
function _mutTambahHari(d, n) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}
// Sheet induk Pemda (dibuat otomatis). Semua kolom berformat teks agar NIP & tanggal tidak diubah Sheets.
function _mutSh(kunci) {
  var nama = MUT.SHEETS[kunci],
    ss = _master(),
    sh = ss.getSheetByName(nama);
  if (!sh) {
    sh = ss.insertSheet(nama);
    var h = MUT.HEADERS[kunci];
    sh.getRange(1, 1, 1, h.length).setValues([h]).setBackground('#0B1628').setFontColor('#F59E0B').setFontWeight('bold');
    sh.setFrozenRows(1);
    try {
      sh.getRange(1, 1, sh.getMaxRows(), h.length).setNumberFormat('@');
    } catch (e) {}
  }
  return sh;
}
function _mutRows(kunci) {
  _mutSh(kunci);
  return _mRows(MUT.SHEETS[kunci]);
}
// Konteks pemanggil: Admin OPD (role ADMIN, termasuk Admin Pemda yang "masuk sebagai") atau Admin Pemda.
function _mutKonteks(token) {
  if (!_isMulti()) throw new Error('Fitur mutasi hanya tersedia pada mode multi-OPD (setupPemda).');
  var s = _auth(token),
    role = _mutU(s.role);
  if (role === PEMDA.ROLE) {
    var sp = _pemdaAuth(token);
    return { pemda: true, kode: '', user: sp.username || 'PEMDA' };
  }
  if (role === 'ADMIN' && s.opd) return { pemda: false, kode: _mutU(s.opd), user: s.username };
  throw new Error('Akses ditolak. Hanya Admin OPD atau Admin Pemda.');
}
// ══════════════════════════════════════════════════════════════════
// RENTANG TUGAS PEGAWAI (dipakai rekap bulanan, lihat PANDUAN_PATCH.md)
// ══════════════════════════════════════════════════════════════════
function _mutAwalAkhir(p) {
  return { awal: _mutParseTgl(p && p.TglMulaiTugas), akhir: _mutParseTgl(p && p.TglSelesaiTugas) };
}
// Hari (1..akhir bulan) pada bulan itu yang masuk masa tugas pegawai di OPD ini.
// awal > akhir berarti pegawai tidak bertugas di OPD ini pada bulan tersebut.
function _mutRentangHari(p, bulan, tahun) {
  var akhirBln = new Date(tahun, bulan, 0).getDate();
  var pertama = new Date(tahun, bulan - 1, 1),
    terakhir = new Date(tahun, bulan - 1, akhirBln);
  var r = _mutAwalAkhir(p),
    awal = 1,
    akhir = akhirBln;
  if (r.awal) {
    if (r.awal > terakhir) awal = 99;
    else if (r.awal > pertama) awal = r.awal.getDate();
  }
  if (r.akhir) {
    if (r.akhir < pertama) akhir = 0;
    else if (r.akhir < terakhir) akhir = r.akhir.getDate();
  }
  return { awal: awal, akhir: akhir };
}
function _mutAdaDiBulan(p, bulan, tahun) {
  var rg = _mutRentangHari(p, bulan, tahun);
  if (rg.awal > rg.akhir) return false;
  var st = _mutU(p.Status || 'AKTIF');
  if (st === 'AKTIF') return true;
  return !!_mutParseTgl(p.TglSelesaiTugas); // NONAKTIF tetapi pernah bertugas pada bulan itu (mutasi)
}
// Pengganti filter "Status = AKTIF" untuk rekap bulanan: ikutkan pegawai yang dimutasi pada bulan-bulan masa tugasnya.
function _mutPegawaiUntukBulan(bulan, tahun) {
  bulan = parseInt(bulan, 10);
  tahun = parseInt(tahun, 10);
  return _rows(CONFIG.SHEETS.PEGAWAI).filter(function (p) {
    return _mutAdaDiBulan(p, bulan, tahun);
  });
}
// ══════════════════════════════════════════════════════════════════
// PENJAGA (dipanggil dari tambalan di Code.gs)
// ══════════════════════════════════════════════════════════════════
// Tolak ubah/hapus data pegawai yang sudah dimutasi keluar (arsip). rowVals = baris sheet Pegawai, ci = peta header.
function _mutBlokUbahPegawai(rowVals, ci) {
  var iS = ci['TglSelesaiTugas'];
  if (iS === undefined) return '';
  var selesai = _mutT(rowVals[iS]);
  var st = _mutU(rowVals[ci['Status'] !== undefined ? ci['Status'] : 8]);
  if (selesai && st !== 'AKTIF') {
    return 'Pegawai ini sudah dimutasi keluar dari OPD ini (sampai ' + selesai + '). Datanya diarsipkan dan tidak dapat diubah.';
  }
  return '';
}
// Tolak hapus pegawai yang sudah punya riwayat (supaya riwayat tidak yatim).
function _mutCekBolehHapus(nip) {
  nip = _mutT(nip);
  var n = 0;
  [CONFIG.SHEETS.APEL_PAGI, CONFIG.SHEETS.APEL_SORE, CONFIG.SHEETS.REKAPITULASI].forEach(function (nm) {
    var sh = _ss().getSheetByName(nm);
    if (!sh) return;
    var lr = sh.getLastRow(),
      lc = sh.getLastColumn();
    if (lr < 2 || lc < 1) return;
    var hdr = sh.getRange(1, 1, 1, lc).getValues()[0].map(function (x) {
      return String(x).trim();
    });
    var iN = hdr.indexOf('NIP');
    if (iN < 0) return;
    sh.getRange(2, iN + 1, lr - 1, 1)
      .getValues()
      .forEach(function (r) {
        if (_mutT(r[0]) === nip) n++;
      });
  });
  if (n > 0) {
    return 'Pegawai ini sudah punya ' + n + ' baris riwayat absensi/rekap. Menghapusnya membuat riwayat yatim. Ubah Status menjadi NONAKTIF, atau gunakan menu Mutasi Pegawai bila pindah OPD.';
  }
  return '';
}
// Tolak ubah/hapus absensi: (1) pegawai yang sudah dimutasi keluar = riwayat dikunci; (2) tanggal sebelum masa tugas di OPD ini.
function _mutCekUbahAbsen(nip, tglStr) {
  try {
    nip = _mutT(nip);
    var peg = null,
      rows = _rows(CONFIG.SHEETS.PEGAWAI);
    for (var i = 0; i < rows.length; i++) {
      if (_mutT(rows[i].NIP) === nip) {
        peg = rows[i];
        break;
      }
    }
    if (!peg) return '';
    var r = _mutAwalAkhir(peg),
      d = _mutParseTgl(tglStr);
    if (r.akhir && _mutU(peg.Status) !== 'AKTIF') return 'Riwayat absensi pegawai yang sudah dimutasi keluar dikunci (arsip).';
    if (d && r.awal && d < r.awal) return 'Tanggal ' + _mutFmt(d) + ' sebelum masa tugas pegawai di OPD ini (mulai ' + _mutFmt(r.awal) + ').';
    return '';
  } catch (e) {
    return ''; // kegagalan pengecekan tidak boleh menghalangi kerja normal
  }
}
// ══════════════════════════════════════════════════════════════════
// INDEKS NIP SE-PEMDA
// ══════════════════════════════════════════════════════════════════
function _mutIndeksCari(nip) {
  nip = _mutT(nip);
  var rows = _mutRows('INDEKS');
  for (var i = 0; i < rows.length; i++) {
    if (_mutT(rows[i].NIP) === nip) return rows[i];
  }
  return null;
}
function _mutIndeksSet(nip, nama, kode, status) {
  try {
    if (!_isMulti()) return;
    nip = _mutT(nip);
    if (!nip) return;
    var sh = _mutSh('INDEKS'),
      ada = _mutIndeksCari(nip),
      now = _nowStr();
    if (ada) sh.getRange(ada._row, 1, 1, 5).setValues([[nip, nama || ada.Nama || '', _mutU(kode), status, now]]);
    else sh.appendRow([nip, nama || '', _mutU(kode), status, now]);
  } catch (e) {
    Logger.log('_mutIndeksSet: ' + e.message);
  }
}
// Dipakai saat pegawai dihapus: hanya mengubah indeks bila memang tercatat di OPD itu.
function _mutIndeksKeluar(nip, kode) {
  try {
    if (!_isMulti()) return;
    var ada = _mutIndeksCari(nip);
    if (ada && _mutU(ada.KodeOPD) === _mutU(kode)) _mutSh('INDEKS').getRange(ada._row, 4, 1, 2).setValues([['KELUAR', _nowStr()]]);
  } catch (e) {
    Logger.log('_mutIndeksKeluar: ' + e.message);
  }
}
// Dipakai updatePegawai: sinkronkan status AKTIF/NONAKTIF ke indeks (NONAKTIF tidak memblokir pendaftaran di OPD lain).
function _mutIndeksSinkronStatus(nip, status) {
  try {
    if (!_isMulti() || !_tenantKode()) return;
    var ada = _mutIndeksCari(nip);
    if (ada && _mutU(ada.KodeOPD) === _mutU(_tenantKode())) {
      _mutSh('INDEKS').getRange(ada._row, 4, 1, 2).setValues([[_mutU(status) === 'AKTIF' ? 'AKTIF' : 'NONAKTIF', _nowStr()]]);
    } else if (!ada && _mutU(status) === 'AKTIF') {
      _mutIndeksSet(nip, '', _tenantKode(), 'AKTIF');
    }
  } catch (e) {
    Logger.log('_mutIndeksSinkronStatus: ' + e.message);
  }
}
// NIP yang masih AKTIF di OPD lain tidak boleh didaftarkan baru; harus lewat Mutasi. Mengembalikan teks error / ''.
function _mutCekNipLintasOpd(nip, kodeSaatIni) {
  try {
    if (!_isMulti()) return '';
    nip = _mutT(nip);
    var ada = nip ? _mutIndeksCari(nip) : null;
    if (!ada) return '';
    var k = _mutU(ada.KodeOPD);
    if (_mutU(ada.Status) !== 'AKTIF' || k === _mutU(kodeSaatIni)) return '';
    var info = _opdInfo(k);
    return 'NIP ' + nip + ' masih tercatat AKTIF di ' + (info ? info.nama : k) + '. Pegawai yang pindah OPD harus melalui menu Mutasi Pegawai, bukan didaftarkan baru.';
  } catch (e) {
    return '';
  }
}
// ══════════════════════════════════════════════════════════════════
// PEMBANTU DATA PER-OPD (dipanggil di dalam _mutDiOPD)
// ══════════════════════════════════════════════════════════════════
function _mutPegBaca(nip) {
  var sh = _getSheet(CONFIG.SHEETS.PEGAWAI),
    lr = sh.getLastRow(),
    lc = sh.getLastColumn();
  if (lr < 2) return null;
  var v = sh.getRange(1, 1, lr, lc).getValues();
  var h = v[0].map(function (x) {
    return String(x).trim();
  });
  var iN = h.indexOf('NIP');
  if (iN < 0) return null;
  for (var i = 1; i < v.length; i++) {
    if (_mutT(v[i][iN]) !== _mutT(nip)) continue;
    var o = {};
    h.forEach(function (k, j) {
      if (!k) return;
      var x = v[i][j];
      o[k] = x === null || x === undefined ? '' : x instanceof Date ? Utilities.formatDate(x, CONFIG.TIMEZONE, 'dd/MM/yyyy') : String(x);
    });
    return { row: i + 1, obj: o };
  }
  return null;
}
function _mutKolomTugas(sh) {
  var cm = _pegKolomPastikan(sh, MUT.KOLOM_PEG);
  try {
    MUT.KOLOM_PEG.forEach(function (k) {
      sh.getRange(2, cm[k] + 1, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat('@');
    });
  } catch (e) {}
  return cm;
}
// Ambil indeks kolom Tanggal/NIP/InputBy pada sheet apel (0-based).
function _mutKolomApel(sh) {
  var lc = sh.getLastColumn();
  var h = sh.getRange(1, 1, 1, lc).getValues()[0].map(function (x) {
    return String(x).trim();
  });
  return { tgl: h.indexOf('Tanggal'), nip: h.indexOf('NIP'), by: h.indexOf('InputBy') };
}
// Hitung baris absensi BUKAN otomatis bertanggal >= efektif (pegawai ini) pada ApelPagi + ApelSore.
function _mutAbsenManualSejak(nip, efektif) {
  var n = 0;
  [CONFIG.SHEETS.APEL_PAGI, CONFIG.SHEETS.APEL_SORE].forEach(function (nm) {
    var sh = _getSheet(nm),
      lr = sh.getLastRow();
    if (lr < 2) return;
    var c = _mutKolomApel(sh);
    if (c.tgl < 0 || c.nip < 0) return;
    sh.getRange(2, 1, lr - 1, sh.getLastColumn())
      .getValues()
      .forEach(function (r) {
        if (_mutT(r[c.nip]) !== _mutT(nip)) return;
        var d = _mutParseTgl(_normalizeTanggalSafe(r[c.tgl]));
        if (!d || d < efektif) return;
        if (c.by >= 0 && MUT.OTOMATIS.indexOf(_mutT(r[c.by])) >= 0) return;
        n++;
      });
  });
  return n;
}
// Buang baris OTOMATIS (alpha/cuti/sore otomatis) bertanggal >= efektif: terbentuk karena pegawai masih aktif di OPD asal.
function _mutBuangAbsenOtomatisSejak(nip, efektif) {
  var dibuang = 0;
  [CONFIG.SHEETS.APEL_PAGI, CONFIG.SHEETS.APEL_SORE].forEach(function (nm) {
    var sh = _getSheet(nm),
      lr = sh.getLastRow();
    if (lr < 2) return;
    var c = _mutKolomApel(sh);
    if (c.tgl < 0 || c.nip < 0 || c.by < 0) return;
    var v = sh.getRange(1, 1, lr, sh.getLastColumn()).getValues();
    for (var i = v.length - 1; i >= 1; i--) {
      if (_mutT(v[i][c.nip]) !== _mutT(nip)) continue;
      var d = _mutParseTgl(_normalizeTanggalSafe(v[i][c.tgl]));
      if (!d || d < efektif) continue;
      if (MUT.OTOMATIS.indexOf(_mutT(v[i][c.by])) < 0) continue;
      sh.deleteRow(i + 1);
      dibuang++;
    }
  });
  return dibuang;
}
// Kunci rekap satu bulan untuk satu pegawai ke sheet Rekapitulasi (upsert), memakai penghitung terpusat.
function _mutKunciRekap(pegObj, bulan, tahun) {
  if (!_mutAdaDiBulan(pegObj, bulan, tahun)) return; // bukan masa tugas pegawai di OPD ini
  var dibuat = _mutParseTgl(pegObj.CreatedAt);
  if (dibuat && dibuat > new Date(tahun, bulan, 0)) return; // pegawai belum terdaftar pada bulan itu
  var h = _hitungRekapBulanan(bulan, tahun, [pegObj])[0];
  if (!h) return;
  var sh = _getSheet(CONFIG.SHEETS.REKAPITULASI),
    RC = CONFIG.REKAP_COL,
    vals = sh.getDataRange().getValues(),
    baris = 0;
  for (var i = 1; i < vals.length; i++) {
    if (_mutT(vals[i][RC.NIP]) === h.nip && parseInt(vals[i][RC.BULAN], 10) === bulan && parseInt(vals[i][RC.TAHUN], 10) === tahun) {
      baris = i + 1;
      break;
    }
  }
  var data = [h.hadir + h.wfh, h.alpha, h.sakit, h.izin, h.dl, h.cuti, h.wfh, _nowStr()];
  if (baris) {
    sh.getRange(baris, 8, 1, 8).setValues([data]);
  } else {
    _rekapIdCounter = null;
    sh.getRange(sh.getLastRow() + 1, 1, 1, 15).setValues([[_nextRekapId(), bulan, tahun, h.nip, h.nama, h.unitKerja, h.jabatan].concat(data)]);
  }
}
// Hapus baris Rekapitulasi pegawai pada bulan SETELAH bulan terakhir bertugas (terbentuk oleh alpha otomatis).
function _mutBuangRekapSetelah(nip, tglSelesai) {
  var sh = _getSheet(CONFIG.SHEETS.REKAPITULASI),
    RC = CONFIG.REKAP_COL,
    v = sh.getDataRange().getValues();
  var batas = tglSelesai.getFullYear() * 12 + tglSelesai.getMonth() + 1;
  for (var i = v.length - 1; i >= 1; i--) {
    if (_mutT(v[i][RC.NIP]) !== _mutT(nip)) continue;
    var k = parseInt(v[i][RC.TAHUN], 10) * 12 + parseInt(v[i][RC.BULAN], 10);
    if (k > batas) sh.deleteRow(i + 1);
  }
}
// ── OPD ASAL: tutup masa tugas (arsipkan) ──────────────────────────
function _mutTutupTugas(nip, efektif, kodeTujuan, noSK) {
  var tglSelesai = _mutTambahHari(efektif, -1);
  var sh = _getSheet(CONFIG.SHEETS.PEGAWAI),
    cm = _mutKolomTugas(sh),
    pb = _mutPegBaca(nip);
  if (!pb) throw new Error('Pegawai tidak ditemukan di OPD asal');
  _mutBuangAbsenOtomatisSejak(nip, efektif);
  var now = _nowStr();
  sh.getRange(pb.row, cm['Status'] + 1).setValue('NONAKTIF');
  sh.getRange(pb.row, cm['TglSelesaiTugas'] + 1).setNumberFormat('@').setValue(_mutFmt(tglSelesai));
  sh.getRange(pb.row, cm['KeteranganMutasi'] + 1).setValue('Mutasi ke ' + kodeTujuan + (noSK ? ' (SK ' + noSK + ')' : '') + ' efektif ' + _mutFmt(efektif));
  if (cm['UpdatedAt'] !== undefined) sh.getRange(pb.row, cm['UpdatedAt'] + 1).setValue(now);
  // akun login ASN di OPD asal dinonaktifkan
  var us = _getSheet(CONFIG.SHEETS.USERS),
    uv = us.getDataRange().getValues(),
    uh = uv[0].map(function (x) {
      return String(x).trim();
    }),
    iNip = uh.indexOf('NIP'),
    iUn = uh.indexOf('Username'),
    iSt = uh.indexOf('Status'),
    iRole = uh.indexOf('Role');
  for (var i = 1; i < uv.length; i++) {
    var cocok = (iNip >= 0 && _mutT(uv[i][iNip]) === _mutT(nip)) || (iUn >= 0 && _mutT(uv[i][iUn]).toLowerCase() === _mutT(nip).toLowerCase());
    if (cocok && (iRole < 0 || _mutU(uv[i][iRole]) === 'ASN') && iSt >= 0) us.getRange(i + 1, iSt + 1).setValue('NONAKTIF');
  }
  SpreadsheetApp.flush();
  // kunci rekap bulan terakhir bertugas (dan bulan sebelumnya) ke sheet Rekapitulasi
  _resetMemoTenant();
  var peg = _mutPegBaca(nip).obj;
  var bln = tglSelesai.getMonth() + 1,
    thn = tglSelesai.getFullYear();
  var sebelum = new Date(thn, bln - 2, 1);
  _mutKunciRekap(peg, sebelum.getMonth() + 1, sebelum.getFullYear());
  _mutKunciRekap(peg, bln, thn);
  _mutBuangRekapSetelah(nip, tglSelesai);
  SpreadsheetApp.flush();
  _log('SYSTEM', 'MUTASI_KELUAR', nip + ' -> ' + kodeTujuan + ' efektif ' + _mutFmt(efektif));
}
// ── OPD TUJUAN: buka masa tugas (pegawai baru + akun) ──────────────
// Mengembalikan { passwordDefault, akunBaru, undo() }. undo() dipanggil bila OPD asal gagal diproses.
function _mutBukaTugas(p, efektif, kodeAsal, noSK) {
  var nip = _mutT(p.NIP);
  var pw = '';
  var akun = _rows(CONFIG.SHEETS.USERS).filter(function (u) {
    return _mutT(u.NIP) === nip || _mutT(u.Username).toLowerCase() === nip.toLowerCase();
  });
  if (!akun.length) {
    pw = _defaultPwWajib(); // dibaca DULU (melempar error bila belum diisi) sebelum menulis apa pun
    if (pw.length < 6) pw = (pw + '000000').substring(0, 6);
  }
  var sh = _getSheet(CONFIG.SHEETS.PEGAWAI),
    cm = _mutKolomTugas(sh);
  _pegKolomPastikan(sh, PEG_KOLOM_VERIF);
  var lc = sh.getLastColumn();
  var hdr = sh.getRange(1, 1, 1, lc).getValues()[0].map(function (x) {
    return String(x).trim();
  });
  var now = _nowStr(),
    tgl = _mutFmt(efektif);
  var idPeg = _genPegawaiID();
  var isi = {
    ID: idPeg,
    NIP: nip,
    Nama: p.Nama,
    Pangkat: p.Pangkat,
    Golongan: p.Golongan,
    Jabatan: p.Jabatan,
    UnitKerja: p.UnitKerja,
    JenjangJabatan: p.JenjangJabatan || String(_getJenjang(p.Jabatan)),
    Status: 'AKTIF',
    CreatedAt: tgl + ' 00:00:00', // supaya hari sejak tanggal efektif dihitung (bukan sejak hari penerimaan)
    UpdatedAt: now,
    StatusVerifikasi: 'BELUM',
    TglMulaiTugas: tgl,
    TglSelesaiTugas: '',
    KeteranganMutasi: 'Mutasi masuk dari ' + kodeAsal + (noSK ? ' (SK ' + noSK + ')' : '')
  };
  var baris = hdr.map(function (k) {
    return isi[k] === undefined ? '' : isi[k];
  });
  var rowBaru = sh.getLastRow() + 1;
  sh.getRange(rowBaru, hdr.indexOf('NIP') + 1).setNumberFormat('@');
  sh.getRange(rowBaru, 1, 1, lc).setValues([baris]);
  var idAkun = '';
  if (!akun.length) {
    idAkun = _genID();
    _getSheet(CONFIG.SHEETS.USERS).appendRow([idAkun, nip, _pwHashSimpan(pw), p.Nama, 'ASN', nip, p.UnitKerja, 'AKTIF', _nowStr(), '']);
  }
  SpreadsheetApp.flush();
  _log('SYSTEM', 'MUTASI_MASUK', nip + ' dari ' + kodeAsal + ' efektif ' + tgl);
  return {
    passwordDefault: pw,
    akunBaru: !akun.length,
    undo: function () {
      var s2 = _getSheet(CONFIG.SHEETS.PEGAWAI),
        v = s2.getDataRange().getValues(),
        iId = v[0].map(function (x) {
          return String(x).trim();
        }).indexOf('ID');
      for (var i = v.length - 1; i >= 1; i--) {
        if (String(v[i][iId]) === idPeg) {
          s2.deleteRow(i + 1);
          break;
        }
      }
      if (idAkun) {
        var us = _getSheet(CONFIG.SHEETS.USERS),
          uv = us.getDataRange().getValues();
        for (var j = uv.length - 1; j >= 1; j--) {
          if (String(uv[j][0]) === idAkun) {
            us.deleteRow(j + 1);
            break;
          }
        }
      }
      SpreadsheetApp.flush();
    }
  };
}
// ══════════════════════════════════════════════════════════════════
// A. API MUTASI
// ══════════════════════════════════════════════════════════════════
// Daftar OPD AKTIF yang bisa dipilih sebagai tujuan.
function mutasiDaftarOPD(token) {
  try {
    var k = _mutKonteks(token);
    var data = _opdAktifList()
      .filter(function (o) {
        return o.kode !== k.kode;
      })
      .map(function (o) {
        return { kode: o.kode, nama: o.nama, singkat: o.singkat || o.nama };
      });
    data.sort(function (a, b) {
      return String(a.nama).localeCompare(String(b.nama));
    });
    return { success: true, data: data };
  } catch (e) {
    return _err(e.message);
  }
}
// Daftar pegawai AKTIF di OPD asal (Admin OPD: OPD sendiri; Admin Pemda: kodeAsal wajib).
function mutasiDaftarPegawai(token, kodeAsal) {
  try {
    var k = _mutKonteks(token);
    var kode = k.pemda ? _mutU(kodeAsal) : k.kode;
    if (!kode) return _err('Pilih OPD asal terlebih dahulu');
    var data = _mutDiOPD(kode, function () {
      return _rows(CONFIG.SHEETS.PEGAWAI)
        .filter(function (p) {
          return _mutU(p.Status || 'AKTIF') === 'AKTIF';
        })
        .map(function (p) {
          return { NIP: p.NIP, Nama: p.Nama, Jabatan: p.Jabatan, UnitKerja: p.UnitKerja };
        });
    });
    data.sort(function (a, b) {
      return String(a.Nama).localeCompare(String(b.Nama));
    });
    return { success: true, data: data, kode: kode };
  } catch (e) {
    return _err(e.message);
  }
}
// data: { nip, kodeTujuan, tglEfektif (dd/MM/yyyy atau yyyy-MM-dd), noSK, keterangan, kodeAsal (khusus Admin Pemda) }
function mutasiAjukan(token, data) {
  try {
    var k = _mutKonteks(token);
    data = data || {};
    var kodeAsal = k.pemda ? _mutU(data.kodeAsal) : k.kode;
    var kodeTujuan = _mutU(data.kodeTujuan),
      nip = _mutT(data.nip);
    if (!kodeAsal) return _err('OPD asal wajib diisi');
    if (!nip) return _err('Pegawai wajib dipilih');
    if (!kodeTujuan) return _err('OPD tujuan wajib dipilih');
    if (kodeTujuan === kodeAsal) return _err('OPD tujuan tidak boleh sama dengan OPD asal');
    var tujuan = _opdInfo(kodeTujuan);
    if (!tujuan || tujuan.status !== 'AKTIF') return _err('OPD tujuan tidak ditemukan atau belum aktif');
    var efektif = _mutParseTgl(data.tglEfektif);
    if (!efektif) return _err('Tanggal efektif wajib diisi dengan benar');
    var noSK = _mutT(data.noSK).substring(0, 100),
      ket = _mutT(data.keterangan).substring(0, 300);
    var pb = _mutDiOPD(kodeAsal, function () {
      return _mutPegBaca(nip);
    });
    if (!pb) return _err('Pegawai tidak ditemukan di OPD asal');
    if (_mutU(pb.obj.Status || 'AKTIF') !== 'AKTIF') return _err('Pegawai tidak berstatus AKTIF di OPD asal');
    var idx = _mutIndeksCari(nip);
    if (idx && _mutU(idx.Status) === 'AKTIF' && _mutU(idx.KodeOPD) !== kodeAsal) {
      return _err('NIP ini tercatat aktif di OPD ' + idx.KodeOPD + ', bukan di ' + kodeAsal + '. Hubungi Admin Pemda.');
    }
    var sudah = _mutRows('MUTASI').filter(function (r) {
      return _mutT(r.NIP) === nip && _mutU(r.Status) === 'MENUNGGU';
    });
    if (sudah.length) return _err('Sudah ada permohonan mutasi untuk NIP ini yang menunggu diproses');
    var id = 'MT-' + Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyyMMddHHmmss') + '-' + Math.floor(Math.random() * 900 + 100);
    _mutSh('MUTASI').appendRow([id, nip, pb.obj.Nama, kodeAsal, kodeTujuan, _mutFmt(efektif), noSK, ket, 'MENUNGGU', k.user, _nowStr(), '', '', '']);
    _pemdaLog(k.user, 'MUTASI_AJUKAN', nip + ' ' + kodeAsal + ' -> ' + kodeTujuan + ' efektif ' + _mutFmt(efektif));
    // v10.0: Admin Pemda dapat langsung memproses bila tanggal efektif sudah tiba (data langsung terbaca di OPD baru)
    if (k.pemda && (data.langsung === true || String(data.langsung) === 'true') && efektif <= _mutHariIni()) {
      var rt = mutasiTerima(token, id);
      if (rt && rt.success) rt.id = id;
      else if (rt) rt.message = 'Permohonan tercatat (' + id + ') tetapi belum dapat diproses langsung: ' + rt.message;
      return rt;
    }
    return { success: true, message: 'Permohonan mutasi ' + pb.obj.Nama + ' ke ' + tujuan.nama + ' diajukan. Menunggu diterima Admin OPD tujuan pada/setelah ' + _mutFmt(efektif) + '.', id: id };
  } catch (e) {
    return _err('Gagal mengajukan mutasi: ' + e.message);
  }
}
function mutasiDaftar(token) {
  try {
    var k = _mutKonteks(token);
    var nama = {};
    _opdSemua().forEach(function (o) {
      nama[o.kode] = o.nama;
    });
    var rows = _mutRows('MUTASI').filter(function (r) {
      return k.pemda || _mutU(r.KodeAsal) === k.kode || _mutU(r.KodeTujuan) === k.kode;
    });
    rows.reverse();
    var data = rows.slice(0, 200).map(function (r) {
      var menunggu = _mutU(r.Status) === 'MENUNGGU';
      return {
        id: r.ID,
        nip: r.NIP,
        nama: r.Nama,
        kodeAsal: _mutU(r.KodeAsal),
        namaAsal: nama[_mutU(r.KodeAsal)] || r.KodeAsal,
        kodeTujuan: _mutU(r.KodeTujuan),
        namaTujuan: nama[_mutU(r.KodeTujuan)] || r.KodeTujuan,
        tglEfektif: r.TglEfektif,
        noSK: r.NoSK,
        keterangan: r.Keterangan,
        status: _mutU(r.Status),
        diajukanOleh: r.DiajukanOleh,
        diajukanAt: r.DiajukanAt,
        diprosesOleh: r.DiprosesOleh,
        diprosesAt: r.DiprosesAt,
        catatan: r.Catatan,
        bisaTerima: menunggu && (k.pemda || _mutU(r.KodeTujuan) === k.kode),
        bisaTolak: menunggu && (k.pemda || _mutU(r.KodeTujuan) === k.kode),
        bisaBatal: menunggu && (k.pemda || _mutU(r.KodeAsal) === k.kode)
      };
    });
    return { success: true, data: data, pemda: k.pemda, kode: k.kode };
  } catch (e) {
    return _err(e.message);
  }
}
function _mutCariReq(id) {
  var rows = _mutRows('MUTASI');
  for (var i = 0; i < rows.length; i++) {
    if (_mutT(rows[i].ID) === _mutT(id)) return rows[i];
  }
  return null;
}
function _mutTandaiReq(req, status, user, catatan) {
  _mutSh('MUTASI').getRange(req._row, 9, 1, 6).setValues([[status, req.DiajukanOleh || '', req.DiajukanAt || '', user, _nowStr(), catatan || '']]);
}
function mutasiTolak(token, id, catatan) {
  try {
    var k = _mutKonteks(token),
      req = _mutCariReq(id);
    if (!req) return _err('Permohonan tidak ditemukan');
    if (_mutU(req.Status) !== 'MENUNGGU') return _err('Permohonan sudah berstatus ' + req.Status);
    if (!k.pemda && _mutU(req.KodeTujuan) !== k.kode) return _err('Hanya Admin OPD tujuan atau Admin Pemda yang dapat menolak');
    _mutTandaiReq(req, 'DITOLAK', k.user, _mutT(catatan).substring(0, 300));
    _pemdaLog(k.user, 'MUTASI_TOLAK', req.NIP + ' ' + req.KodeAsal + ' -> ' + req.KodeTujuan);
    return { success: true, message: 'Permohonan mutasi ditolak. Pegawai tetap aktif di OPD asal.' };
  } catch (e) {
    return _err(e.message);
  }
}
function mutasiBatalkan(token, id) {
  try {
    var k = _mutKonteks(token),
      req = _mutCariReq(id);
    if (!req) return _err('Permohonan tidak ditemukan');
    if (_mutU(req.Status) !== 'MENUNGGU') return _err('Permohonan sudah berstatus ' + req.Status);
    if (!k.pemda && _mutU(req.KodeAsal) !== k.kode) return _err('Hanya Admin OPD asal atau Admin Pemda yang dapat membatalkan');
    _mutTandaiReq(req, 'DIBATALKAN', k.user, '');
    _pemdaLog(k.user, 'MUTASI_BATAL', req.NIP + ' ' + req.KodeAsal + ' -> ' + req.KodeTujuan);
    return { success: true, message: 'Permohonan mutasi dibatalkan.' };
  } catch (e) {
    return _err(e.message);
  }
}
// Terima mutasi (oleh Admin OPD tujuan / Admin Pemda). Jalankan pada/setelah tanggal efektif.
function mutasiTerima(token, id) {
  try {
    var k = _mutKonteks(token),
      req = _mutCariReq(id);
    if (!req) return _err('Permohonan tidak ditemukan');
    if (_mutU(req.Status) !== 'MENUNGGU') return _err('Permohonan sudah berstatus ' + req.Status);
    var kodeAsal = _mutU(req.KodeAsal),
      kodeTujuan = _mutU(req.KodeTujuan),
      nip = _mutT(req.NIP);
    if (!k.pemda && k.kode !== kodeTujuan) return _err('Hanya Admin OPD tujuan atau Admin Pemda yang dapat menerima mutasi ini');
    var efektif = _mutParseTgl(req.TglEfektif);
    if (!efektif) return _err('Tanggal efektif pada permohonan tidak valid');
    if (efektif > _mutHariIni()) {
      return _err('Tanggal efektif (' + _mutFmt(efektif) + ') belum tiba. Terima mutasi pada atau setelah tanggal tersebut agar absensi di OPD asal tidak terputus.');
    }
    var idx = _mutIndeksCari(nip);
    if (idx && _mutU(idx.Status) === 'AKTIF' && _mutU(idx.KodeOPD) !== kodeAsal) {
      return _err('Indeks tidak konsisten: NIP tercatat aktif di OPD ' + idx.KodeOPD + '. Hubungi Admin Pemda.');
    }
    // ── validasi dua sisi (belum menulis apa pun) ──
    var pegAsal = _mutDiOPD(kodeAsal, function () {
      return _mutPegBaca(nip);
    });
    if (!pegAsal) return _err('Pegawai tidak ditemukan di OPD asal');
    if (_mutU(pegAsal.obj.Status || 'AKTIF') !== 'AKTIF') return _err('Pegawai sudah tidak berstatus AKTIF di OPD asal');
    var manual = _mutDiOPD(kodeAsal, function () {
      return _mutAbsenManualSejak(nip, efektif);
    });
    if (manual > 0) {
      return _err(manual + ' baris absensi pegawai ini bertanggal ' + _mutFmt(efektif) + ' atau sesudahnya (diinput manual) masih ada di OPD asal. Ajukan ulang dengan tanggal efektif yang benar, agar tidak ada hari yang tercatat di dua OPD.');
    }
    var pegTujuan = _mutDiOPD(kodeTujuan, function () {
      return _mutPegBaca(nip);
    });
    if (pegTujuan) {
      return _err('NIP ini sudah ada di data pegawai OPD tujuan (status ' + (pegTujuan.obj.Status || 'AKTIF') + '). Pegawai yang kembali ke OPD lamanya belum didukung otomatis; hubungi Admin Pemda.');
    }
    // ── eksekusi: tujuan dulu, lalu asal; bila asal gagal, tujuan dibatalkan ──
    var buka = _mutDiOPD(kodeTujuan, function () {
      return _mutBukaTugas(pegAsal.obj, efektif, kodeAsal, req.NoSK);
    });
    try {
      _mutDiOPD(kodeAsal, function () {
        _mutTutupTugas(nip, efektif, kodeTujuan, req.NoSK);
      });
    } catch (eAsal) {
      try {
        _mutDiOPD(kodeTujuan, function () {
          buka.undo();
        });
      } catch (eU) {
        Logger.log('mutasiTerima UNDO gagal: ' + eU.message);
      }
      return _err('Mutasi dibatalkan karena OPD asal gagal diproses: ' + eAsal.message);
    }
    // ── catatan di induk Pemda (kegagalan di sini tidak membatalkan mutasi) ──
    var peringatan = '';
    try {
      _mutCatatRiwayat(req, pegAsal.obj, efektif, k.user);
      _mutIndeksSet(nip, pegAsal.obj.Nama, kodeTujuan, 'AKTIF');
      _mutTandaiReq(req, 'DITERIMA', k.user, '');
      _pemdaLog(k.user, 'MUTASI_TERIMA', nip + ' ' + kodeAsal + ' -> ' + kodeTujuan + ' efektif ' + _mutFmt(efektif));
    } catch (eM) {
      peringatan = ' Peringatan: pencatatan di induk Pemda gagal (' + eM.message + '). Jalankan mutasiBangunIndeks dari menu pengembang.';
    }
    try {
      var c = CacheService.getScriptCache();
      c.put('DIRTY_' + kodeAsal, '1', 21600);
      c.put('DIRTY_' + kodeTujuan, '1', 21600);
      c.removeAll(['PEMDA_REKAP_' + efektif.getFullYear() + '_' + (efektif.getMonth() + 1)]);
    } catch (eC) {}
    var pesan = 'Mutasi ' + pegAsal.obj.Nama + ' diterima. Masa tugas di OPD asal berakhir ' + _mutFmt(_mutTambahHari(efektif, -1)) + '; di OPD tujuan mulai ' + _mutFmt(efektif) + '.';
    if (buka.akunBaru) pesan += ' Akun ASN dibuat di OPD tujuan (username = NIP, password = password default OPD tujuan).';
    return { success: true, message: pesan + peringatan, akunBaru: buka.akunBaru };
  } catch (e) {
    return _err('Gagal menerima mutasi: ' + e.message);
  }
}
function _mutCatatRiwayat(req, pegObj, efektif, user) {
  var sh = _mutSh('RIWAYAT'),
    rows = _mutRows('RIWAYAT'),
    nip = _mutT(req.NIP),
    kodeAsal = _mutU(req.KodeAsal),
    selesai = _mutFmt(_mutTambahHari(efektif, -1)),
    now = _nowStr(),
    tutup = false;
  for (var i = 0; i < rows.length; i++) {
    if (_mutT(rows[i].NIP) === nip && _mutU(rows[i].KodeOPD) === kodeAsal && !_mutT(rows[i].TglSelesai)) {
      sh.getRange(rows[i]._row, 6).setValue(selesai);
      tutup = true;
      break;
    }
  }
  if (!tutup) {
    // OPD asal belum punya catatan (data lama): buat baris awal; tanggal mulai tidak diketahui
    sh.appendRow([_genID(), nip, pegObj.Nama, kodeAsal, _mutT(pegObj.TglMulaiTugas), selesai, 'AWAL', '', user, now]);
  }
  sh.appendRow([_genID(), nip, pegObj.Nama, _mutU(req.KodeTujuan), _mutFmt(efektif), '', 'MUTASI_MASUK', _mutT(req.NoSK), user, now]);
}
function mutasiRiwayat(token, nip) {
  try {
    var k = _mutKonteks(token);
    nip = _mutT(nip);
    if (!nip) return _err('NIP wajib diisi');
    var nama = {};
    _opdSemua().forEach(function (o) {
      nama[o.kode] = o.nama;
    });
    var rows = _mutRows('RIWAYAT').filter(function (r) {
      return _mutT(r.NIP) === nip;
    });
    if (!k.pemda) {
      var pernah = rows.some(function (r) {
        return _mutU(r.KodeOPD) === k.kode;
      });
      if (!pernah) {
        var pb = _mutDiOPD(k.kode, function () {
          return _mutPegBaca(nip);
        });
        if (!pb) return _err('NIP ini tidak pernah tercatat di OPD Anda');
      }
    }
    var idx = _mutIndeksCari(nip);
    return {
      success: true,
      indeks: idx ? { kode: _mutU(idx.KodeOPD), nama: nama[_mutU(idx.KodeOPD)] || idx.KodeOPD, status: _mutU(idx.Status) } : null,
      data: rows.map(function (r) {
        return { kode: _mutU(r.KodeOPD), nama: nama[_mutU(r.KodeOPD)] || r.KodeOPD, tglMulai: r.TglMulai, tglSelesai: r.TglSelesai, jenis: r.Jenis, noSK: r.NoSK };
      })
    };
  } catch (e) {
    return _err(e.message);
  }
}
// Rekap kehadiran satu pegawai dari SEMUA OPD tempat ia pernah bertugas (read-only; tidak ada data yang disalin).
// bulan = 1..12 untuk satu bulan, 0 = satu tahun penuh.
function pemdaRiwayatAbsensiPegawai(token, nip, bulan, tahun) {
  try {
    var k = _mutKonteks(token);
    if (!k.pemda) return _err('Hanya Admin Pemda');
    nip = _mutT(nip);
    bulan = parseInt(bulan, 10) || 0;
    tahun = parseInt(tahun, 10);
    if (!nip) return _err('NIP wajib diisi');
    if (!(tahun >= 2000 && tahun <= 2100)) return _err('Tahun tidak valid');
    if (bulan < 0 || bulan > 12) return _err('Bulan tidak valid');
    var nama = {};
    _opdSemua().forEach(function (o) {
      nama[o.kode] = o.nama;
    });
    var kodeList = [];
    _mutRows('RIWAYAT').forEach(function (r) {
      if (_mutT(r.NIP) === nip && kodeList.indexOf(_mutU(r.KodeOPD)) < 0) kodeList.push(_mutU(r.KodeOPD));
    });
    var idx = _mutIndeksCari(nip);
    if (idx && kodeList.indexOf(_mutU(idx.KodeOPD)) < 0) kodeList.push(_mutU(idx.KodeOPD));
    if (!kodeList.length) return _err('NIP tidak ditemukan pada indeks. Jalankan mutasiBangunIndeks terlebih dahulu.');
    var bulanList = bulan ? [bulan] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    var total = { hadir: 0, wfh: 0, sakit: 0, izin: 0, dl: 0, cuti: 0, alpha: 0 };
    var segmen = [],
      namaPeg = '';
    kodeList.forEach(function (kode) {
      var seg = _mutDiOPD(kode, function () {
        var pb = _mutPegBaca(nip);
        if (!pb) return null;
        var allPagi = _rows(CONFIG.SHEETS.APEL_PAGI);
        var s = { kode: kode, nama: nama[kode] || kode, tglMulai: pb.obj.TglMulaiTugas || '', tglSelesai: pb.obj.TglSelesaiTugas || '', hadir: 0, wfh: 0, sakit: 0, izin: 0, dl: 0, cuti: 0, alpha: 0, namaPegawai: pb.obj.Nama };
        bulanList.forEach(function (m) {
          if (!_mutAdaDiBulan(pb.obj, m, tahun)) return;
          var h = _hitungRekapBulanan(m, tahun, [pb.obj], allPagi)[0];
          Object.keys(total).forEach(function (f) {
            s[f] += h[f] || 0;
          });
        });
        return s;
      });
      if (seg) {
        namaPeg = namaPeg || seg.namaPegawai;
        delete seg.namaPegawai;
        Object.keys(total).forEach(function (f) {
          total[f] += seg[f];
        });
        segmen.push(seg);
      }
    });
    return { success: true, nip: nip, nama: namaPeg, tahun: tahun, bulan: bulan, segmen: segmen, total: total };
  } catch (e) {
    return _err(e.message);
  }
}
// ══════════════════════════════════════════════════════════════════
// INDEKS: bangun dari data yang sudah ada (jalankan SEKALI setelah pemasangan)
// ══════════════════════════════════════════════════════════════════
function _mutBangunIndeksInti() {
  var peta = {},
    laporan = { opd: 0, pegawai: 0, ganda: [], gagal: [] };
  _opdSemua().forEach(function (o) {
    if (!o.ssId) return;
    try {
      _mutDiOPD(o.kode, function () {
        laporan.opd++;
        _rows(CONFIG.SHEETS.PEGAWAI).forEach(function (p) {
          var nip = _mutT(p.NIP);
          if (!nip) return;
          (peta[nip] = peta[nip] || []).push({ kode: o.kode, nama: p.Nama || '', status: _mutU(p.Status || 'AKTIF') === 'AKTIF' ? 'AKTIF' : 'NONAKTIF' });
        });
      });
    } catch (e) {
      laporan.gagal.push(o.kode + ': ' + e.message);
    }
  });
  var baris = [],
    now = _nowStr();
  Object.keys(peta).forEach(function (nip) {
    var aktif = peta[nip].filter(function (x) {
      return x.status === 'AKTIF';
    });
    if (aktif.length > 1) {
      laporan.ganda.push(nip + ' (' + aktif[0].nama + ') aktif di: ' + aktif.map(function (x) { return x.kode; }).join(', '));
      return; // konflik: tidak diindeks, harus dibereskan manual (mutasi / nonaktifkan salah satu)
    }
    var pakai = aktif.length ? aktif[0] : peta[nip][0];
    baris.push([nip, pakai.nama, pakai.kode, pakai.status, now]);
    laporan.pegawai++;
  });
  var sh = _mutSh('INDEKS'),
    lr = sh.getLastRow();
  if (lr > 1) sh.getRange(2, 1, lr - 1, 5).clearContent();
  if (baris.length) {
    if (sh.getMaxRows() < baris.length + 1) sh.insertRowsAfter(sh.getMaxRows(), baris.length + 1 - sh.getMaxRows());
    sh.getRange(2, 1, baris.length, 5).setNumberFormat('@').setValues(baris);
  }
  return laporan;
}
function mutasiBangunIndeks(token) {
  try {
    var k = _mutKonteks(token);
    if (!k.pemda) return _err('Hanya Admin Pemda');
    var l = _mutBangunIndeksInti();
    _pemdaLog(k.user, 'MUTASI_BANGUN_INDEKS', l.opd + ' OPD, ' + l.pegawai + ' NIP, ' + l.ganda.length + ' ganda');
    return { success: true, message: 'Indeks dibangun: ' + l.opd + ' OPD, ' + l.pegawai + ' NIP. NIP aktif ganda: ' + l.ganda.length + '.', laporan: l };
  } catch (e) {
    return _err(e.message);
  }
}
// Jalankan dari EDITOR (Run) sekali setelah pemasangan; hasil di Execution log.
function bangunIndeksPegawaiManual() {
  _WEB_MODE = false;
  var l = _mutBangunIndeksInti();
  Logger.log('OPD dibaca: ' + l.opd + ' | NIP terindeks: ' + l.pegawai);
  Logger.log('NIP AKTIF GANDA (' + l.ganda.length + ') — perlu dibereskan:\n' + (l.ganda.join('\n') || '(tidak ada)'));
  if (l.gagal.length) Logger.log('GAGAL dibaca:\n' + l.gagal.join('\n'));
  return l;
}
// Periksa kesiapan sebelum dipakai: password default tiap OPD & kolom tugas. Jalankan dari EDITOR.
function periksaKesiapanMutasi() {
  _WEB_MODE = false;
  var L = [];
  _opdAktifList().forEach(function (o) {
    try {
      _mutDiOPD(o.kode, function () {
        var pw = '';
        try {
          pw = _defaultPw();
        } catch (e1) {}
        var sh = _getSheet(CONFIG.SHEETS.PEGAWAI);
        _mutKolomTugas(sh);
        L.push((pw ? '✅ ' : '⚠️ ') + o.kode + ': kolom tugas siap' + (pw ? '' : ', PASSWORD DEFAULT BELUM DIISI (akun ASN mutasi masuk tidak bisa dibuat)'));
      });
    } catch (e) {
      L.push('❌ ' + o.kode + ': ' + e.message);
    }
  });
  Logger.log(L.join('\n'));
  return L;
}

// ══════════════════════════════════════════════════════════════════
// v1.1 — TAMBAHAN: masa tugas per tanggal & RIWAYAT LAPORAN BULANAN LINTAS OPD
// ══════════════════════════════════════════════════════════════════
// Apakah pegawai bertugas di OPD ini pada tanggal tertentu? (dipakai laporan harian tanggal lampau & alpha harian)
//  - sebelum TglMulaiTugas atau sesudah TglSelesaiTugas  -> tidak
//  - AKTIF                                               -> ya
//  - NONAKTIF karena mutasi (TglSelesaiTugas terisi)     -> ya pada hari masa tugasnya
//  - NONAKTIF biasa                                      -> tidak (perilaku lama)
function _mutAdaPadaTanggal(p, tglStr) {
  var d = _mutParseTgl(tglStr);
  if (!d) return _mutU(p && p.Status ? p.Status : 'AKTIF') === 'AKTIF';
  var r = _mutAwalAkhir(p);
  if (r.awal && d < r.awal) return false;
  if (r.akhir && d > r.akhir) return false;
  if (_mutU(p.Status || 'AKTIF') === 'AKTIF') return true;
  return !!r.akhir;
}
function _mutAngka(v) {
  return parseInt(v, 10) || 0;
}
// Riwayat laporan BULANAN satu pegawai pada satu tahun, dari semua OPD tempat ia pernah bertugas.
// Angka bulan lampau diambil dari sheet Rekapitulasi (yang disimpan tiap bulan / dikunci saat mutasi);
// bulan berjalan yang belum tersimpan dihitung langsung. Read-only: tidak ada data yang disalin antar-OPD.
// Admin Pemda: semua pegawai. Admin OPD: hanya pegawai yang pernah / sedang tercatat di OPD-nya.
function mutasiRiwayatBulanan(token, nip, tahun) {
  try {
    var k = _mutKonteks(token);
    nip = _mutT(nip);
    tahun = parseInt(tahun, 10);
    if (!nip) return _err('NIP wajib diisi');
    if (!(tahun >= 2000 && tahun <= 2100)) return _err('Tahun tidak valid');
    var nama = {};
    _opdSemua().forEach(function (o) {
      nama[o.kode] = o.nama;
    });
    var kodeList = [];
    _mutRows('RIWAYAT').forEach(function (r) {
      if (_mutT(r.NIP) === nip && kodeList.indexOf(_mutU(r.KodeOPD)) < 0) kodeList.push(_mutU(r.KodeOPD));
    });
    var idx = _mutIndeksCari(nip);
    if (idx && kodeList.indexOf(_mutU(idx.KodeOPD)) < 0) kodeList.push(_mutU(idx.KodeOPD));
    if (!k.pemda && kodeList.indexOf(k.kode) < 0) {
      var pb = _mutDiOPD(k.kode, function () {
        return _mutPegBaca(nip);
      });
      if (!pb) return _err('NIP ini tidak pernah tercatat di OPD Anda');
      kodeList.push(k.kode);
    }
    if (!kodeList.length) return _err('NIP tidak ditemukan. Admin Pemda dapat menjalankan Bangun Indeks terlebih dahulu.');
    var hariIni = _mutHariIni(),
      namaPeg = '',
      segmen = [];
    kodeList.forEach(function (kode) {
      var seg = null;
      try {
        seg = _mutDiOPD(kode, function () {
          var pb2 = _mutPegBaca(nip);
          if (!pb2) return null;
          var tersimpan = {};
          _rows(CONFIG.SHEETS.REKAPITULASI).forEach(function (r) {
            if (_mutT(r.NIP) === nip && _mutAngka(r.Tahun) === tahun) tersimpan[_mutAngka(r.Bulan)] = r;
          });
          var allPagi = null,
            bulanOut = [];
          for (var m = 1; m <= 12; m++) {
            if (!_mutAdaDiBulan(pb2.obj, m, tahun)) continue;
            var rr = tersimpan[m];
            if (rr) {
              bulanOut.push({ bulan: m, tersimpan: true, hadir: _mutAngka(rr.TotalHadir), wfh: _mutAngka(rr.TotalWFH), sakit: _mutAngka(rr.TotalSakit), izin: _mutAngka(rr.TotalIzin), dl: _mutAngka(rr.TotalDL), cuti: _mutAngka(rr.TotalCuti), alpha: _mutAngka(rr.TotalAlpha), diperbarui: rr.UpdatedAt || '' });
            } else if (new Date(tahun, m - 1, 1) <= hariIni) {
              allPagi = allPagi || _rows(CONFIG.SHEETS.APEL_PAGI);
              var h = _hitungRekapBulanan(m, tahun, [pb2.obj], allPagi)[0];
              if (h) bulanOut.push({ bulan: m, tersimpan: false, hadir: h.hadir + h.wfh, wfh: h.wfh, sakit: h.sakit, izin: h.izin, dl: h.dl, cuti: h.cuti, alpha: h.alpha, diperbarui: '' });
            }
          }
          return { namaPegawai: pb2.obj.Nama, kode: kode, nama: nama[kode] || kode, tglMulai: pb2.obj.TglMulaiTugas || '', tglSelesai: pb2.obj.TglSelesaiTugas || '', bulan: bulanOut };
        });
      } catch (eSeg) {
        Logger.log('mutasiRiwayatBulanan ' + kode + ': ' + eSeg.message);
      }
      if (seg) {
        namaPeg = namaPeg || seg.namaPegawai;
        delete seg.namaPegawai;
        segmen.push(seg);
      }
    });
    segmen.sort(function (a, b) {
      var x = _mutParseTgl(a.tglMulai),
        y = _mutParseTgl(b.tglMulai);
      return (x ? x.getTime() : 0) - (y ? y.getTime() : 0);
    });
    return { success: true, nip: nip, nama: namaPeg, tahun: tahun, segmen: segmen };
  } catch (e) {
    return _err(e.message);
  }
}

// ▓▓ BAGIAN: Perangkat.gs (dulu file terpisah) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
// ══════════════════════════════════════════════════════════════════
// MODUL v8.0 — VERIFIKASI PERANGKAT HP & BIOMETRIK PER-ASN (WAJIB)
// File BARU: tambahkan sebagai file script baru bernama "Perangkat" di proyek Apps Script
// (Editor > tanda + di samping "Files" > Script > beri nama Perangkat).
// ──────────────────────────────────────────────────────────────────
// TUJUAN: satu ASN tidak bisa mengabsenkan ASN lain.
//   1) Setiap ASN WAJIB mengganti password awal (DEFAULT_PASSWORD) sebelum mendaftarkan HP.
//   2) Setiap ASN mendaftarkan SATU HP miliknya (sheet "Perangkat"). Absen hanya diterima
//      dari HP terdaftar (DeviceID + kunci rahasia perangkat yang disimpan di browser HP).
//   3) Biometrik (sidik jari / wajah / PIN layar HP) memakai WebAuthn platform authenticator.
//      Kunci privat TIDAK PERNAH keluar dari HP; server hanya menyimpan kunci publik dan
//      memverifikasi tanda tangan di setiap absen (ES256 / RS256, dihitung murni di sini).
//   4) Admin dapat mereset perangkat/biometrik seorang ASN (ganti HP, HP hilang, dst) dari
//      menu Input Pegawai (tombol 📱) atau Pengaturan > Keamanan Absen.
// Pengaturan (sheet Config, diubah dari menu Pengaturan > Keamanan Absen):
//   VERIFIKASI_PERANGKAT = AKTIF | NONAKTIF   (v8.0: default AKTIF = syarat utama; admin tetap bisa menonaktifkan di Pengaturan)
//   VERIFIKASI_BIOMETRIK = AKTIF | NONAKTIF   (AKTIF otomatis mewajibkan perangkat terdaftar)
// Script Properties opsional (Project Settings):
//   RP_ID             = domain frontend, mis. namaanda.github.io  (mengunci biometrik ke domain itu)
//   ORIGIN_DIIZINKAN  = https://namaanda.github.io  (pisahkan dengan koma bila lebih dari satu)
// CATATAN PENTING: WebAuthn TIDAK jalan di dalam iframe Apps Script / Google Sites. Frontend harus
// dibuka dari alamat HTTPS sendiri (mis. GitHub Pages) dengan APEL_API_URL terisi.
// ══════════════════════════════════════════════════════════════════
var PRF_CHALLENGE_TTL = 180; // detik
// ── Pengaturan ─────────────────────────────────────────────────────
function _prfCfgAktif(key) {
  // v8.0: DEFAULT AKTIF. Verifikasi HP + sidik jari adalah syarat utama setiap ASN sebelum bisa absen.
  return String(_getCfgVal(key, 'AKTIF')).trim().toUpperCase() !== 'NONAKTIF';
}
function _prfMode() {
  // v9.3: biometrik (WebAuthn) HANYA diwajibkan bila alamat resmi aplikasi (URL_APLIKASI_RESMI) diisi.
  // Tanpa alamat itu aplikasi dipakai lewat Apps Script (/exec) yang memblokir biometrik, sehingga
  // yang berlaku cukup verifikasi HP terdaftar (tanpa sidik jari) dan TIDAK perlu link GitHub.
  var urlResmi = String(_getCfgVal('URL_APLIKASI_RESMI', '') || _prop('URL_APLIKASI_RESMI') || '').trim();
  var bio = _prfCfgAktif('VERIFIKASI_BIOMETRIK') && !!urlResmi;
  var prf = _prfCfgAktif('VERIFIKASI_PERANGKAT') || bio;
  return { perangkat: prf, biometrik: bio };
}
// v8.0: true bila ASN sudah lengkap verifikasi (password sudah diganti, HP terdaftar, biometrik terdaftar bila diwajibkan).
// Dipakai sebagai penjaga tambahan di endpoint ASN selain absen (mis. unggah foto apel).
function _prfSudahTerverifikasi(sess) {
  try {
    if (sess.impersonasi) return true; // admin mengabsenkan atas nama ASN
    var mode = _prfMode();
    if (!(mode.perangkat || mode.biometrik)) return true;
    if (String(sess.role).toUpperCase() !== 'ASN') return true;
    if (_prfPasswordDefault(sess)) return false;
    var rec = _prfAktifByNip(sess.nip);
    if (!rec) return false;
    if (mode.biometrik && !rec.CredentialID) return false;
    return true;
  } catch (e) { return false; }
}
// ── Util byte ──────────────────────────────────────────────────────
function _prfToUnsigned(arr) {
  var o = new Array(arr.length);
  for (var i = 0; i < arr.length; i++) { o[i] = arr[i] < 0 ? arr[i] + 256 : arr[i]; }
  return o;
}
function _prfToSigned(arr) {
  var o = new Array(arr.length);
  for (var i = 0; i < arr.length; i++) { o[i] = arr[i] > 127 ? arr[i] - 256 : arr[i]; }
  return o;
}
function _prfB64uToBytes(s) {
  s = String(s || '').replace(/-/g, '+').replace(/_/g, '/').replace(/[\s=]+/g, '');
  while (s.length % 4) s += '=';
  return _prfToUnsigned(Utilities.base64Decode(s));
}
function _prfBytesToB64u(bytes) {
  return Utilities.base64EncodeWebSafe(_prfToSigned(bytes)).replace(/=+$/, '');
}
function _prfBytesToUtf8(bytes) {
  return Utilities.newBlob(_prfToSigned(bytes)).getDataAsString('UTF-8');
}
function _prfUtf8ToBytes(str) {
  return _prfToUnsigned(Utilities.newBlob(String(str)).getBytes());
}
function _prfSha256(bytes) {
  return _prfToUnsigned(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, _prfToSigned(bytes)));
}
function _prfSama(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  var d = 0;
  for (var i = 0; i < a.length; i++) { d |= (a[i] ^ b[i]); }
  return d === 0;
}
// ── BigInt helper (dibuat lazy: tidak berisiko saat file dimuat) ────
function _prfBig(bytes) {
  var h = '';
  for (var i = 0; i < bytes.length; i++) { h += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16); }
  return BigInt('0x' + (h || '0'));
}
function _prfMod(a, m) { var r = a % m; return r >= BigInt(0) ? r : r + m; }
function _prfModPow(b, e, m) {
  var r = BigInt(1), zero = BigInt(0), one = BigInt(1);
  b = _prfMod(b, m);
  while (e > zero) {
    if ((e & one) === one) r = (r * b) % m;
    e = e >> one;
    b = (b * b) % m;
  }
  return r;
}
function _prfModInv(a, m) { return _prfModPow(_prfMod(a, m), m - BigInt(2), m); } // m prima
var _prfCurveCache = null;
function _prfCurve() {
  if (!_prfCurveCache) {
    _prfCurveCache = {
      p: BigInt('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff'),
      n: BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'),
      b: BigInt('0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b'),
      gx: BigInt('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'),
      gy: BigInt('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')
    };
  }
  return _prfCurveCache;
}
// Titik Jacobian [X,Y,Z]; null = titik tak hingga. Kurva P-256: a = -3
function _prfJDbl(P, p) {
  if (!P || P[1] === BigInt(0)) return null;
  var X = P[0], Y = P[1], Z = P[2];
  var delta = (Z * Z) % p, gamma = (Y * Y) % p, beta = (X * gamma) % p;
  var alpha = (BigInt(3) * _prfMod((X - delta) * (X + delta), p)) % p;
  var X3 = _prfMod(alpha * alpha - BigInt(8) * beta, p);
  var yz = Y + Z;
  var Z3 = _prfMod(yz * yz - gamma - delta, p);
  var Y3 = _prfMod(alpha * (BigInt(4) * beta - X3) - BigInt(8) * gamma * gamma, p);
  return [X3, Y3, Z3];
}
function _prfJAdd(P, Q, p) {
  if (!P) return Q;
  if (!Q) return P;
  var Z1Z1 = (P[2] * P[2]) % p, Z2Z2 = (Q[2] * Q[2]) % p;
  var U1 = (P[0] * Z2Z2) % p, U2 = (Q[0] * Z1Z1) % p;
  var S1 = (((P[1] * Q[2]) % p) * Z2Z2) % p, S2 = (((Q[1] * P[2]) % p) * Z1Z1) % p;
  var H = _prfMod(U2 - U1, p), r = _prfMod(BigInt(2) * (S2 - S1), p);
  if (H === BigInt(0)) { return r === BigInt(0) ? _prfJDbl(P, p) : null; }
  var H2 = BigInt(2) * H;
  var I = (H2 * H2) % p, J = (H * I) % p, V = (U1 * I) % p;
  var X3 = _prfMod(r * r - J - BigInt(2) * V, p);
  var Y3 = _prfMod(r * (V - X3) - BigInt(2) * S1 * J, p);
  var zz = P[2] + Q[2];
  var Z3 = (_prfMod(zz * zz - Z1Z1 - Z2Z2, p) * H) % p;
  return [X3, Y3, Z3];
}
// Verifikasi ECDSA P-256 / SHA-256. x,y,hash: array byte; r,s: BigInt
function _prfP256Verify(xB, yB, hashB, r, s) {
  var c = _prfCurve(), p = c.p, n = c.n, zero = BigInt(0);
  var qx = _prfBig(xB), qy = _prfBig(yB);
  if (_prfMod(qy * qy, p) !== _prfMod(qx * qx * qx - BigInt(3) * qx + c.b, p)) return false; // titik tidak di kurva
  if (r <= zero || r >= n || s <= zero || s >= n) return false;
  var e = _prfBig(hashB);
  var w = _prfModInv(s, n);
  var u1 = (e * w) % n, u2 = (r * w) % n;
  var G = [c.gx, c.gy, BigInt(1)], Q = [qx, qy, BigInt(1)];
  var GQ = _prfJAdd(G, Q, p);
  var R = null;
  var bits = Math.max(u1.toString(2).length, u2.toString(2).length);
  for (var i = bits - 1; i >= 0; i--) {
    R = _prfJDbl(R, p);
    var b1 = ((u1 >> BigInt(i)) & BigInt(1)) === BigInt(1);
    var b2 = ((u2 >> BigInt(i)) & BigInt(1)) === BigInt(1);
    if (b1 && b2) R = _prfJAdd(R, GQ, p);
    else if (b1) R = _prfJAdd(R, G, p);
    else if (b2) R = _prfJAdd(R, Q, p);
  }
  if (!R) return false;
  var zi = _prfModInv(R[2], p);
  var x = (R[0] * ((zi * zi) % p)) % p;
  return (x % n) === r;
}
// Tanda tangan DER (SEQUENCE{INTEGER r, INTEGER s}); toleransi format mentah 64 byte
function _prfParseSigEc(sig) {
  var r, s;
  if (sig.length === 64) { return { r: _prfBig(sig.slice(0, 32)), s: _prfBig(sig.slice(32)) }; }
  var o = 0;
  if (sig[o++] !== 0x30) throw new Error('Format tanda tangan salah');
  var len = sig[o++]; if (len & 0x80) { o += (len & 0x7f); }
  if (sig[o++] !== 0x02) throw new Error('Format tanda tangan salah (r)');
  var lr = sig[o++]; r = _prfBig(sig.slice(o, o + lr)); o += lr;
  if (sig[o++] !== 0x02) throw new Error('Format tanda tangan salah (s)');
  var ls = sig[o++]; s = _prfBig(sig.slice(o, o + ls));
  return { r: r, s: s };
}
// RSASSA-PKCS1-v1_5 SHA-256 (RS256, dipakai Windows Hello). nB,eB,hashB,sigB: array byte
function _prfRsaVerify(nB, eB, hashB, sigB) {
  var n = _prfBig(nB), e = _prfBig(eB);
  var k = nB.length; while (k > 0 && nB[nB.length - k] === 0) k--; // panjang modulus tanpa nol di depan
  var s = _prfBig(sigB);
  if (s >= n) return false;
  var m = _prfModPow(s, e, n);
  var hex = m.toString(16); while (hex.length < k * 2) hex = '0' + hex;
  var em = [];
  for (var i = 0; i < hex.length; i += 2) em.push(parseInt(hex.substr(i, 2), 16));
  var prefix = [0x30, 0x31, 0x30, 0x0d, 0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x01, 0x05, 0x00, 0x04, 0x20];
  var tail = prefix.concat(hashB);
  var psLen = k - 3 - tail.length;
  if (psLen < 8) return false;
  var exp = [0x00, 0x01];
  for (var j = 0; j < psLen; j++) exp.push(0xff);
  exp.push(0x00);
  exp = exp.concat(tail);
  return _prfSama(em, exp);
}
// ── CBOR minimal (cukup untuk attestationObject & kunci COSE) ───────
function _prfCbor(b, o) {
  var ib = b[o++], mt = ib >> 5, ai = ib & 31, len;
  if (ai < 24) len = ai;
  else if (ai === 24) { len = b[o++]; }
  else if (ai === 25) { len = b[o] * 256 + b[o + 1]; o += 2; }
  else if (ai === 26) { len = ((b[o] * 256 + b[o + 1]) * 256 + b[o + 2]) * 256 + b[o + 3]; o += 4; }
  else throw new Error('CBOR tidak didukung');
  var i, r;
  switch (mt) {
    case 0: return { v: len, o: o };
    case 1: return { v: -1 - len, o: o };
    case 2: return { v: b.slice(o, o + len), o: o + len };
    case 3: return { v: _prfBytesToUtf8(b.slice(o, o + len)), o: o + len };
    case 4: {
      var arr = [];
      for (i = 0; i < len; i++) { r = _prfCbor(b, o); arr.push(r.v); o = r.o; }
      return { v: arr, o: o };
    }
    case 5: {
      var obj = {};
      for (i = 0; i < len; i++) {
        var k = _prfCbor(b, o); o = k.o;
        var v = _prfCbor(b, o); o = v.o;
        obj[String(k.v)] = v.v;
      }
      return { v: obj, o: o };
    }
    case 7: return { v: (len === 20 ? false : (len === 21 ? true : null)), o: o };
    default: throw new Error('CBOR tidak didukung (tipe ' + mt + ')');
  }
}
function _prfParseAuthData(ad) {
  if (!ad || ad.length < 37) throw new Error('authenticatorData tidak valid');
  var out = {
    rpIdHash: ad.slice(0, 32), flags: ad[32],
    signCount: ((ad[33] * 256 + ad[34]) * 256 + ad[35]) * 256 + ad[36]
  };
  if (out.flags & 0x40) {
    var o = 37 + 16;
    var cl = ad[o] * 256 + ad[o + 1]; o += 2;
    out.credId = ad.slice(o, o + cl); o += cl;
    out.cose = _prfCbor(ad, o).v;
  }
  return out;
}
function _prfCoseToPub(c) {
  var alg = c['3'];
  if (alg === -7) {
    if (c['1'] !== 2 || c['-1'] !== 1 || !c['-2'] || !c['-3'] || c['-2'].length !== 32 || c['-3'].length !== 32) {
      throw new Error('Kunci publik P-256 tidak valid');
    }
    return { alg: -7, x: _prfBytesToB64u(c['-2']), y: _prfBytesToB64u(c['-3']) };
  }
  if (alg === -257) {
    if (!c['-1'] || !c['-2']) throw new Error('Kunci publik RSA tidak valid');
    return { alg: -257, n: _prfBytesToB64u(c['-1']), e: _prfBytesToB64u(c['-2']) };
  }
  throw new Error('Algoritma kunci tidak didukung (' + alg + '). Gunakan HP/browser yang mendukung ES256 atau RS256.');
}
// Cek tanda tangan assertion: pub = {alg,...}; signedData = authData || SHA256(clientDataJSON)
function _prfVerifySignature(pub, signedData, sig) {
  var hash = _prfSha256(signedData);
  if (pub.alg === -7) {
    var rs = _prfParseSigEc(sig);
    return _prfP256Verify(_prfB64uToBytes(pub.x), _prfB64uToBytes(pub.y), hash, rs.r, rs.s);
  }
  if (pub.alg === -257) {
    return _prfRsaVerify(_prfB64uToBytes(pub.n), _prfB64uToBytes(pub.e), hash, sig);
  }
  return false;
}
// ── Data sheet Perangkat ───────────────────────────────────────────
function _prfBaca() {
  var sh = _getSheet(CONFIG.SHEETS.PERANGKAT);
  var lr = sh.getLastRow(), lc = Math.max(sh.getLastColumn(), CONFIG.HEADERS.PERANGKAT.length);
  var hdr = sh.getRange(1, 1, 1, lc).getValues()[0].map(function (x) { return String(x).trim(); });
  var rows = [];
  if (lr >= 2) {
    var vals = sh.getRange(2, 1, lr - 1, lc).getValues();
    for (var i = 0; i < vals.length; i++) {
      var o = { _row: i + 2 }, ada = false;
      for (var j = 0; j < hdr.length; j++) {
        if (!hdr[j]) continue;
        var v = vals[i][j];
        if (v !== '' && v !== null) ada = true;
        o[hdr[j]] = (v === null || v === undefined) ? '' : String(v);
      }
      if (ada) rows.push(o);
    }
  }
  return { sheet: sh, hdr: hdr, rows: rows };
}
function _prfAktifByNip(nip) {
  var d = _prfBaca(), n = String(nip || '').trim();
  for (var i = 0; i < d.rows.length; i++) {
    if (String(d.rows[i].NIP).trim() === n && String(d.rows[i].Status).toUpperCase() === 'AKTIF') return d.rows[i];
  }
  return null;
}
// Simpan: obj berisi field; row = nomor baris (update) atau null (baris baru)
function _prfTulis(row, obj) {
  var sh = _getSheet(CONFIG.SHEETS.PERANGKAT);
  var hdr = CONFIG.HEADERS.PERANGKAT;
  var lc = Math.max(sh.getLastColumn(), hdr.length);
  var h = sh.getRange(1, 1, 1, lc).getValues()[0].map(function (x) { return String(x).trim(); });
  if (!row) {
    var arr = h.map(function (k) { return obj[k] === undefined ? '' : obj[k]; });
    var r = sh.getLastRow() + 1;
    var rng = sh.getRange(r, 1, 1, h.length);
    rng.setNumberFormat('@');
    rng.setValues([arr]);
    return r;
  }
  Object.keys(obj).forEach(function (k) {
    var c = h.indexOf(k);
    if (c < 0) return;
    var cell = sh.getRange(row, c + 1);
    cell.setNumberFormat('@');
    cell.setValue(obj[k]);
  });
  return row;
}
function _prfHashKey(k) { return _hashPw('DEVKEY:' + String(k || '')); }
function _prfCocokPerangkat(rec, deviceId, deviceKey) {
  if (!rec || !deviceId || !deviceKey) return false;
  if (String(rec.DeviceID).trim() !== String(deviceId).trim()) return false;
  return String(rec.DeviceKeyHash).trim().toLowerCase() === _prfHashKey(deviceKey).toLowerCase();
}
// ── Challenge (sekali pakai, tersimpan di cache server) ─────────────
function _prfChKey(token, tujuan) {
  return 'PRFCH_' + tujuan + '_' + _hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(token))).substring(0, 32);
}
function _prfBuatChallenge(token, tujuan) {
  var raw = Utilities.getUuid() + Utilities.getUuid() + new Date().getTime() + _prop('SALT');
  var ch = _prfBytesToB64u(_prfToUnsigned(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw)));
  CacheService.getScriptCache().put(_prfChKey(token, tujuan), ch, PRF_CHALLENGE_TTL);
  return ch;
}
function _prfAmbilChallenge(token, tujuan) { // ambil lalu hapus (sekali pakai)
  var c = CacheService.getScriptCache(), k = _prfChKey(token, tujuan);
  var v = c.get(k);
  c.remove(k);
  return v;
}
function _prfParseOrigin(origin) {
  var m = String(origin || '').match(/^(https:\/\/|http:\/\/localhost)([a-z0-9.\-]*)(:\d+)?$/i);
  if (!m) return null;
  var host = (m[1].toLowerCase() === 'https://') ? m[2] : 'localhost';
  if (!host) return null;
  return { host: host.toLowerCase(), origin: String(origin) };
}
function _prfOriginDiizinkan(origin, host) {
  var rp = _prop('RP_ID');
  if (rp && rp.toLowerCase() !== host) return false;
  var izin = _prop('ORIGIN_DIIZINKAN');
  if (izin) {
    var daftar = izin.split(',').map(function (s) { return s.trim().toLowerCase(); });
    if (daftar.indexOf(String(origin).toLowerCase()) < 0) return false;
  }
  return true;
}
function _prfPasswordDefault(sess) {
  try {
    var dp = _defaultPw();
    if (!dp) return false;
    var users = _rows(CONFIG.SHEETS.USERS);
    var un = String(sess.username || '').trim().toLowerCase();
    for (var i = 0; i < users.length; i++) {
      if (String(users[i].Username || '').trim().toLowerCase() === un) {
        return String(users[i].PasswordHash || '').trim().toLowerCase() === _hashPw(dp).toLowerCase();
      }
    }
  } catch (e) { Logger.log('_prfPasswordDefault: ' + e.message); }
  return false;
}
// ══════════════════════════════════════════════════════
// API — ASN
// ══════════════════════════════════════════════════════
// Status keamanan akun/perangkat milik ASN yang sedang login.
// info = { deviceId, deviceKey } dari browser (boleh kosong)
function getStatusPerangkat(token, info) {
  try {
    var sess = _auth(token);
    info = info || {};
    var mode = _prfMode();
    var isAsn = String(sess.role).toUpperCase() === 'ASN';
    var out = {
      success: true, role: sess.role, wajibPerangkat: false, wajibBiometrik: false, wajib: false,
      wajibGantiPassword: false, terdaftar: false, cocok: false, adaBiometrik: false,
      perangkat: null, rpIdTetap: _prop('RP_ID') || '',
      urlResmi: String(_getCfgVal('URL_APLIKASI_RESMI', '') || _prop('URL_APLIKASI_RESMI') || '').trim()
    };
    if (sess.impersonasi) { out.impersonasi = sess.impersonasi; return out; } // v8.5: admin mengabsenkan atas nama ASN, bebas syarat HP/password
    if (!isAsn || !sess.nip) return out;
    out.wajibPerangkat = mode.perangkat;
    out.wajibBiometrik = mode.biometrik;
    out.wajib = mode.perangkat || mode.biometrik;
    out.wajibGantiPassword = _prfPasswordDefault(sess);
    var rec = _prfAktifByNip(sess.nip);
    if (rec) {
      out.terdaftar = true;
      out.adaBiometrik = !!rec.CredentialID;
      out.cocok = _prfCocokPerangkat(rec, info.deviceId, info.deviceKey);
      out.perangkat = { nama: rec.NamaPerangkat, platform: rec.Platform, terdaftarPada: rec.RegisteredAt, terakhirDipakai: rec.LastUsed };
    }
    return out;
  } catch (e) { return _err('Gagal cek status perangkat: ' + e.message); }
}
// ASN mengganti password sendiri (wajib untuk password awal)
function gantiPasswordSaya(token, lama, baru) {
  try {
    var sess = _auth(token);
    if (sess.impersonasi) return { success: false, message: 'Mode lihat (admin sebagai ASN): aksi ini tidak diizinkan.' };
    lama = String(lama === undefined || lama === null ? '' : lama);
    baru = String(baru === undefined || baru === null ? '' : baru);
    if (!lama || !baru) return _err('Password lama dan baru wajib diisi');
    if (baru.length < 8) return _err('Password baru minimal 8 karakter');
    if (baru.length > 100) return _err('Password terlalu panjang');
    if (baru === lama) return _err('Password baru tidak boleh sama dengan password lama');
    var dp = _defaultPw();
    if (dp && baru === dp) return _err('Password baru tidak boleh sama dengan password awal');
    if (baru.toLowerCase() === String(sess.username || '').toLowerCase() || baru === String(sess.nip || '')) {
      return _err('Password baru tidak boleh sama dengan username/NIP');
    }
    var rl;
    try { rl = _checkLoginRateLimit(sess.username); } catch (le) { return _err(le.message); }
    var sheet = _getSheet(CONFIG.SHEETS.USERS);
    var vals = sheet.getDataRange().getValues();
    var h = vals[0].map(function (x) { return String(x).trim(); });
    var iU = h.indexOf('Username'), iH = h.indexOf('PasswordHash');
    if (iU < 0 || iH < 0) return _err('Struktur sheet Users tidak lengkap');
    for (var i = 1; i < vals.length; i++) {
      if (String(vals[i][iU]).trim().toLowerCase() === String(sess.username).trim().toLowerCase()) {
        if (!_pwCocok(lama, vals[i][iH])) {
          try { _recordFailedLogin(rl, sess.username); } catch (le2) { return _err(le2.message); }
          return _err('Password lama salah');
        }
        try { _clearFailedLogin(rl); } catch (ce) {}
        sheet.getRange(i + 1, iH + 1).setValue(_pwHashSimpan(baru));
        SpreadsheetApp.flush();
        try { if (String(sess.role || '').toUpperCase() === 'ADMIN' && _isMulti() && _tenantKode()) _krSinkron(_tenantKode(), sess.username, baru, 'SENDIRI'); } catch (eKr) {}
        _log(sess.username, 'GANTI_PASSWORD_SENDIRI', 'Password diganti oleh pemilik akun');
        return { success: true, message: 'Password berhasil diganti.' };
      }
    }
    return _err('Akun tidak ditemukan');
  } catch (e) { return _err('Gagal ganti password: ' + e.message); }
}
// Minta challenge acak sekali pakai. tujuan: 'DAFTAR' | 'ABSEN'
function mintaChallengeBiometrik(token, tujuan) {
  try {
    var sess = _auth(token);
    if (sess.impersonasi) return { success: false, message: 'Mode lihat (admin sebagai ASN): aksi ini tidak diizinkan.' };
    if (!sess.nip) return _err('Akun Anda belum terhubung ke data pegawai (NIP kosong).');
    tujuan = (String(tujuan).toUpperCase() === 'DAFTAR') ? 'DAFTAR' : 'ABSEN';
    var out = { success: true, tujuan: tujuan, challenge: _prfBuatChallenge(token, tujuan) };
    if (tujuan === 'DAFTAR') {
      out.user = { id: _prfBytesToB64u(_prfUtf8ToBytes(sess.nip)), name: String(sess.nip), displayName: String(sess.nama || sess.nip) };
    } else {
      var rec = _prfAktifByNip(sess.nip);
      if (!rec || !rec.CredentialID) return _err('Biometrik Anda belum didaftarkan.');
      out.credentialId = rec.CredentialID;
    }
    return out;
  } catch (e) { return _err('Gagal membuat tantangan biometrik: ' + e.message); }
}
// Verifikasi attestation (pendaftaran). Mengembalikan {credentialId, pub, signCount, rpId, origin}
function _prfVerifikasiPendaftaran(token, bio) {
  var ch = _prfAmbilChallenge(token, 'DAFTAR');
  if (!ch) throw new Error('Tantangan biometrik kedaluwarsa. Coba daftarkan lagi.');
  if (!bio || !bio.clientDataJSON || !bio.attestationObject || !bio.credentialId) throw new Error('Data biometrik tidak lengkap.');
  var cd = JSON.parse(_prfBytesToUtf8(_prfB64uToBytes(bio.clientDataJSON)));
  if (cd.type !== 'webauthn.create') throw new Error('Jenis data biometrik salah.');
  if (cd.challenge !== ch) throw new Error('Tantangan biometrik tidak cocok. Coba lagi.');
  var po = _prfParseOrigin(cd.origin);
  if (!po) throw new Error('Alamat halaman tidak valid untuk biometrik (wajib HTTPS).');
  if (!_prfOriginDiizinkan(po.origin, po.host)) throw new Error('Biometrik hanya boleh didaftarkan dari alamat resmi aplikasi.');
  var att = _prfCbor(_prfB64uToBytes(bio.attestationObject), 0).v;
  var ad = _prfParseAuthData(att.authData);
  if (!_prfSama(ad.rpIdHash, _prfSha256(_prfUtf8ToBytes(po.host)))) throw new Error('Domain biometrik tidak cocok.');
  if (!(ad.flags & 0x01)) throw new Error('Kehadiran pengguna tidak terdeteksi.');
  if (!(ad.flags & 0x04)) throw new Error('HP tidak memverifikasi biometrik/PIN layar. Aktifkan kunci layar (sidik jari/wajah/PIN) lalu coba lagi.');
  if (!ad.credId || !ad.cose) throw new Error('Kredensial biometrik tidak ditemukan.');
  var credB64 = _prfBytesToB64u(ad.credId);
  if (credB64 !== String(bio.credentialId)) throw new Error('ID kredensial biometrik tidak konsisten.');
  return { credentialId: credB64, pub: _prfCoseToPub(ad.cose), signCount: ad.signCount, rpId: po.host, origin: po.origin };
}
// ASN mendaftarkan HP-nya. p = {deviceId,deviceKey,deviceIdLokal,namaPerangkat,platform,fingerprint,bio}
function daftarPerangkat(token, p) {
  var lock = _kunciSkrip();
  try { lock.waitLock(15000); } catch (eL) { return _err('Sistem sedang sibuk, coba lagi sebentar.'); }
  try {
    var sess = _auth(token);
    if (sess.impersonasi) return { success: false, message: 'Mode lihat (admin sebagai ASN): aksi ini tidak diizinkan.' };
    p = p || {};
    if (String(sess.role).toUpperCase() !== 'ASN' || !sess.nip) return _err('Hanya akun ASN yang terhubung ke NIP yang dapat mendaftarkan perangkat.');
    var mode = _prfMode();
    if (!(mode.perangkat || mode.biometrik)) return _err('Verifikasi perangkat belum diaktifkan oleh admin.');
    if (_prfPasswordDefault(sess)) return { success: false, kode: 'PASSWORD', message: 'Ganti password awal Anda terlebih dahulu sebelum mendaftarkan perangkat.' };
    var nip = String(sess.nip).trim();
    var existing = _prfAktifByNip(nip);
    var upgrade = false;
    if (existing) {
      // Satu-satunya yang boleh: melengkapi biometrik di HP yang sama.
      if (mode.biometrik && !existing.CredentialID && _prfCocokPerangkat(existing, p.deviceId, p.deviceKey)) {
        upgrade = true;
      } else {
        return { success: false, kode: 'SUDAH_TERDAFTAR', message: 'Akun Anda sudah terdaftar pada perangkat "' + (existing.NamaPerangkat || 'lain') + '". Untuk ganti HP, minta admin mereset perangkat Anda.' };
      }
    }
    // Browser ini sudah dipakai ASN lain?
    var semua = _prfBaca().rows;
    var idLokal = String(p.deviceIdLokal || '').trim();
    if (idLokal) {
      for (var i = 0; i < semua.length; i++) {
        if (String(semua[i].DeviceID).trim() === idLokal && String(semua[i].Status).toUpperCase() === 'AKTIF' && String(semua[i].NIP).trim() !== nip) {
          return { success: false, kode: 'PERANGKAT_ASN_LAIN', message: 'HP/browser ini sudah terdaftar atas nama ASN lain (' + semua[i].Nama + '). Satu HP hanya untuk satu ASN. Hubungi admin.' };
        }
      }
    }
    var cred = null;
    if (mode.biometrik) {
      try { cred = _prfVerifikasiPendaftaran(token, p.bio); } catch (ev) { return { success: false, kode: 'BIOMETRIK', message: ev.message }; }
      for (var k = 0; k < semua.length; k++) {
        if (semua[k].CredentialID && semua[k].CredentialID === cred.credentialId && String(semua[k].Status).toUpperCase() === 'AKTIF' && String(semua[k].NIP).trim() !== nip) {
          return { success: false, kode: 'BIOMETRIK', message: 'Kredensial biometrik ini sudah dipakai akun lain.' };
        }
      }
    }
    var now = _nowStr();
    var nama = String(p.namaPerangkat || 'HP').substring(0, 80);
    if (upgrade) {
      _prfTulis(existing._row, {
        CredentialID: cred.credentialId, PublicKey: JSON.stringify(cred.pub), SignCount: String(cred.signCount),
        RpID: cred.rpId, Origin: cred.origin, LastUsed: now
      });
      _log(sess.username, 'PERANGKAT_BIOMETRIK_DILENGKAPI', nip);
      return { success: true, message: 'Biometrik berhasil didaftarkan pada HP Anda.', deviceId: existing.DeviceID };
    }
    var deviceId = 'DV-' + Utilities.getUuid().replace(/-/g, '').substring(0, 12).toUpperCase();
    var deviceKey = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    _prfTulis(null, {
      ID: _genID(), NIP: nip, Nama: String(sess.nama || ''), DeviceID: deviceId, DeviceKeyHash: _prfHashKey(deviceKey),
      CredentialID: cred ? cred.credentialId : '', PublicKey: cred ? JSON.stringify(cred.pub) : '',
      SignCount: cred ? String(cred.signCount) : '0', RpID: cred ? cred.rpId : '', Origin: cred ? cred.origin : '',
      NamaPerangkat: nama, Platform: String(p.platform || '').substring(0, 30), Fingerprint: String(p.fingerprint || '').substring(0, 40),
      Status: 'AKTIF', RegisteredAt: now, LastUsed: '', ResetBy: '', ResetAt: ''
    });
    SpreadsheetApp.flush();
    _log(sess.username, 'DAFTAR_PERANGKAT', nip + ' | ' + nama + (cred ? ' | biometrik' : ' | tanpa biometrik'));
    return { success: true, message: 'Perangkat berhasil didaftarkan' + (cred ? ' beserta biometrik.' : '.'), deviceId: deviceId, deviceKey: deviceKey };
  } catch (e) {
    Logger.log('daftarPerangkat ERROR: ' + e.message);
    return _err('Gagal mendaftarkan perangkat: ' + e.message);
  } finally {
    try { lock.releaseLock(); } catch (er) {}
  }
}
// Dipanggil dari submitAbsenMandiri. Mengembalikan {ok:true} atau {ok:false,kode,message}
function _cekPerangkatAbsen(sess, payload) {
  function gagal(kode, msg) { return { ok: false, kode: kode, message: msg }; }
  try {
    var mode = _prfMode();
    if (!(mode.perangkat || mode.biometrik)) return { ok: true };
    if (String(sess.role).toUpperCase() !== 'ASN') return { ok: true };
    payload = payload || {};
    if (_prfPasswordDefault(sess)) return gagal('PASSWORD', 'Ganti password awal Anda terlebih dahulu sebelum absen.');
    var rec = _prfAktifByNip(sess.nip);
    if (!rec) return gagal('PERANGKAT_BELUM', 'HP Anda belum terdaftar. Daftarkan HP (dan biometrik) Anda dulu sebelum absen.');
    if (!_prfCocokPerangkat(rec, payload.deviceId, payload.deviceKey)) {
      return gagal('PERANGKAT_BEDA', 'Absen DITOLAK: ini bukan HP yang terdaftar atas nama Anda (' + (rec.NamaPerangkat || 'HP terdaftar') + '). Absen hanya bisa dilakukan sendiri dari HP Anda. Jika ganti HP, hubungi admin untuk reset perangkat.');
    }
    var signBaru = null;
    if (mode.biometrik) {
      if (!rec.CredentialID) return gagal('BIOMETRIK_BELUM', 'Biometrik Anda belum didaftarkan. Daftarkan biometrik di HP Anda terlebih dahulu.');
      var bio = payload.bio;
      var ch = _prfAmbilChallenge(sess.token || '', 'ABSEN');
      if (!bio || !bio.signature || !bio.authenticatorData || !bio.clientDataJSON) return gagal('BIOMETRIK', 'Verifikasi biometrik diperlukan. Tempelkan sidik jari / wajah Anda saat diminta.');
      if (!ch) return gagal('BIOMETRIK', 'Tantangan biometrik kedaluwarsa. Ulangi absen.');
      if (String(bio.credentialId) !== String(rec.CredentialID)) return gagal('BIOMETRIK', 'Biometrik bukan milik akun ini.');
      var cdBytes = _prfB64uToBytes(bio.clientDataJSON);
      var cd = JSON.parse(_prfBytesToUtf8(cdBytes));
      if (cd.type !== 'webauthn.get') return gagal('BIOMETRIK', 'Jenis data biometrik salah.');
      if (cd.challenge !== ch) return gagal('BIOMETRIK', 'Tantangan biometrik tidak cocok. Ulangi absen.');
      if (String(cd.origin) !== String(rec.Origin)) return gagal('BIOMETRIK', 'Alamat halaman tidak sama dengan saat pendaftaran biometrik.');
      var ad = _prfB64uToBytes(bio.authenticatorData);
      var adp = _prfParseAuthData(ad);
      if (!_prfSama(adp.rpIdHash, _prfSha256(_prfUtf8ToBytes(rec.RpID)))) return gagal('BIOMETRIK', 'Domain biometrik tidak cocok.');
      if (!(adp.flags & 0x01) || !(adp.flags & 0x04)) return gagal('BIOMETRIK', 'Biometrik/PIN layar tidak terverifikasi.');
      var signedData = ad.concat(_prfSha256(cdBytes));
      var pub = JSON.parse(rec.PublicKey);
      if (!_prfVerifySignature(pub, signedData, _prfB64uToBytes(bio.signature))) return gagal('BIOMETRIK', 'Tanda tangan biometrik tidak valid. Absen ditolak.');
      var signLama = parseInt(rec.SignCount || '0', 10) || 0;
      if (adp.signCount !== 0 && signLama > 0 && adp.signCount <= signLama) return gagal('BIOMETRIK', 'Terdeteksi kredensial ganda (signCount mundur). Hubungi admin.');
      signBaru = adp.signCount;
    }
    var upd = { LastUsed: _nowStr() };
    if (signBaru !== null) upd.SignCount = String(signBaru);
    try { _prfTulis(rec._row, upd); } catch (eU) { Logger.log('update LastUsed: ' + eU.message); }
    return { ok: true };
  } catch (e) {
    Logger.log('_cekPerangkatAbsen ERROR: ' + e.message);
    return gagal('PERANGKAT_ERROR', 'Verifikasi perangkat gagal: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════
// API — ADMIN
// ══════════════════════════════════════════════════════
function _prfWajibAdmin(token) {
  var s = _auth(token);
  if (String(s.role).toUpperCase() !== 'ADMIN') throw new Error('Akses ditolak. Hanya Admin.');
  return s;
}
// Daftar perangkat AKTIF seluruh ASN (tanpa data rahasia)
function getDaftarPerangkat(token) {
  try {
    _prfWajibAdmin(token);
    var rows = _prfBaca().rows.filter(function (r) { return String(r.Status).toUpperCase() === 'AKTIF'; });
    var fpCount = {};
    rows.forEach(function (r) { if (r.Fingerprint) fpCount[r.Fingerprint] = (fpCount[r.Fingerprint] || 0) + 1; });
    var data = rows.map(function (r) {
      return {
        NIP: r.NIP, Nama: r.Nama, NamaPerangkat: r.NamaPerangkat, Platform: r.Platform,
        AdaBiometrik: !!r.CredentialID, RegisteredAt: r.RegisteredAt, LastUsed: r.LastUsed,
        FpSama: r.Fingerprint ? (fpCount[r.Fingerprint] - 1) : 0
      };
    });
    data.sort(function (a, b) { return String(a.Nama).localeCompare(String(b.Nama)); });
    return { success: true, data: data, mode: _prfMode() };
  } catch (e) { return _err(e.message); }
}
// Admin mereset biometrik & perangkat satu ASN (ASN wajib mendaftar ulang)
function resetPerangkatPegawai(token, nip) {
  var lock = _kunciSkrip();
  try { lock.waitLock(15000); } catch (eL) { return _err('Sistem sedang sibuk, coba lagi sebentar.'); }
  try {
    var sess = _prfWajibAdmin(token);
    nip = String(nip || '').trim();
    if (!nip) return _err('NIP wajib diisi');
    var d = _prfBaca(), n = 0, nama = '';
    d.rows.forEach(function (r) {
      if (String(r.NIP).trim() === nip && String(r.Status).toUpperCase() === 'AKTIF') {
        _prfTulis(r._row, { Status: 'DIRESET', ResetBy: sess.username, ResetAt: _nowStr(), DeviceKeyHash: '' });
        nama = r.Nama; n++;
      }
    });
    SpreadsheetApp.flush();
    if (!n) return _err('ASN ini belum memiliki perangkat terdaftar.');
    _log(sess.username, 'RESET_PERANGKAT', nip + ' - ' + nama);
    return { success: true, message: 'Biometrik & perangkat ' + nama + ' berhasil direset. Pegawai harus mendaftarkan perangkat kembali.' };
  } catch (e) { return _err('Gagal reset perangkat: ' + e.message); }
  finally { try { lock.releaseLock(); } catch (er) {} }
}
// ══════════════════════════════════════════════════════════════
// v8.1 — PENGELOLAAN PASSWORD OLEH ADMIN
// Password disimpan sebagai hash SHA-256 + SALT (satu arah), sehingga password yang
// sudah diganti ASN TIDAK BISA dibaca siapa pun, termasuk admin. Yang bisa dilakukan admin:
//  1) melihat status password (masih awal / sudah diganti ASN) dan, bila masih awal,
//     melihat password awalnya;
//  2) mereset password ASN ke password awal (ASN dipaksa menggantinya saat login berikutnya).
// ══════════════════════════════════════════════════════════════
function _prfCariBarisUser(username) {
  var sheet = _getSheet(CONFIG.SHEETS.USERS);
  var vals = sheet.getDataRange().getValues();
  var h = vals[0].map(function (x) { return String(x).trim(); });
  var iU = h.indexOf('Username'), iH = h.indexOf('PasswordHash'), iR = h.indexOf('Role');
  var un = String(username || '').trim().toLowerCase();
  for (var i = 1; i < vals.length; i++) {
    if (String(vals[i][iU] || '').trim().toLowerCase() === un) {
      return { sheet: sheet, baris: i + 1, kolHash: iH + 1, hash: String(vals[i][iH] || '').trim().toLowerCase(), role: String(vals[i][iR] || '').trim().toUpperCase() };
    }
  }
  return null;
}
function getInfoPasswordUser(token, username) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') return _err('Akses ditolak');
    var dp = _defaultPw();
    if (!dp) return { success: true, status: 'TIDAK_DIKETAHUI', message: 'DEFAULT_PASSWORD belum diisi di Script Properties.' };
    var u = _prfCariBarisUser(username);
    if (!u) return _err('User tidak ditemukan');
    var awal = (u.hash === _hashPw(dp).toLowerCase());
    return { success: true, status: awal ? 'AWAL' : 'DIGANTI', passwordAwal: awal ? dp : '', role: u.role };
  } catch (e) { return _err(e.message); }
}
function resetPasswordKeAwal(token, username) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') return _err('Akses ditolak');
    var dp = _defaultPw();
    if (!dp) return _err('DEFAULT_PASSWORD belum diisi di Script Properties.');
    var u = _prfCariBarisUser(username);
    if (!u) return _err('User tidak ditemukan');
    if (u.role !== 'ASN') return _err('Reset ke password awal hanya untuk akun ASN.');
    u.sheet.getRange(u.baris, u.kolHash).setValue(_hashPw(dp));
    SpreadsheetApp.flush();
    try { resetKunciLogin(String(username).trim().toLowerCase()); } catch (e1) {}
    try { _log(sess.username, 'RESET_PASSWORD', 'Reset password ke awal: ' + username); } catch (e2) {}
    return { success: true, passwordAwal: dp, message: 'Password ' + username + ' direset ke password awal. ASN wajib menggantinya saat login berikutnya.' };
  } catch (e) { return _err(e.message); }
}
// v8.3 — Admin "masuk sebagai ASN" untuk MENGABSENKAN (mis. pimpinan yang sedang rapat).
// Boleh: absen + unggah foto apel (dicatat sebagai 'Diabsenkan admin <nama>', wajib ada keterangan).
// Tetap DILARANG: daftar HP/biometrik dan ganti password ASN (kredensial identitas ASN).
// Setiap penggunaan dicatat di Log.
function masukSebagaiASN(token, username) {
  try {
    var sess = _auth(token);
    // v9.18: boleh Admin OPD ATAU Super Admin (Admin Pemda) yang sedang membuka OPD (viaPemda).
    // Dilarang: sesi yang sudah berupa mode ASN (impersonasi) agar tidak berantai.
    var roleSesi = String(sess.role || '').toUpperCase();
    if ((roleSesi !== 'ADMIN' && !sess.viaPemda) || sess.impersonasi) return _err('Akses ditolak');
    var un = String(username || '').trim().toLowerCase();
    var users = _rows(CONFIG.SHEETS.USERS), found = null;
    for (var i = 0; i < users.length; i++) {
      if (String(users[i].Username || '').trim().toLowerCase() === un) { found = users[i]; break; }
    }
    if (!found) return _err('User tidak ditemukan');
    if (String(found.Role || '').trim().toUpperCase() !== 'ASN') return _err('Hanya untuk akun ASN.');
    var t = _genSecureToken();
    var obj = {
      token: t, username: String(found.Username), nama: String(found.Nama || ''), role: 'ASN',
      nip: String(found.NIP || ''), unitKerja: String(found.UnitKerja || ''),
      loginAt: new Date().getTime(), userHash: _hashPw(String(found.Username) + CONFIG.SALT),
      impersonasi: sess.username,
      // FIX: bawa konteks OPD (tanpa ini, mode multi-OPD menolak sesi: "Sesi tidak memiliki konteks OPD")
      opd: sess.opd || '', opdNama: sess.opdNama || '', viaPemda: sess.viaPemda || ''
    };
    _sessionCache().put('SESS_' + t, JSON.stringify(obj), CONFIG.SESSION_EXPIRY);
    try { _log(sess.username, 'LIHAT_SEBAGAI_ASN', 'Admin membuka mode lihat sebagai ' + found.Username); } catch (e1) {}
    return { success: true, token: t, user: { username: obj.username, nama: obj.nama, role: 'ASN', nip: obj.nip, unitKerja: obj.unitKerja,
      opd: obj.opd, opdNama: obj.opdNama, opdStatus: (_isMulti() && obj.opd) ? String((_opdInfo(obj.opd) || {}).status || '') : '', impersonasi: sess.username, viaPemda: !!sess.viaPemda } };
  } catch (e) { return _err(e.message); }
}
// ══════════════════════════════════════════════════════════════
// v8.4 — PASSWORD DEFAULT ASN (menu Manajemen User)
// ══════════════════════════════════════════════════════════════
function _prfHitungPasswordASN() {
  var dp = _defaultPw() || '';
  var dh = dp ? _hashPw(dp).toLowerCase() : '';
  var users = _rows(CONFIG.SHEETS.USERS), total = 0, masihDefault = 0;
  users.forEach(function (u) {
    if (String(u.Role || '').trim().toUpperCase() !== 'ASN') return;
    total++;
    if (dh && String(u.PasswordHash || '').trim().toLowerCase() === dh) masihDefault++;
  });
  return { ada: !!dp, passwordSaatIni: dp, totalASN: total, masihDefault: masihDefault, sudahGanti: total - masihDefault };
}
function getInfoPasswordDefault(token) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN' || sess.impersonasi) return _err('Akses ditolak');
    var r = _prfHitungPasswordASN(); r.success = true; return r;
  } catch (e) { return _err(e.message); }
}
// mode: 'BELUM_GANTI' = hanya ASN yang masih memakai password default lama (disarankan)
//       'SEMUA'       = SEMUA akun ASN direset ke password default baru
function setPasswordDefaultASN(token, passwordBaru, mode) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN' || sess.impersonasi) return _err('Akses ditolak');
    passwordBaru = String(passwordBaru || '');
    if (passwordBaru.length < 6 || passwordBaru.length > 64) return _err('Password default harus 6-64 karakter.');
    if (passwordBaru !== passwordBaru.trim()) return _err('Password tidak boleh diawali/diakhiri spasi.');
    mode = String(mode || 'BELUM_GANTI').toUpperCase();
    if (mode !== 'BELUM_GANTI' && mode !== 'SEMUA') return _err('Mode tidak valid.');
    var lama = _defaultPw() || '';
    var hLama = lama ? _hashPw(lama).toLowerCase() : '';
    var hBaru = _hashPw(passwordBaru);
    var sheet = _getSheet(CONFIG.SHEETS.USERS);
    var rng = sheet.getDataRange(), vals = rng.getValues();
    var hd = vals[0].map(function (x) { return String(x).trim(); });
    var iH = hd.indexOf('PasswordHash'), iR = hd.indexOf('Role');
    if (iH < 0 || iR < 0) return _err('Kolom PasswordHash/Role tidak ditemukan di sheet Users.');
    var diubah = 0, kolom = [];
    for (var i = 1; i < vals.length; i++) {
      var cur = String(vals[i][iH] || '').trim();
      var ubah = false;
      if (String(vals[i][iR] || '').trim().toUpperCase() === 'ASN') {
        if (mode === 'SEMUA') ubah = true;
        else if (hLama && cur.toLowerCase() === hLama) ubah = true;
      }
      if (ubah) { kolom.push([hBaru]); diubah++; } else { kolom.push([vals[i][iH]]); }
    }
    if (kolom.length) sheet.getRange(2, iH + 1, kolom.length, 1).setValues(kolom);
    if (_isMulti()) { _cfgUpsert('DEFAULT_PASSWORD', passwordBaru); } else { PropertiesService.getScriptProperties().setProperty('DEFAULT_PASSWORD', passwordBaru); }
    SpreadsheetApp.flush();
    try { _log(sess.username, 'SET_PASSWORD_DEFAULT', 'Mode ' + mode + ', ' + diubah + ' akun ASN diperbarui'); } catch (e1) {}
    var r = _prfHitungPasswordASN();
    return { success: true, diubah: diubah, info: r, message: 'Password default disimpan. ' + diubah + ' akun ASN diperbarui; ASN wajib menggantinya saat login berikutnya.' };
  } catch (e) { return _err(e.message); }
}

// ▓▓ BAGIAN: Pic.gs (dulu file terpisah) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
// ══════════════════════════════════════════════════════════════════
// MODUL v9.11 — PIC (Tim Koordinator Pengawasan Absen)
// File BARU: tambahkan sebagai file script baru bernama "Pic" di proyek Apps Script
// (Editor > tanda + di samping "Files" > Script > beri nama Pic), lalu Deploy ulang
// (Deploy > Manage deployments > Edit > Version: New version).
//
// ATURAN
//   • Akun PIC dibuat & diatur HANYA oleh Admin Pemda (menu "PIC Pengawasan Absen").
//   • Satu PIC mengawasi satu atau banyak OPD (contoh: PIC I -> OPD 1, 2, 3 ...).
//   • PIC HANYA MELIHAT: foto dokumentasi apel, daftar kehadiran harian, rekap bulanan.
//     PIC tidak memiliki konteks OPD di sesinya, sehingga fungsi ubah-data milik Admin OPD/ASN
//     otomatis menolaknya (_auth -> "Sesi tidak memiliki konteks OPD").
//   • Daftar OPD yang diawasi dibaca ULANG dari sheet PemdaPIC pada setiap permintaan,
//     jadi perubahan dari Admin Pemda langsung berlaku (tanpa PIC login ulang).
// Sheet "PemdaPIC" dibuat otomatis di spreadsheet induk Pemda (lihat PEMDA.SHEETS.PIC di Pemda.gs).
// ══════════════════════════════════════════════════════════════════
var PIC = { ROLE: 'PIC', NAMA: 'Tim PIC Pengawasan Absen' };

function _picKol(nama) { return PEMDA.HEADERS.PIC.indexOf(nama) + 1; }
function _picRows() { return _mRows(PEMDA.SHEETS.PIC); }
function _picKodeList(teks) {
  var seen = {}, out = [];
  String(teks || '').split(/[,;\s]+/).forEach(function (k) {
    k = String(k).trim().toUpperCase();
    if (k && !seen[k]) { seen[k] = 1; out.push(k); }
  });
  return out;
}
function _picCari(username) {
  var un = String(username || '').trim().toLowerCase(), hit = null;
  _picRows().forEach(function (r) { if (!hit && String(r.Username || '').trim().toLowerCase() === un) hit = r; });
  return hit;
}

// ── Login PIC ───────────────────────────────────────────────────────
function loginPIC(username, password) {
  try {
    username = String(username === undefined || username === null ? '' : username).trim().toLowerCase();
    password = String(password === undefined || password === null ? '' : password);
    if (!username || !password) return _err('Username dan password wajib diisi');
    if (username.length > 50 || password.length > 100) return _err('Input tidak valid');
    var cfgErr = _cekKonfigurasiLogin();
    if (cfgErr) return _err(cfgErr);
    if (!_isMulti()) return _err('Modul Pemda belum dipasang. Jalankan setupPemda() sekali dari editor Apps Script.');
    var rl;
    try { rl = _checkLoginRateLimit('PIC:' + username); } catch (le) { return _err(le.message); }
    var found = _picCari(username);
    if (found && String(found.Status || '').trim().toUpperCase() !== 'AKTIF') return _err('Akun tidak aktif. Hubungi Admin Pemda.');
    var ok = found && _pwCocok(password, found.PasswordHash);
    if (!ok) {
      try { _recordFailedLogin(rl, username); } catch (le2) { return _err(le2.message); }
      return _err('Username atau password salah');
    }
    try { _clearFailedLogin(rl); } catch (ce) {}
    _pwUpgradeAman(_mSheet(PEMDA.SHEETS.PIC), found._row, _picKol('PasswordHash'), password, found.PasswordHash);
    var token = _genSecureToken();
    var sess = { token: token, username: found.Username, nama: found.Nama, role: PIC.ROLE, nip: '', unitKerja: 'PIC',
      opd: '', opdNama: PIC.NAMA, loginAt: new Date().getTime(), userHash: _hashPw(username + CONFIG.SALT) };
    _sessionCache().put('SESS_' + token, JSON.stringify(sess), CONFIG.SESSION_EXPIRY);
    try { _mSheet(PEMDA.SHEETS.PIC).getRange(found._row, _picKol('LastLogin')).setValue(_nowStr()); } catch (we) {}
    try { _krSinkron('@PIC', found.Username, password, 'LOGIN'); } catch (eKr) {}
    _pemdaLog(found.Username, 'LOGIN_PIC', 'Login Tim PIC');
    return { success: true, token: token, user: { username: sess.username, nama: sess.nama, role: PIC.ROLE, nip: '',
      unitKerja: 'PIC', opd: '', opdNama: PIC.NAMA } };
  } catch (e) {
    Logger.log('loginPIC ERROR: ' + e.message);
    return _err('Login gagal karena kesalahan server.');
  }
}

// Otorisasi PIC: sesi harus berperan PIC, akun masih AKTIF, lalu daftar OPD diambil dari sheet.
function _picAuth(token) {
  if (!token) throw new Error('Token tidak disertakan, silakan login ulang');
  var raw = _sessionCache().get('SESS_' + token);
  if (!raw) throw new Error('Sesi berakhir, silakan login kembali');
  var s = JSON.parse(raw);
  if (String(s.role || '').toUpperCase() !== PIC.ROLE) throw new Error('Akses ditolak. Hanya Tim PIC.');
  // v9.12: sesi "masuk sebagai PIC" dibuka Admin Pemda / Tim Pengembang (s.picImpersonasi); wajib masih valid pembukanya
  if (s.viaPemda && !s.picImpersonasi) throw new Error('Akses ditolak. Hanya Tim PIC.');
  if (s.viaPemda && !_pembukaPemdaAktif(s.viaPemda)) throw new Error('Sesi berakhir, silakan login kembali');
  _sessionCache().put('SESS_' + token, raw, CONFIG.SESSION_EXPIRY);
  var row = _picCari(s.username);
  if (!row) throw new Error('Akun PIC tidak ditemukan');
  if (!s.viaPemda && String(row.Status || '').trim().toUpperCase() !== 'AKTIF') throw new Error('Akun PIC tidak aktif. Hubungi Admin Pemda.');
  var peta = {};
  _opdSemua().forEach(function (o) { peta[o.kode] = o; });
  var opd = _picKodeList(row.OPDDiawasi).filter(function (k) { return !!peta[k]; }).map(function (k) { return peta[k]; });
  return { sess: s, row: row, opd: opd };
}
function _picOpdBoleh(ctx, kode) {
  kode = String(kode || '').trim().toUpperCase();
  if (!kode) throw new Error('Pilih OPD terlebih dahulu');
  for (var i = 0; i < ctx.opd.length; i++) { if (ctx.opd[i].kode === kode) return ctx.opd[i]; }
  throw new Error('OPD ini bukan area pengawasan Anda');
}

// ══════════════════════════════════════════════════════════════════
// SISI ADMIN PEMDA: kelola akun PIC & penugasan OPD
// ══════════════════════════════════════════════════════════════════
function pemdaGetPIC(token) {
  try {
    _pemdaAuth(token);
    var opd = _opdSemua(), nama = {};
    opd.forEach(function (o) { nama[o.kode] = o.singkat || o.nama; });
    var data = _picRows().map(function (r) {
      var ks = _picKodeList(r.OPDDiawasi);
      return { Username: r.Username, Nama: r.Nama, Status: r.Status, CreatedAt: r.CreatedAt, LastLogin: r.LastLogin,
        opd: ks, opdNama: ks.map(function (k) { return nama[k] || (k + ' (tidak ditemukan)'); }) };
    });
    return { success: true, data: data,
      opdTersedia: opd.map(function (o) { return { kode: o.kode, nama: o.nama, singkat: o.singkat || o.nama, status: o.status }; }) };
  } catch (e) { return _err(e.message); }
}
function _picValidasiOpd(daftar) {
  var kodeAda = {};
  _opdSemua().forEach(function (o) { kodeAda[o.kode] = 1; });
  var ks = Array.isArray(daftar) ? _picKodeList(daftar.join(',')) : _picKodeList(daftar);
  var salah = ks.filter(function (k) { return !kodeAda[k]; });
  if (salah.length) throw new Error('Kode OPD tidak ditemukan: ' + salah.join(', '));
  return ks;
}
function pemdaTambahPIC(token, data) {
  try {
    var sess = _pemdaAuth(token);
    data = data || {};
    var un = _str(data.username).toLowerCase(), pw = String(data.password || ''), nama = _str(data.nama);
    if (!/^[a-z0-9._-]{4,30}$/.test(un)) return _err('Username 4-30 karakter (huruf kecil, angka, titik, minus, garis bawah).');
    if (pw.length < 8) return _err('Password minimal 8 karakter');
    if (!nama) return _err('Nama wajib diisi (contoh: PIC I)');
    if (_picCari(un)) return _err('Username PIC sudah dipakai');
    if (_mRows(PEMDA.SHEETS.USERS).some(function (u) { return String(u.Username).toLowerCase() === un; })) return _err('Username sudah dipakai akun Admin Pemda');
    var ks;
    try { ks = _picValidasiOpd(data.opd); } catch (ev) { return _err(ev.message); }
    _mSheet(PEMDA.SHEETS.PIC).appendRow([_genID(), un, _pwHashSimpan(pw), nama, 'AKTIF', ks.join(','), _nowStr(), '']);
    try { _krSimpan('@PIC', un, pw, sess.username); } catch (eK) {}
    _pemdaLog(sess.username, 'TAMBAH_PIC', un + ' -> ' + (ks.join(',') || '(belum ada OPD)'));
    return { success: true, message: 'Akun PIC "' + un + '" ditambahkan' };
  } catch (e) { return _err(e.message); }
}
// aksi: 'reset' (nilai = password baru) | 'nama' (nilai = nama baru) | 'opd' (nilai = array kode OPD)
//       | 'aktif' | 'nonaktif' | 'hapus'
function pemdaUbahPIC(token, username, aksi, nilai) {
  try {
    var sess = _pemdaAuth(token);
    var u = _picCari(username);
    if (!u) return _err('Akun PIC tidak ditemukan');
    var un = String(u.Username).trim().toLowerCase(), sh = _mSheet(PEMDA.SHEETS.PIC), pesan;
    if (aksi === 'reset') {
      nilai = String(nilai || '');
      if (nilai.length < 8) return _err('Password minimal 8 karakter');
      sh.getRange(u._row, _picKol('PasswordHash')).setValue(_pwHashSimpan(nilai));
      try { _krSimpan('@PIC', un, nilai, sess.username); } catch (eK) {}
      try { CacheService.getScriptCache().remove(_loginLockKey('PIC:' + un)); } catch (e1) {}
      pesan = 'Password PIC direset';
    } else if (aksi === 'nama') {
      var nm = _str(nilai);
      if (!nm) return _err('Nama tidak boleh kosong');
      sh.getRange(u._row, _picKol('Nama')).setValue(nm);
      pesan = 'Nama diperbarui';
    } else if (aksi === 'opd') {
      var ks;
      try { ks = _picValidasiOpd(nilai); } catch (ev) { return _err(ev.message); }
      sh.getRange(u._row, _picKol('OPDDiawasi')).setNumberFormat('@').setValue(ks.join(','));
      pesan = 'Area pengawasan diperbarui (' + ks.length + ' OPD)';
      _pemdaLog(sess.username, 'UBAH_PIC', un + ' / opd -> ' + ks.join(','));
      return { success: true, message: pesan };
    } else if (aksi === 'aktif' || aksi === 'nonaktif') {
      sh.getRange(u._row, _picKol('Status')).setValue(aksi === 'aktif' ? 'AKTIF' : 'NONAKTIF');
      pesan = 'Status diperbarui';
    } else if (aksi === 'hapus') {
      sh.deleteRow(u._row);
      try { _krHapus('@PIC', un); } catch (eH) {}
      pesan = 'Akun PIC dihapus';
    } else { return _err('Aksi tidak dikenal'); }
    _pemdaLog(sess.username, 'UBAH_PIC', un + ' / ' + aksi);
    return { success: true, message: pesan };
  } catch (e) { return _err(e.message); }
}

// ══════════════════════════════════════════════════════════════════
// SISI PIC: HANYA MEMBACA
// ══════════════════════════════════════════════════════════════════
function picGetOPDSaya(token) {
  try {
    var c = _picAuth(token);
    return { success: true, user: { username: c.sess.username, nama: c.sess.nama },
      data: c.opd.map(function (o) { return { kode: o.kode, nama: o.nama, singkat: o.singkat || o.nama, status: o.status }; }) };
  } catch (e) { return _err(e.message); }
}
// params: { opd, bulan, tahun } -> bentuk sama dengan pubGetRekapFotoBulanan (untuk tampilan beranda foto)
function picGetRekapFotoBulanan(token, params) {
  try {
    params = params || {};
    var c = _picAuth(token), o = _picOpdBoleh(c, params.opd);
    return _denganTenant(o.kode, function () {
      var r = _rekapFotoBulananCore(params.bulan, params.tahun);
      if (r && r.success) {
        (r.data || []).forEach(function (d) {
          ['pagi', 'sore'].forEach(function (k) { if (d[k]) delete d[k].url; }); // link Drive bersifat privat
        });
      }
      return r;
    });
  } catch (e) { return _err(e.message); }
}
// params: { opd, fileId, ukuran: 'kecil' | 'besar' }
function picGetFotoData(token, params) {
  try {
    params = params || {};
    var c = _picAuth(token), o = _picOpdBoleh(c, params.opd);
    var fileId = String(params.fileId || '').trim();
    if (!/^[A-Za-z0-9_-]{10,}$/.test(fileId)) return _err('ID foto tidak valid');
    return _denganTenant(o.kode, function () {
      // foto harus tercatat pada sheet Foto OPD yang diawasi (cegah ID file Drive sembarang)
      var sah = _rows(CONFIG.SHEETS.FOTO).some(function (r) {
        var st = String(r.StatusFoto || '').toUpperCase();
        return String(r.DriveFileID || '').trim() === fileId && (!st || st === 'BERHASIL');
      });
      if (!sah) return _err('Foto tidak ditemukan');
      return pubGetFotoData({ fileId: fileId, ukuran: params.ukuran });
    });
  } catch (e) { return _err(e.message); }
}
// Daftar hadir per pegawai pada satu tanggal untuk satu OPD yang diawasi
function picGetDetailOPD(token, kode, tanggal) {
  try {
    var c = _picAuth(token), o = _picOpdBoleh(c, kode);
    return _detailOPDInti(o.kode, tanggal);
  } catch (e) { return _err(e.message); }
}
// Rekap bulanan hanya untuk OPD yang diawasi PIC ini
function picGetRekapBulanan(token, bulan, tahun, segarkan) {
  try {
    var c = _picAuth(token);
    bulan = parseInt(bulan, 10); tahun = parseInt(tahun, 10);
    if (!(bulan >= 1 && bulan <= 12) || !(tahun >= 2020 && tahun <= 2100)) return _err('Bulan/tahun tidak valid');
    var ck = 'PIC_REKAP_' + String(c.sess.username).toLowerCase() + '_' + tahun + '_' + bulan + '_' + c.opd.map(function (o) { return o.kode; }).join('-');
    var cache = CacheService.getScriptCache();
    if (!segarkan) {
      var raw = cache.get(ck);
      if (raw) { try { var o0 = JSON.parse(raw); o0.cache = true; return o0; } catch (e0) {} }
    }
    var mulai = new Date().getTime(), data = [], prev = _TENANT, prevC = _ssCache, prevId = _ssCacheId;
    try {
      c.opd.filter(function (o) { return o.status === 'AKTIF'; }).forEach(function (o) {
        var b = { kode: o.kode, nama: o.nama, singkat: o.singkat || o.nama, pegawai: 0, hadir: 0, wfh: 0, sakit: 0, izin: 0, dl: 0, cuti: 0, alpha: 0, ada: false };
        if (new Date().getTime() - mulai > 270000) { b.terlewat = true; data.push(b); return; }
        try {
          _setTenant(o.kode);
          _hitungRekapBulanan(bulan, tahun).forEach(function (x) {
            b.pegawai++;
            b.hadir += x.hadir; b.wfh += x.wfh; b.sakit += x.sakit; b.izin += x.izin;
            b.dl += x.dl; b.cuti += x.cuti; b.alpha += x.alpha;
          });
          b.ada = b.pegawai > 0;
        } catch (eo) { b.error = eo.message; }
        var tt = b.hadir + b.wfh + b.sakit + b.izin + b.dl + b.cuti + b.alpha;
        b.persen = _persen(b.hadir + b.wfh, tt);
        data.push(b);
      });
    } finally { _TENANT = prev; _ssCache = prevC; _ssCacheId = prevId; }
    data.sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama)); });
    var t = { pegawai: 0, hadir: 0, wfh: 0, sakit: 0, izin: 0, dl: 0, cuti: 0, alpha: 0 };
    data.forEach(function (d) { Object.keys(t).forEach(function (k) { t[k] += d[k] || 0; }); });
    t.persen = _persen(t.hadir + t.wfh, t.hadir + t.wfh + t.sakit + t.izin + t.dl + t.cuti + t.alpha);
    var out = { success: true, bulan: bulan, tahun: tahun, data: data, total: t, waktu: _nowStr() };
    try { var js = JSON.stringify(out); if (js.length < 90000) cache.put(ck, js, 300); } catch (ec) {}
    return out;
  } catch (e) { return _err(e.message); }
}
function picGantiPasswordSaya(token, passwordLama, passwordBaru) {
  try {
    var c = _picAuth(token);
    if (c.sess.viaPemda) return _err('Tidak tersedia pada mode Admin Pemda. Atur password PIC lewat menu PIC Pengawasan Absen.');
    passwordBaru = String(passwordBaru || '');
    if (passwordBaru.length < 8) return _err('Password baru minimal 8 karakter');
    if (!_pwCocok(String(passwordLama || ''), c.row.PasswordHash)) return _err('Password lama salah');
    _mSheet(PEMDA.SHEETS.PIC).getRange(c.row._row, _picKol('PasswordHash')).setValue(_pwHashSimpan(passwordBaru));
    try { _krSinkron('@PIC', c.sess.username, passwordBaru, 'SENDIRI'); } catch (eKr) {}
    _pemdaLog(c.sess.username, 'GANTI_PASSWORD_PIC', '');
    return { success: true, message: 'Password berhasil diganti' };
  } catch (e) { return _err(e.message); }
}

// ══════════════════════════════════════════════════════════════════
// v9.12 — ADMIN PEMDA / TIM PENGEMBANG MASUK SEBAGAI PIC
// Membuka tampilan PIC (hanya-lihat) persis seperti yang dilihat PIC tersebut. Tidak mengubah password PIC.
// Aktivitas tercatat di PemdaLog. Akun PIC yang NONAKTIF tetap bisa dibuka Pemda untuk pengecekan.
// ══════════════════════════════════════════════════════════════════
function _pembukaPemdaAktif(label) {
  try {
    label = String(label || '').trim();
    if (label === DEV_LABEL) return !!(_devUsername() && _devPwHash());
    var un = label.toLowerCase();
    return _mRows(PEMDA.SHEETS.USERS).some(function (r) { return String(r.Username).trim().toLowerCase() === un && String(r.Status || '').trim().toUpperCase() === 'AKTIF'; });
  } catch (e) { return false; }
}
function pemdaMasukSebagaiPIC(token, username) {
  try {
    var sess = _pemdaAuth(token), u = _picCari(username);
    if (!u) return _err('Akun PIC tidak ditemukan');
    var t = _genSecureToken(), un = String(u.Username);
    var obj = { token: t, username: un, nama: String(u.Nama || ''), role: PIC.ROLE, nip: '', unitKerja: 'PIC', opd: '', opdNama: PIC.NAMA,
      loginAt: new Date().getTime(), userHash: _hashPw(un + CONFIG.SALT), viaPemda: sess.username, picImpersonasi: true };
    _sessionCache().put('SESS_' + t, JSON.stringify(obj), CONFIG.SESSION_EXPIRY);
    _pemdaLog(sess.username, 'MASUK_SEBAGAI_PIC', un);
    return { success: true, token: t, user: { username: un, nama: obj.nama, role: PIC.ROLE, nip: '', unitKerja: 'PIC', opd: '', opdNama: PIC.NAMA, viaPemda: true } };
  } catch (e) { return _err(e.message); }
}

// ▓▓ BAGIAN: Bupati.gs (dulu file terpisah) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
// ══════════════════════════════════════════════════════════════════
// MODUL v9.20 — BUPATI (puncak jenjang user)
// File BARU: tambahkan sebagai file script baru bernama "Bupati" di proyek Apps Script
// (Editor > tanda + di samping "Files" > Script > beri nama Bupati), lalu Deploy ulang
// (Deploy > Manage deployments > Edit > Version: New version).
//
// JENJANG USER
//   1. BUPATI            : akun tunggal. Membuat/mengatur Admin Pemda dan Admin PIC.
//                          Memiliki seluruh hak Admin Pemda (dashboard, OPD, rekap, log).
//   2. ADMIN PEMDA       : dibuat HANYA oleh Bupati. Membuat/mengatur OPD dan Admin OPD.
//      ADMIN PIC         : setara Admin Pemda, pengawasan absen (hanya melihat).
//   3. ADMIN OPD (ADMIN) : dibuat Admin Pemda. Membuat akun Individu ASN di OPD-nya.
//   4. INDIVIDU ASN      : dibuat Admin OPD.
//   (Tim Pengembang tetap ada sebagai akun darurat di luar jenjang, lewat Script Properties.)
//
// CARA KERJA
//   • Bupati disimpan di sheet PemdaUsers (kolom Role = BUPATI), login lewat pintu "Login Pemda"
//     yang sama. Sesinya berperan ADMIN_PEMDA + penanda bupati:true, sehingga semua menu Pemda
//     yang sudah ada otomatis bisa dipakai, dan menu "Tambah Admin Pemda" hanya muncul untuk Bupati.
//   • Password Bupati TIDAK pernah disalin ke sheet KredensialOPD (tidak bisa dilihat siapa pun).
//   • Akun Bupati tidak tampil dan tidak bisa diubah/dihapus dari menu "User Admin Pemda".
//
// PASANG: jalankan buatAkunBupati('usernameBupati', 'PasswordBaru123', 'Bupati Muna Barat') SEKALI dari editor.
// ══════════════════════════════════════════════════════════════════
var BUPATI = { ROLE: 'BUPATI', NAMA_BAWAAN: 'Bupati Muna Barat' };
// Akun Bupati AWAL: dibuat OTOMATIS oleh kode saat login Pemda pertama, hanya bila belum ada akun Bupati sama sekali.
// Setelah akun ada, nilai ini TIDAK dipakai lagi (password yang diganti lewat menu aplikasi tidak akan ditimpa).
// Ganti password lewat menu "🔑 Ubah Password" setelah login pertama, lalu hapus nilai PASSWORD di bawah.
var BUPATI_AWAL = { USERNAME: 'adminbupati', PASSWORD: 'liwumokesa2026', NAMA: 'Bupati Muna Barat' };

// Pastikan akun Bupati ada. Dipanggil dari _loginPemda. Ringan: hasil "sudah ada" disimpan di cache 6 jam.
function _bupatiPastikanAda() {
  try {
    var cache = CacheService.getScriptCache();
    if (cache.get('BUPATI_ADA')) return;
    if (_bupatiRows().length) { cache.put('BUPATI_ADA', '1', 21600); return; }
    var un = BUPATI_AWAL.USERNAME;
    if (_devUsername() && un === _devUsername()) return;
    _denganKunci(function () {
      if (_bupatiRows().length) return; // dibuat proses lain saat menunggu kunci
      var ada = _mRows(PEMDA.SHEETS.USERS).some(function (r) { return String(r.Username || '').trim().toLowerCase() === un; });
      if (ada) return; // username sudah dipakai akun lain: jangan menimpa
      _mSheet(PEMDA.SHEETS.USERS).appendRow([_genID(), un, _pwHashSimpan(BUPATI_AWAL.PASSWORD), BUPATI_AWAL.NAMA, BUPATI.ROLE, 'AKTIF', _nowStr(), '']);
      try { cache.remove(_loginLockKey(PEMDA.KODE_LOGIN + ':' + un)); } catch (e1) {}
      try { _pemdaLog('SYSTEM', 'BUAT_AKUN_BUPATI_OTOMATIS', un); } catch (e2) {}
    }, 10000);
    if (_bupatiRows().length) cache.put('BUPATI_ADA', '1', 21600);
  } catch (e) { Logger.log('_bupatiPastikanAda: ' + e.message); }
}

function _bupatiRows() {
  return _mRows(PEMDA.SHEETS.USERS).filter(function (u) {
    return String(u.Role || '').trim().toUpperCase() === BUPATI.ROLE;
  });
}

// Otorisasi fungsi khusus Bupati. Status dan role dibaca ULANG dari sheet pada setiap permintaan,
// jadi akun yang dinonaktifkan / dicabut perannya langsung ditolak walau tokennya masih hidup.
function _bupatiAuth(token) {
  var s = _auth(token);
  if (String(s.role).toUpperCase() !== PEMDA.ROLE || s.viaPemda || s.dev || !s.bupati) {
    throw new Error('Akses ditolak. Hanya Bupati.');
  }
  var un = String(s.username || '').trim().toLowerCase();
  var ok = _bupatiRows().some(function (r) {
    return String(r.Username || '').trim().toLowerCase() === un && String(r.Status || '').trim().toUpperCase() === 'AKTIF';
  });
  if (!ok) throw new Error('Akun Bupati tidak aktif');
  return s;
}

// Pintu untuk membuat/mengatur akun Admin Pemda: Bupati (utama) atau Tim Pengembang (darurat).
function _atasanPemdaAuth(token) {
  var s = _auth(token);
  if (s.dev) return _devAuth(token);
  return _bupatiAuth(token);
}

// ── ALAT EDITOR (jalankan manual dari editor Apps Script) ──────────
// Membuat akun Bupati (hanya satu). Tanpa passwordBaru, password dibuat ACAK dan tampil di Execution log.
//   buatAkunBupati('bupatimubar', 'PasswordBaru123', 'Bupati Muna Barat')
function buatAkunBupati(username, passwordBaru, nama) {
  _WEB_MODE = false;
  // Dijalankan lewat tombol Run tanpa isian -> pakai akun awal (BUPATI_AWAL) di atas.
  if (!username && !passwordBaru && !nama) { username = BUPATI_AWAL.USERNAME; passwordBaru = BUPATI_AWAL.PASSWORD; nama = BUPATI_AWAL.NAMA; }
  var un = String(username || '').trim().toLowerCase();
  var pw = String(passwordBaru || '');
  if (!/^[a-z0-9._-]{4,30}$/.test(un)) throw new Error('Username 4-30 karakter (huruf kecil, angka, titik, minus, garis bawah). Contoh: buatAkunBupati("bupatimubar", "PasswordBaru123")');
  if (pw && pw.length < 8) throw new Error('Password minimal 8 karakter');
  if (_devUsername() && un === _devUsername()) throw new Error('Username sama dengan akun Tim Pengembang. Pilih username lain.');
  var sh = _mSheet(PEMDA.SHEETS.USERS);
  var semua = _mRows(PEMDA.SHEETS.USERS);
  var bup = _bupatiRows();
  if (bup.length && String(bup[0].Username || '').trim().toLowerCase() !== un) {
    throw new Error('Akun Bupati sudah ada (' + bup[0].Username + '). Hanya satu akun Bupati. Untuk mengganti password: resetPasswordBupati("PasswordBaru123").');
  }
  var bentrok = semua.filter(function (r) {
    return String(r.Username || '').trim().toLowerCase() === un && String(r.Role || '').trim().toUpperCase() !== BUPATI.ROLE;
  });
  if (bentrok.length) throw new Error('Username "' + un + '" sudah dipakai akun lain di PemdaUsers. Pilih username lain.');
  var msg;
  if (bup.length) {
    if (!pw) {
      msg = 'Akun Bupati "' + un + '" sudah ada -> TIDAK diubah. Untuk mengganti password: resetPasswordBupati("PasswordBaru123").';
      Logger.log(msg);
      return msg;
    }
    sh.getRange(bup[0]._row, 3).setNumberFormat('@').setValue(_pwHashSimpan(pw));
    sh.getRange(bup[0]._row, 6).setValue('AKTIF');
    msg = 'Password Bupati DIATUR ULANG -> username: ' + un + '   password: ' + pw;
  } else {
    var acak = !pw;
    if (!pw) pw = _genPasswordAcak(12);
    sh.appendRow([_genID(), un, _pwHashSimpan(pw), String(nama || BUPATI.NAMA_BAWAAN), BUPATI.ROLE, 'AKTIF', _nowStr(), '']);
    msg = 'AKUN BUPATI DIBUAT -> username: ' + un + '   password: ' + pw + (acak ? '   (dibuat acak, catat!)' : '') + '   Login lewat "Login Pemda". Segera ganti password setelah login pertama.';
  }
  try { CacheService.getScriptCache().remove(_loginLockKey(PEMDA.KODE_LOGIN + ':' + un)); } catch (e) {}
  try { _pemdaLog('SYSTEM', 'BUAT_AKUN_BUPATI', un); } catch (e2) {}
  Logger.log(msg);
  return msg;
}

// Lupa password Bupati: jalankan dari editor.
function resetPasswordBupati(passwordBaru) {
  _WEB_MODE = false;
  passwordBaru = String(passwordBaru || '');
  if (passwordBaru.length < 8) throw new Error('Password minimal 8 karakter');
  var bup = _bupatiRows();
  if (!bup.length) throw new Error('Belum ada akun Bupati. Jalankan buatAkunBupati(...) dulu.');
  var sh = _mSheet(PEMDA.SHEETS.USERS);
  sh.getRange(bup[0]._row, 3).setNumberFormat('@').setValue(_pwHashSimpan(passwordBaru));
  sh.getRange(bup[0]._row, 6).setValue('AKTIF');
  var un = String(bup[0].Username || '').trim().toLowerCase();
  try { CacheService.getScriptCache().remove(_loginLockKey(PEMDA.KODE_LOGIN + ':' + un)); } catch (e) {}
  try { _pemdaLog('SYSTEM', 'RESET_PASSWORD_BUPATI', un); } catch (e2) {}
  Logger.log('Password Bupati "' + un + '" direset.');
  return { success: true };
}

// Cek jenjang akun saat ini. Tidak mengubah data.
function cekJenjangUser() {
  _WEB_MODE = false;
  var L = [];
  var bup = _bupatiRows();
  L.push(bup.length ? '✅ Bupati: ' + bup[0].Username + ' (' + bup[0].Status + ')' : '❌ Belum ada akun Bupati -> jalankan buatAkunBupati(...)');
  var adm = _mRows(PEMDA.SHEETS.USERS).filter(function (u) { return String(u.Role || '').trim().toUpperCase() === PEMDA.ROLE; });
  L.push('Admin Pemda (' + adm.length + '): ' + (adm.map(function (u) { return u.Username + '[' + u.Status + ']'; }).join(', ') || '—'));
  var pic = _picRows();
  L.push('Admin PIC (' + pic.length + '): ' + (pic.map(function (u) { return u.Username + '[' + u.Status + ']'; }).join(', ') || '—'));
  var opd = _opdSemua();
  L.push('OPD terdaftar: ' + opd.length + ' (Admin OPD dan ASN ada di spreadsheet masing-masing OPD)');
  Logger.log(L.join('\n'));
  return L;
}

// ══════════════════════════════════════════════════════════════════
// PANTAU SEMUA USER (khusus Bupati, hanya MEMBACA)
// Satu tabel berisi seluruh jenjang: Admin Pemda, Admin PIC, Admin OPD, dan jumlah ASN per OPD.
// Password TIDAK ikut dikirim. Perubahan akun tetap lewat menu pengelolaan masing-masing.
// Akun Tim Pengembang tidak pernah ditampilkan di sini.
// ══════════════════════════════════════════════════════════════════
function bupatiPantauUser(token) {
  try {
    _bupatiAuth(token);
    var out = [], nm = {}, terlewat = 0, mulai = new Date().getTime();
    var opd = _opdSemua();
    opd.sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama)); });
    opd.forEach(function (o) { nm[o.kode] = o.singkat || o.nama; });
    _mRows(PEMDA.SHEETS.USERS).forEach(function (u) {
      if (String(u.Role || '').trim().toUpperCase() === BUPATI.ROLE) return;
      out.push({ tingkat: 'ADMIN_PEMDA', area: 'Pemda', nama: u.Nama, username: u.Username, status: u.Status, lastLogin: u.LastLogin || '', jumlahASN: '' });
    });
    _picRows().forEach(function (r) {
      var ks = _picKodeList(r.OPDDiawasi);
      out.push({ tingkat: 'PIC', area: ks.map(function (c) { return nm[c] || c; }).join(', ') || '—', nama: r.Nama, username: r.Username, status: r.Status, lastLogin: r.LastLogin || '', jumlahASN: '' });
    });
    opd.forEach(function (o) {
      if (new Date().getTime() - mulai > 240000) { terlewat++; return; }
      try {
        _denganTenant(o.kode, function () {
          var rows = _rows(CONFIG.SHEETS.USERS), asn = 0, asnAktif = 0, adaAdmin = false;
          rows.forEach(function (u) {
            var role = String(u.Role || '').trim().toUpperCase();
            if (role === 'ASN') { asn++; if (String(u.Status || '').trim().toUpperCase() === 'AKTIF') asnAktif++; }
          });
          rows.forEach(function (u) {
            if (String(u.Role || '').trim().toUpperCase() !== 'ADMIN') return;
            adaAdmin = true;
            out.push({ tingkat: 'ADMIN_OPD', area: o.singkat || o.nama, nama: u.Nama, username: u.Username, status: u.Status, lastLogin: u.LastLogin || '', jumlahASN: asnAktif + ' aktif / ' + asn });
          });
          if (!adaAdmin) out.push({ tingkat: 'ADMIN_OPD', area: o.singkat || o.nama, nama: '(belum ada Admin OPD)', username: '', status: o.status, lastLogin: '', jumlahASN: asnAktif + ' aktif / ' + asn });
        });
      } catch (eo) {
        out.push({ tingkat: 'ADMIN_OPD', area: o.singkat || o.nama, nama: 'Gagal dibaca: ' + eo.message, username: '', status: '', lastLogin: '', jumlahASN: '' });
      }
    });
    return { success: true, data: out, terlewat: terlewat };
  } catch (e) { return _err(e.message); }
}

// Riwayat aktivitas seluruh jenjang (200 terakhir). Catatan atas nama Tim Pengembang disembunyikan.
function bupatiGetLog(token) {
  try {
    _bupatiAuth(token);
    var r = _mRows(PEMDA.SHEETS.LOG).filter(function (x) { return String(x.User || '') !== DEV_LABEL; });
    var out = r.slice(Math.max(0, r.length - 200)).reverse().map(function (x) { return { Timestamp: x.Timestamp, User: x.User, Aksi: x.Aksi, Detail: x.Detail }; });
    return { success: true, data: out };
  } catch (e) { return _err(e.message); }
}

// ══════════════════════════════════════════════════════════════════
// TOMBOL SATU KLIK: pilih "buatAdminBupati" di dropdown editor lalu klik Run.
// Membuat akun Bupati: username = adminbupati, password = liwumokesa2026.
//  - Bila akun BELUM ada : dibuat.
//  - Bila akun Bupati SUDAH ada dengan username ini : password DIATUR ULANG ke nilai di bawah, status AKTIF.
//  - Bila sudah ada akun Bupati dengan username LAIN : ditolak (hanya satu akun Bupati).
// Hasil tampil di "Execution log". SEGERA ganti password lewat menu aplikasi setelah login pertama,
// lalu ubah/hapus isi password pada fungsi ini supaya tidak tertinggal di kode.
// ══════════════════════════════════════════════════════════════════
function buatAdminBupati() {
  var USERNAME = 'adminbupati';
  var PASSWORD = 'liwumokesa2026';
  var NAMA = 'Bupati Muna Barat';
  var hasil;
  try {
    hasil = buatAkunBupati(USERNAME, PASSWORD, NAMA);
    // Uji login sungguhan lewat fungsi login() yang sama dengan halaman web
    try {
      SpreadsheetApp.flush();
      var r = login(USERNAME, PASSWORD, PEMDA.KODE_LOGIN, '');
      if (r && r.success && r.user && r.user.bupati) {
        hasil += '\n✅ UJI LOGIN BERHASIL: "' + USERNAME + '" masuk sebagai BUPATI lewat Login Pemda.';
        try { logout(r.token); } catch (eL) {}
      } else {
        hasil += '\n❌ UJI LOGIN GAGAL: ' + (r && r.message ? r.message : 'tanpa pesan') + '  (pastikan Pemda.gs versi baru sudah terpasang dan setupPemda() sudah dijalankan)';
      }
    } catch (eT) {
      hasil += '\n❌ Uji login error: ' + eT.message;
    }
  } catch (e) {
    hasil = '❌ GAGAL membuat akun Bupati: ' + e.message;
  }
  Logger.log(hasil);
  return hasil;
}

// ══════════════════════════════════════════════════════════════════
// BUPATI MASUK SEBAGAI ADMIN PEMDA (memantau / membantu langsung)
// Bupati membuka sesi atas nama satu akun Admin Pemda AKTIF. Sesi itu tidak punya hak Bupati
// (tidak bisa membuat/mengubah Admin Pemda). Kembali ke akun Bupati lewat tombol "Kembali ke Bupati".
// Sesi ini otomatis tidak sah bila akun Bupati pembukanya dinonaktifkan. Pembukaan tercatat di log.
// ══════════════════════════════════════════════════════════════════
function _bupatiPembukaAktif(username) {
  try {
    var un = String(username || '').trim().toLowerCase();
    return _bupatiRows().some(function (r) {
      return String(r.Username || '').trim().toLowerCase() === un && String(r.Status || '').trim().toUpperCase() === 'AKTIF';
    });
  } catch (e) { return false; }
}

function bupatiMasukSebagaiAdminPemda(token, username) {
  try {
    var sess = _bupatiAuth(token);
    var un = String(username || '').trim().toLowerCase();
    if (!un) return _err('Pilih akun Admin Pemda terlebih dahulu');
    var target = null;
    _mRows(PEMDA.SHEETS.USERS).forEach(function (r) {
      if (!target && String(r.Username || '').trim().toLowerCase() === un && String(r.Role || '').trim().toUpperCase() !== BUPATI.ROLE) target = r;
    });
    if (!target) return _err('Akun Admin Pemda tidak ditemukan');
    if (String(target.Status || '').trim().toUpperCase() !== 'AKTIF') return _err('Akun Admin Pemda tidak aktif. Aktifkan dulu lewat menu Akun Admin Pemda.');
    var t = _genSecureToken();
    var obj = { token: t, username: target.Username, nama: target.Nama, role: PEMDA.ROLE, bupati: false, viaBupati: sess.username,
      nip: '', unitKerja: 'PEMDA', opd: '', opdNama: PEMDA.NAMA, loginAt: new Date().getTime(), userHash: _hashPw(un + CONFIG.SALT) };
    _sessionCache().put('SESS_' + t, JSON.stringify(obj), CONFIG.SESSION_EXPIRY);
    _pemdaLog(sess.username, 'MASUK_SEBAGAI_ADMIN_PEMDA', target.Username);
    return { success: true, token: t, user: { username: target.Username, nama: target.Nama, role: PEMDA.ROLE, bupati: false, viaBupati: true, viaPemda: true,
      nip: '', unitKerja: 'PEMDA', opd: '', opdNama: PEMDA.NAMA } };
  } catch (e) { return _err(e.message); }
}

// ▓▓ BAGIAN: Beranda.gs (dulu file terpisah) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
// ══════════════════════════════════════════════════════════════════
// MODUL v8.1 — BERANDA PUBLIK: MONITORING REKAP FOTO DOKUMENTASI APEL
// File BARU: tambahkan sebagai file script baru bernama "Beranda" di proyek Apps Script
// (Editor > tanda + di samping "Files" > Script > beri nama Beranda), lalu Deploy ulang
// (Deploy > Manage deployments > Edit > Version: New version).
//
// Dipakai oleh halaman utama (sebelum login). Hanya MEMBACA data, tanpa token.
// Privasi: yang dikirim ke publik hanya JUMLAH kehadiran per status dan foto
// dokumentasi apel. Daftar nama pegawai yang sakit/izin/alpa TIDAK dikirim.
// ══════════════════════════════════════════════════════════════════
function pubGetRekapFotoBulanan(params) {
  try {
    params = params || {};
    var r = _rekapFotoBulananCore(params.bulan, params.tahun);
    if (!r || !r.success) return r;
    (r.data || []).forEach(function (d) {
      ['pagi', 'sore'].forEach(function (k) {
        if (d[k]) {
          if (d[k].rekap) delete d[k].rekap.nama; // jangan bocorkan nama pegawai ke publik
          delete d[k].url;                         // link Drive tidak dipakai (file bersifat privat)
        }
      });
    });
    return r;
  } catch (e) {
    return _err('Gagal pubGetRekapFotoBulanan: ' + e.message);
  }
}
// Mengembalikan foto sebagai data-URI. Hanya file yang tercatat di sheet Foto
// (status BERHASIL) yang boleh diambil, jadi ID file Drive sembarang akan ditolak.
// params: { fileId, ukuran: 'kecil' (pratinjau ±480px, di-cache) | 'besar' (asli) }
function pubGetFotoData(params) {
  try {
    params = params || {};
    var fileId = String(params.fileId || '').trim();
    if (!/^[A-Za-z0-9_-]{10,}$/.test(fileId)) return _err('ID foto tidak valid');
    var ukuran = String(params.ukuran || 'kecil') === 'besar' ? 'besar' : 'kecil';
    var cache = CacheService.getScriptCache();
    var ckey = 'pubfoto_' + fileId;
    if (ukuran === 'kecil') {
      var hit = cache.get(ckey);
      if (hit) return { success: true, dataUri: hit, cache: true };
    }
    var sah = _rows(CONFIG.SHEETS.FOTO).some(function (r) {
      var st = String(r.StatusFoto || '').toUpperCase();
      return String(r.DriveFileID || '').trim() === fileId && (!st || st === 'BERHASIL');
    });
    if (!sah) return _err('Foto tidak ditemukan');
    var blob = null;
    if (ukuran === 'kecil') {
      try { // thumbnail Drive: ringan, cocok untuk daftar
        var resp = UrlFetchApp.fetch('https://drive.google.com/thumbnail?id=' + fileId + '&sz=w480', {
          headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
          muteHttpExceptions: true
        });
        if (resp.getResponseCode() === 200) blob = resp.getBlob();
      } catch (eTh) { Logger.log('pubGetFotoData thumbnail: ' + eTh.message); }
    }
    if (!blob) blob = DriveApp.getFileById(fileId).getBlob(); // cadangan / ukuran penuh
    var ct = blob.getContentType() || 'image/jpeg';
    if (ct.indexOf('image/') !== 0) return _err('Berkas bukan gambar');
    var dataUri = 'data:' + ct + ';base64,' + Utilities.base64Encode(blob.getBytes());
    if (ukuran === 'kecil' && dataUri.length < 95000) {
      try { cache.put(ckey, dataUri, 21600); } catch (eC) {} // 6 jam
    }
    return { success: true, dataUri: dataUri };
  } catch (e) {
    Logger.log('pubGetFotoData ERROR: ' + e.message);
    return _err('Gagal memuat foto');
  }
}

// ▓▓ BAGIAN: Suket.gs (dulu file terpisah) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
// ══════════════════════════════════════════════════════════════════
// SUKET.GS — UPLOAD BUKTI DUKUNG ABSENSI ASN (v2.4)
//
// Aturan:
//   DL (Perjalanan Dinas) -> upload SPT / Surat Tugas
//   SAKIT                 -> upload Surat Keterangan Sakit
//   IZIN                  -> upload Bukti Izin / Surat Izin
//   CUTI                  -> upload Surat Keterangan Cuti
//   WFH / Hadir / Apel    -> TIDAK perlu upload
//
// ALUR BARU (v2.0):
//   1) ASN mengunggah file  -> status DRAFT (tersimpan, BELUM terlihat Admin OPD)
//   2) ASN menekan tombol "Kirim" -> status TERKIRIM (baru masuk ke Admin OPD)
//   3) Setelah TERKIRIM, file terkunci (ASN tidak bisa ganti).
//   4) Jika tanggal sudah lewat batas (SUKET_HARI_MUNDUR hari), ASN tidak bisa
//      mengunggah / mengganti / mengirim lagi.
//   5) Admin OPD bisa "Buka Kunci" per bukti dukung (tanggal + jenis + ASN) selama
//      SUKET_BUKA_HARI hari, atau "Kunci Kembali" kapan saja. Kunci yang dibuka
//      otomatis selesai begitu ASN menekan Kirim lagi, atau habis masa berlakunya.
//
// BATAS UKURAN: maksimal 200 KB per file (SUKET_MAX_BYTES). Gambar dikecilkan
// otomatis di browser; PDF harus sudah <= 200 KB. Server tetap memeriksa ulang.
// Saat file diganti, file lama dibuang ke Sampah Drive supaya Drive tidak cepat penuh.
//
// v2.1: Admin OPD dapat Upload / Edit / Hapus surat atas nama ASN (simpanSuketAdmin, hapusSuketAdmin).
//
// Butuh di Code.gs: CONFIG.SHEETS.SUKET + SUKETBUKA, CONFIG.HEADERS.SUKET + SUKETBUKA,
// serta 9 nama fungsi di API_FUNCS + _apiMap (7 lama + simpanSuketAdmin + hapusSuketAdmin).
// ══════════════════════════════════════════════════════════════════
var SUKET_JENIS = {
  SPT_DL: { label: 'Surat Perintah Tugas (SPT)', singkat: 'DL / Perjalanan Dinas' },
  SAKIT:  { label: 'Surat Keterangan Sakit',     singkat: 'Sakit' },
  IZIN:   { label: 'Bukti / Surat Izin',         singkat: 'Izin' },
  CUTI:   { label: 'Surat Keterangan Cuti',      singkat: 'Cuti' }
};
var SUKET_MIME_OK = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
var SUKET_MAX_BYTES  = 200 * 1024;   // 204.800 byte = 200 KB (ukuran file asli)
var SUKET_MAX_BASE64 = 274000;       // ≈ 200 KB dalam base64 (pemeriksaan awal sebelum decode)
var SUKET_HARI_MUNDUR = 30;          // ASN bisa melengkapi/mengirim sampai N hari ke belakang. UBAH DI SINI bila perlu.
var SUKET_BUKA_HARI = 3;             // lama kunci dibuka Admin OPD (hari). Admin bisa memilih 1–14 hari.
// ── Helper: buang file surat dari Drive supaya penyimpanan tidak penuh ──
// Bila layanan lanjutan "Drive API" diaktifkan (Services > + > Drive API), file dihapus PERMANEN (kuota langsung lega).
// Bila belum, file dipindah ke Sampah (otomatis terhapus Google setelah 30 hari, tetapi masih memakan kuota selama itu).
function _suketBuangFile(fid) {
  try {
    if (typeof Drive !== 'undefined' && Drive.Files && Drive.Files.remove) { Drive.Files.remove(String(fid)); return true; }
  } catch (eP) { Logger.log('[SUKET] hapus permanen gagal, coba Sampah: ' + eP.message); }
  try { DriveApp.getFileById(String(fid)).setTrashed(true); return true; }
  catch (eT) { Logger.log('[SUKET] gagal membuang file: ' + eT.message); return false; }
}
// Jalankan SEKALI dari editor Apps Script: hapus permanen semua file SUKET_* yang masih ada di Sampah (butuh Drive API aktif).
function bersihkanSampahSuket() {
  var it = DriveApp.getTrashedFiles(), n = 0, gagal = 0;
  while (it.hasNext()) {
    var f = it.next();
    if (String(f.getName()).indexOf('SUKET_') !== 0) continue;
    try { Drive.Files.remove(f.getId()); n++; } catch (e) { gagal++; }
  }
  Logger.log('Dihapus permanen: ' + n + ' file, gagal: ' + gagal + (gagal ? ' (pastikan layanan Drive API sudah ditambahkan)' : ''));
  return { success: true, dihapus: n, gagal: gagal };
}
// ── Helper: tanggal dd/MM/yyyy -> Date (jam 12 siang) atau null ──
function _suketTglDate(tglStr) {
  var m = String(tglStr || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  return new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10), 12, 0, 0);
}
// ── Helper: kumpulkan kebutuhan surat (tanggal+jenis) dari data apel ──
// opsi: { nip: '...' (opsional), dariDate: Date, sampaiDate: Date }
// Mengembalikan peta: key "nip|dd/MM/yyyy|JENIS" -> {nip,nama,unit,jabatan,tanggal,hari,jenis,sesi:[]}
function _suketKebutuhan(opsi) {
  var peta = {};
  var nipFilter = opsi.nip ? String(opsi.nip).trim() : '';
  [[CONFIG.SHEETS.APEL_PAGI, 'PAGI'], [CONFIG.SHEETS.APEL_SORE, 'SORE']].forEach(function (s) {
    var rows = [];
    try { rows = _rows(s[0]); } catch (e) { rows = []; }
    rows.forEach(function (r) {
      var jenis = String(r.JenisApel || '').toUpperCase();
      if (!SUKET_JENIS[jenis]) return;
      var by = String(r.InputBy || '').toUpperCase();
      if (by === 'SYSTEM' || by === 'SYSTEM_AUTO') return;   // otomatis dari sistem tidak perlu surat
      var nip = String(r.NIP || '').trim();
      if (!nip || (nipFilter && nip !== nipFilter)) return;
      var tgl = _normalizeTanggalSafe(r.Tanggal || '');
      var d = _suketTglDate(tgl);
      if (!d) return;
      if (opsi.dariDate && d.getTime() < opsi.dariDate.getTime()) return;
      if (opsi.sampaiDate && d.getTime() > opsi.sampaiDate.getTime()) return;
      var key = nip + '|' + tgl + '|' + jenis;
      var it = peta[key] || (peta[key] = {
        nip: nip, nama: String(r.Nama || ''), unit: String(r.UnitKerja || ''), jabatan: String(r.Jabatan || ''),
        tanggal: tgl, hari: _hari(tgl), jenis: jenis, label: SUKET_JENIS[jenis].label, singkat: SUKET_JENIS[jenis].singkat,
        sesi: [], _t: d.getTime()
      });
      if (it.sesi.indexOf(s[1]) < 0) it.sesi.push(s[1]);
    });
  });
  return peta;
}
// ── Helper: surat aktif (Status bukan DIGANTI / DIHAPUS), peta key -> info (termasuk status DRAFT/TERKIRIM) ──
// Baris lama tanpa Status / berstatus TERKIRIM dianggap sudah terkirim.
function _suketTerunggah(nipFilter) {
  var out = {};
  var rows = [];
  try { rows = _rows(CONFIG.SHEETS.SUKET); } catch (e) { rows = []; }
  rows.forEach(function (r) {
    var st = String(r.Status || '').toUpperCase();
    if (st === 'DIGANTI' || st === 'DIHAPUS') return;
    if (st !== 'DRAFT') st = 'TERKIRIM';
    var nip = String(r.NIP || '').trim();
    if (nipFilter && nip !== String(nipFilter).trim()) return;
    var tgl = _normalizeTanggalSafe(r.Tanggal || '');
    var jenis = String(r.Jenis || '').toUpperCase();
    out[nip + '|' + tgl + '|' + jenis] = {
      id: String(r.ID || ''), namaFile: String(r.NamaFile || ''), mime: String(r.Mime || ''),
      keterangan: String(r.Keterangan || ''), createdAt: String(r.CreatedAt || ''), uploadedBy: String(r.UploadedBy || ''),
      status: st, dikirimAt: String(r.DikirimAt || '')
    };
  });
  return out;
}
// ── Helper: kunci yang sedang DIBUKA Admin OPD dan belum kedaluwarsa, peta key -> {id,sampai,sampaiStr} ──
function _suketBukaMap(nipFilter) {
  var out = {};
  var rows = [];
  var now = new Date().getTime();
  try { rows = _rows(CONFIG.SHEETS.SUKETBUKA); } catch (e) { rows = []; }
  rows.forEach(function (r) {
    if (String(r.Status || '').toUpperCase() !== 'AKTIF') return;
    var nip = String(r.NIP || '').trim();
    if (!nip || (nipFilter && nip !== String(nipFilter).trim())) return;
    var sampai = Number(r.BerlakuSampai) || 0;
    if (sampai <= now) return;
    var key = nip + '|' + _normalizeTanggalSafe(r.Tanggal || '') + '|' + String(r.Jenis || '').toUpperCase();
    out[key] = {
      id: String(r.ID || ''), sampai: sampai,
      sampaiStr: Utilities.formatDate(new Date(sampai), CONFIG.TIMEZONE, 'dd/MM/yyyy HH:mm')
    };
  });
  return out;
}
// ── Helper: hitung apa yang boleh dilakukan ASN pada satu bukti dukung ──
// t = waktu tanggal absen (ms), up = info unggahan (atau undefined), buka = info kunci dibuka (atau undefined)
function _suketHitung(t, up, buka, batasMs, hariIniMs) {
  var dalam = t >= batasMs && t <= hariIniMs;      // masih dalam batas hari
  var terbuka = !!buka && t <= hariIniMs;          // kunci dibuka Admin OPD (tetap tidak boleh tanggal masa depan)
  var status = up ? up.status : 'BELUM';
  var dapatUnggah, dapatKirim, alasan = '';
  if (status === 'TERKIRIM') {
    dapatUnggah = terbuka;                         // setelah dikirim: hanya bisa diganti bila kunci dibuka admin
    dapatKirim = false;
    if (!dapatUnggah) alasan = 'TERKIRIM';
  } else {
    dapatUnggah = dalam || terbuka;
    dapatKirim = (status === 'DRAFT') && dapatUnggah;
    if (!dapatUnggah) alasan = 'LEWAT';
  }
  return {
    status: status, dapatUnggah: dapatUnggah, dapatKirim: dapatKirim,
    terkunci: !dapatUnggah, alasan: alasan,
    dibukaAdmin: terbuka, bukaSampai: buka ? buka.sampaiStr : ''
  };
}
// ══════════════════════════════════════════════════════════════════
// v2.5 — STRUKTUR FOLDER BUKTI DUKUNG: DI DALAM FOLDER OPD (BUKAN FOLDER PEMDA)
//
// MODE MULTI-OPD (normal):
//   <FOLDER OPD YANG DIDAFTARKAN>            <- folder yang sama dengan foto apel OPD itu
//     └─ BUKTI_DUKUNG
//         └─ <YYYY-MM_NamaBulan>             <- mengikuti TANGGAL ABSEN yang dibuktikan
//             └─ <NIP ASN>
//                 └─ SUKET_<JENIS>_<tgl>_<nama>_<nip>_<waktu>.<ext>
//   Bila folder OPD belum terdaftar / tidak bisa dibuka, unggahan DITOLAK dengan pesan jelas.
//   TIDAK ADA lagi jalan cadangan ke folder akar Pemda, sehingga folder Pemda tidak ikut penuh.
//
// MODE SATU OPD (tanpa Pemda): tetap AKAR / NAMA OPD / BULAN / NIP (akar = SUKET_ROOT_FOLDER_ID).
// ══════════════════════════════════════════════════════════════════
var SUKET_ROOT_FOLDER_ID_DEFAULT = '1kA7b88P0nLQnRuiQH1bgLZn8d59CFmcX';   // hanya mode satu OPD
var SUKET_NAMA_FOLDER = 'BUKTI_DUKUNG';
var SUKET_BULAN_NAMA = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function _suketRootId() {
  var p = String(PropertiesService.getScriptProperties().getProperty('SUKET_ROOT_FOLDER_ID') || '').trim();
  return p || SUKET_ROOT_FOLDER_ID_DEFAULT;
}
// Bersihkan nama agar aman sebagai nama folder Drive
function _suketNamaAman(s, maks) {
  return String(s || '').replace(/[\\\/:*?"<>|#%]/g, '-').replace(/\s+/g, ' ').trim().substring(0, maks || 80);
}
// Ambil subfolder bernama `nama` di dalam `induk`; buat bila belum ada
function _suketSubfolder(induk, nama) {
  var it = induk.getFoldersByName(nama);
  while (it.hasNext()) { var f = it.next(); if (!f.isTrashed()) return f; }
  return induk.createFolder(nama);
}
// Folder induk bukti dukung untuk OPD yang sedang aktif.
//  - multi-OPD : <folder OPD terdaftar>/BUKTI_DUKUNG  (error bila folder OPD belum terdaftar / tak bisa dibuka)
//  - satu OPD  : <SUKET_ROOT>/<NAMA OPD>
function _suketFolderRootOPD() {
  if (_isMulti() && _TENANT && _TENANT.kode) {
    var reg = _isoFolderCoba(_tenantFolderId());
    if (!reg) {
      throw new Error('Folder Drive OPD ' + _TENANT.kode + ' belum terdaftar atau tidak dapat dibuka. ' +
        'Admin Pemda: daftarkan folder OPD (menu Pemda > Kelola OPD > Drive) dan pastikan akun skrip berstatus Editor. ' +
        'Bukti dukung sengaja TIDAK disimpan ke folder Pemda.');
    }
    return _suketSubfolder(reg, SUKET_NAMA_FOLDER);
  }
  var akar;
  try { akar = DriveApp.getFolderById(_suketRootId()); }
  catch (eA) { throw new Error('Folder akar bukti dukung tidak dapat dibuka (periksa ID & hak akses Editor): ' + eA.message); }
  var namaOpd = _suketNamaAman((typeof _tenantNama === 'function' ? _tenantNama() : '') || 'OPD_UMUM', 90);
  return _suketFolderOpd(akar, namaOpd, (typeof _tenantKode === 'function' ? _tenantKode() : ''));
}
// Folder tujuan satu bukti dukung: <induk OPD> / BULAN / NIP
// tgl = 'dd/MM/yyyy' (tanggal absen yang dibuktikan). Melempar Error bila folder tidak bisa dibuka.
function _suketFolderAsn(nip, tgl) {
  var m = String(tgl || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) throw new Error('Tanggal tidak valid untuk folder bukti dukung.');
  var bln = parseInt(m[2], 10);
  if (bln < 1 || bln > 12) throw new Error('Bulan tidak valid untuk folder bukti dukung.');
  var nipAman = _suketNamaAman(nip, 30);
  if (!nipAman) throw new Error('NIP kosong, folder ASN tidak bisa dibuat.');
  var namaBulan = m[3] + '-' + m[2] + '_' + SUKET_BULAN_NAMA[bln - 1];
  // kunci singkat supaya dua unggahan bersamaan tidak membuat folder kembar
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var fOpd = _suketFolderRootOPD();
    var fBln = _suketSubfolder(fOpd, namaBulan);
    return _suketSubfolder(fBln, nipAman);
  } finally { try { lock.releaseLock(); } catch (eL) {} }
}
// Siapkan folder BUKTI_DUKUNG di dalam folder OPD untuk semua OPD aktif (nama lama dipertahankan sebagai alias).
function siapkanFolderOPDDiAkar() { return siapkanFolderBuktiDukungSemuaOPD(); }
// Pindahkan file bukti dukung LAMA (yang terlanjur masuk folder Pemda) ke <folder OPD>/BUKTI_DUKUNG/<bulan>/<NIP>.
// ID file TIDAK berubah, jadi tautan & tombol "lihat" di aplikasi tetap hidup. Aman diulang; berhenti sebelum
// batas waktu eksekusi — jalankan lagi sampai "sisa: 0". Semua status dipindah kecuali DIGANTI / DIHAPUS.
function pindahkanBuktiLamaKeStrukturBaru() {
  var mulai = new Date().getTime(), pindah = 0, lewat = 0, gagal = 0, sisa = 0, cache = {};
  var sheet = _getSheet(CONFIG.SHEETS.SUKET), hdr = _suketSiapSheet(sheet), lr = sheet.getLastRow();
  if (lr < 2) return { success: true, pindah: 0, sisa: 0 };
  var cNip = hdr.indexOf('NIP'), cTgl = hdr.indexOf('Tanggal'), cSt = hdr.indexOf('Status'), cFid = hdr.indexOf('DriveFileID');
  var vals = sheet.getRange(2, 1, lr - 1, hdr.length).getValues();
  for (var i = 0; i < vals.length; i++) {
    var st = String(vals[i][cSt] || '').toUpperCase();
    if (st === 'DIGANTI' || st === 'DIHAPUS' || !vals[i][cFid]) continue;
    if (new Date().getTime() - mulai > 270000) { sisa++; continue; }
    try {
      var tgl = _normalizeTanggalSafe(vals[i][cTgl] || ''), nip = String(vals[i][cNip] || '').trim();
      var m = String(tgl).match(/^(\d{2})\/(\d{2})\/(\d{4})$/), kunci = nip + '|' + (m ? m[3] + m[2] : tgl);
      var tujuan = cache[kunci] || (cache[kunci] = _suketFolderAsn(nip, tgl));
      var file = DriveApp.getFileById(String(vals[i][cFid]));
      var ps = file.getParents(), sudah = false;
      while (ps.hasNext()) { if (ps.next().getId() === tujuan.getId()) { sudah = true; break; } }
      if (sudah) { lewat++; continue; }
      file.moveTo(tujuan); pindah++;
    } catch (e) { gagal++; Logger.log('[PINDAH] baris ' + (i + 2) + ': ' + e.message); }
  }
  Logger.log('Dipindah: ' + pindah + ', sudah benar: ' + lewat + ', gagal: ' + gagal + ', sisa: ' + sisa);
  return { success: true, pindah: pindah, sudahBenar: lewat, gagal: gagal, sisa: sisa };
}
function pemindahanBuktiLamaSemuaOPD() {
  var out = [];
  if (!_isMulti()) { out.push(pindahkanBuktiLamaKeStrukturBaru()); }
  else _opdAktifList().forEach(function (o) {
    try { _isoDiOPD(o.kode, function () { var r = pindahkanBuktiLamaKeStrukturBaru(); r.kode = o.kode; out.push(r); }); }
    catch (e) { out.push({ kode: o.kode, error: e.message }); }
  });
  Logger.log(JSON.stringify(out));
  return { success: true, hasil: out };
}
// Jalankan SETELAH pemindahan selesai (sisa: 0): buang folder KOSONG (tanpa file & tanpa subfolder) sisa struktur lama
// di bawah folder akar Pemda. Folder yang masih berisi apa pun TIDAK disentuh. Masuk Sampah Drive (bisa dipulihkan).
function bersihkanFolderKosongBuktiPemda() {
  var mulai = new Date().getTime(), dibuang = 0, dilewati = 0;
  var akarId = _suketRootId();
  var akar = DriveApp.getFolderById(akarId);
  function kosong(f) { return !f.getFiles().hasNext() && !f.getFolders().hasNext(); }
  function telusur(f, dalam) {
    if (new Date().getTime() - mulai > 270000) return;
    var it = f.getFolders(), anak = [];
    while (it.hasNext()) anak.push(it.next());
    anak.forEach(function (c) { telusur(c, true); });
    if (dalam && f.getId() !== akarId && kosong(f)) { f.setTrashed(true); dibuang++; } else if (dalam) { dilewati++; }
  }
  telusur(akar, false);
  Logger.log('Folder kosong dibuang: ' + dibuang + ', folder masih berisi (dibiarkan): ' + dilewati + '. Bila waktu habis, jalankan lagi.');
  return { success: true, dibuang: dibuang, dilewati: dilewati };
}
// ── Helper: folder Drive bukti dukung per OPD (v2.5): <folder OPD terdaftar>/BUKTI_DUKUNG ──
function _suketFolder() { return _suketFolderRootOPD(); }
// Jalankan SEKALI dari editor Apps Script untuk membuat folder BUKTI_DUKUNG semua OPD yang sudah AKTIF
// (OPD yang baru diaktifkan otomatis dibuatkan; OPD lain dibuatkan saat ASN pertama kali mengunggah).
function siapkanFolderBuktiDukungSemuaOPD() {
  var hasil = [];
  if (!_isMulti()) {
    var f = _suketFolder();
    hasil.push('Mode satu OPD: ' + (f ? f.getName() + ' (' + f.getUrl() + ')' : 'GAGAL'));
  } else {
    _opdAktifList().forEach(function (o) {
      try {
        _denganTenant(o.kode, function () {
          var f = _suketFolder();
          hasil.push(o.kode + ' — ' + o.nama + ': ' + (f ? f.getUrl() : 'GAGAL'));
        });
      } catch (e) { hasil.push(o.kode + ': ERROR ' + e.message); }
    });
  }
  Logger.log(hasil.join('\n'));
  return { success: true, hasil: hasil };
}
// ── Helper: pastikan sheet Suket punya kolom DikirimAt (sheet lama belum punya). Mengembalikan header aktual. ──
function _suketSiapSheet(sheet) {
  var lc = sheet.getLastColumn();
  var hdr = lc > 0 ? sheet.getRange(1, 1, 1, lc).getValues()[0] : [];
  if (hdr.indexOf('DikirimAt') < 0) {
    if (sheet.getMaxColumns() <= lc) sheet.insertColumnAfter(lc);
    var c = sheet.getRange(1, lc + 1);
    c.setValue('DikirimAt');
    try { sheet.getRange(1, lc).copyTo(c, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false); } catch (eFmt) {}
    hdr = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  }
  return hdr;
}
// ── Helper: susun satu baris sesuai urutan header aktual ──
function _suketBaris(hdr, obj) {
  return hdr.map(function (h) { return obj.hasOwnProperty(h) ? obj[h] : ''; });
}
// ── Helper: ubah status kunci AKTIF -> statusBaru untuk nip+tanggal+jenis (SELESAI / DICABUT) ──
function _suketTutupBuka(nip, tgl, jenis, statusBaru) {
  var sheet = _getSheet(CONFIG.SHEETS.SUKETBUKA);
  var lr = sheet.getLastRow();
  if (lr < 2) return 0;
  var hdr = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var cNip = hdr.indexOf('NIP'), cTgl = hdr.indexOf('Tanggal'), cJns = hdr.indexOf('Jenis'), cSt = hdr.indexOf('Status');
  var vals = sheet.getRange(2, 1, lr - 1, hdr.length).getValues();
  var n = 0;
  for (var i = 0; i < vals.length; i++) {
    if (String(vals[i][cSt] || '').toUpperCase() !== 'AKTIF') continue;
    if (String(vals[i][cNip] || '').trim() !== nip) continue;
    if (String(vals[i][cJns] || '').toUpperCase() !== jenis) continue;
    if (_normalizeTanggalSafe(vals[i][cTgl] || '') !== tgl) continue;
    sheet.getRange(i + 2, cSt + 1).setValue(statusBaru);
    n++;
  }
  return n;
}
// ══════════════════════════════════════════════════════════════════
// ASN: daftar yang perlu dilengkapi + riwayat unggahan
// ══════════════════════════════════════════════════════════════════
function getSuketSaya(token) {
  try {
    var sess = _auth(token);
    if (!sess.nip) return _err('Akun Anda belum terhubung ke data pegawai (NIP kosong). Hubungi admin.');
    var nip = String(sess.nip).trim();
    var hariIni = _suketTglDate(_todayStr());
    var dari = new Date(hariIni.getTime() - SUKET_HARI_MUNDUR * 86400000);
    var kebutuhan = _suketKebutuhan({ nip: nip, dariDate: dari, sampaiDate: hariIni });
    var ada = _suketTerunggah(nip);
    var perlu = [];
    Object.keys(kebutuhan).forEach(function (k) {
      if (ada[k] && ada[k].status === 'TERKIRIM') return;   // yang masih DRAFT tetap dianggap perlu dikirim
      var it = kebutuhan[k];
      perlu.push({ tanggal: it.tanggal, hari: it.hari, jenis: it.jenis, label: it.label, singkat: it.singkat, sesi: it.sesi,
                   status: ada[k] ? ada[k].status : 'BELUM', _t: it._t });
    });
    perlu.sort(function (a, b) { return b._t - a._t; });
    perlu.forEach(function (p) { delete p._t; });
    var riwayat = [];
    var rows = [];
    try { rows = _rows(CONFIG.SHEETS.SUKET); } catch (e) { rows = []; }
    rows.forEach(function (r) {
      if (String(r.NIP || '').trim() !== nip) return;
      var st = String(r.Status || '').toUpperCase();
      if (st === 'DIGANTI' || st === 'DIHAPUS') return;
      if (st !== 'DRAFT') st = 'TERKIRIM';
      var jenis = String(r.Jenis || '').toUpperCase();
      var tgl = _normalizeTanggalSafe(r.Tanggal || '');
      var d = _suketTglDate(tgl);
      riwayat.push({
        id: String(r.ID || ''), tanggal: tgl, hari: _hari(tgl), jenis: jenis,
        label: (SUKET_JENIS[jenis] || {}).label || jenis,
        namaFile: String(r.NamaFile || ''), mime: String(r.Mime || ''),
        keterangan: String(r.Keterangan || ''), createdAt: String(r.CreatedAt || ''),
        status: st, _t: d ? d.getTime() : 0
      });
    });
    riwayat.sort(function (a, b) { return b._t - a._t; });
    riwayat = riwayat.slice(0, 60);
    riwayat.forEach(function (p) { delete p._t; });
    return { success: true, perlu: perlu, riwayat: riwayat, hariMundur: SUKET_HARI_MUNDUR, maxKB: Math.round(SUKET_MAX_BYTES / 1024) };
  } catch (e) {
    Logger.log('getSuketSaya ERROR: ' + e.message);
    return _err('Gagal memuat surat keterangan: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════════════════
// ASN: unggah surat -> status DRAFT (belum terlihat Admin OPD sampai dikirim)
// payload: { tanggal:'dd/MM/yyyy', jenis:'SPT_DL|SAKIT|IZIN|CUTI', fileData:'data:...;base64,...',
//            namaAsli:'nama file', keterangan:'(opsional)' }
// ══════════════════════════════════════════════════════════════════
function uploadSuket(token, payload) {
  var lock = null;
  try {
    var sess = _auth(token);
    if (!sess.nip) return _err('Akun Anda belum terhubung ke data pegawai (NIP kosong). Hubungi admin.');
    payload = payload || {};
    var nip = String(sess.nip).trim();
    var jenis = String(payload.jenis || '').toUpperCase();
    if (jenis === 'WFH') return _err('WFH tidak perlu mengunggah surat keterangan.');
    if (!SUKET_JENIS[jenis]) return _err('Jenis surat tidak valid.');
    var tgl = _normalizeTanggalSafe(payload.tanggal || '');
    var dTgl = _suketTglDate(tgl);
    if (!dTgl) return _err('Tanggal tidak valid.');
    var hariIni = _suketTglDate(_todayStr());
    if (dTgl.getTime() > hariIni.getTime()) return _err('Tanggal tidak boleh di masa depan.');
    // Wajib sudah tercatat absen dengan jenis tersebut pada tanggal itu
    var kebutuhan = _suketKebutuhan({ nip: nip, dariDate: dTgl, sampaiDate: dTgl });
    if (!kebutuhan[nip + '|' + tgl + '|' + jenis]) {
      return _err('Anda tidak tercatat absen ' + SUKET_JENIS[jenis].singkat + ' pada tanggal ' + tgl +
        '. Lakukan absen terlebih dahulu di menu Absen Pagi/Sore.');
    }
    // KUNCI: sudah terkirim / lewat batas tanggal -> tidak bisa, kecuali dibuka Admin OPD
    var key = nip + '|' + tgl + '|' + jenis;
    var batasMs = hariIni.getTime() - SUKET_HARI_MUNDUR * 86400000;
    var st = _suketHitung(dTgl.getTime(), _suketTerunggah(nip)[key], _suketBukaMap(nip)[key], batasMs, hariIni.getTime());
    if (!st.dapatUnggah) {
      if (st.alasan === 'TERKIRIM') {
        return _err('Bukti dukung tanggal ' + tgl + ' sudah dikirim ke Admin OPD dan terkunci. Hubungi Admin OPD bila perlu mengubahnya.');
      }
      return _err('Batas waktu bukti dukung tanggal ' + tgl + ' (' + SUKET_HARI_MUNDUR + ' hari) sudah lewat dan terkunci. ' +
        'Hubungi Admin OPD untuk membuka kunci.');
    }
    // Validasi file
    var raw = String(payload.fileData || '');
    if (raw.indexOf('data:') !== 0) return _err('File tidak terbaca. Pilih ulang file.');
    var koma = raw.indexOf(',');
    if (koma < 0) return _err('Format file tidak valid.');
    var header = raw.substring(0, koma);
    var b64 = raw.substring(koma + 1).replace(/[\s\r\n]/g, '');
    var mm = header.match(/data:([^;]+)/);
    var mime = mm ? mm[1].toLowerCase().trim() : '';
    if (!SUKET_MIME_OK[mime]) return _err('Format file harus PDF, JPG, PNG, atau WEBP.');
    if (b64.length > SUKET_MAX_BASE64) return _err('Ukuran file terlalu besar. Maksimal ' + Math.round(SUKET_MAX_BYTES / 1024) + ' KB.');
    if (b64.length < 100) return _err('File kosong atau rusak.');
    var bytes;
    try { bytes = Utilities.base64Decode(b64); } catch (eDec) { return _err('File rusak, tidak bisa dibaca.'); }
    if (bytes.length > SUKET_MAX_BYTES) {
      return _err('Ukuran file ' + Math.round(bytes.length / 1024) + ' KB melebihi batas ' + Math.round(SUKET_MAX_BYTES / 1024) + ' KB.');
    }
    // Pegawai & nama
    var pegList = _rows(CONFIG.SHEETS.PEGAWAI);
    var peg = null;
    for (var i = 0; i < pegList.length; i++) {
      if (String(pegList[i].NIP || '').trim() === nip) { peg = pegList[i]; break; }
    }
    var nama = peg ? peg.Nama : sess.nama;
    var unit = peg ? peg.UnitKerja : sess.unitKerja;
    // Simpan ke Drive
    var folder;
    try { folder = _suketFolderAsn(nip, tgl); } catch (eFd) { return _err('Folder Drive tidak dapat diakses: ' + eFd.message); }
    var ext = SUKET_MIME_OK[mime];
    var aman = String(nama || 'ASN').replace(/[^a-zA-Z0-9]/g, '_').substring(0, 24);
    var fname = 'SUKET_' + jenis + '_' + tgl.replace(/\//g, '-') + '_' + aman + '_' + nip + '_' + new Date().getTime() + '.' + ext;
    var file = folder.createFile(Utilities.newBlob(bytes, mime, fname));
    try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); }
    catch (eShare) { Logger.log('[SUKET] setSharing gagal (kebijakan Workspace?): ' + eShare.message); }
    var fileId = file.getId();
    var url = 'https://drive.google.com/file/d/' + fileId + '/view';
    // Tulis ke sheet (kunci supaya tidak bentrok)
    lock = _kunciSkrip();
    lock.waitLock(20000);
    var sheet = _getSheet(CONFIG.SHEETS.SUKET);
    var hdr = _suketSiapSheet(sheet);
    var cNip = hdr.indexOf('NIP'), cJns = hdr.indexOf('Jenis'), cTgl = hdr.indexOf('Tanggal'),
        cSt = hdr.indexOf('Status'), cFid = hdr.indexOf('DriveFileID');
    var lr = sheet.getLastRow();
    var jmlTandai = 0, fileLama = [];
    if (lr >= 2) {
      var vals = sheet.getRange(2, 1, lr - 1, hdr.length).getValues();
      for (var r = 0; r < vals.length; r++) {
        var row = vals[r];
        var stR = String(row[cSt] || '').toUpperCase();
        if (String(row[cNip] || '').trim() === nip && String(row[cJns] || '').toUpperCase() === jenis &&
            _normalizeTanggalSafe(row[cTgl] || '') === tgl && stR !== 'DIGANTI' && stR !== 'DIHAPUS') {
          sheet.getRange(r + 2, cSt + 1).setValue('DIGANTI');
          if (row[cFid]) fileLama.push(String(row[cFid]));
          jmlTandai++;
        }
      }
    }
    var oleh = sess.impersonasi ? (sess.impersonasi + ' (atas nama ' + sess.username + ')') : sess.username;
    var newId = _genID();
    sheet.appendRow(_suketBaris(hdr, {
      ID: newId, Tanggal: _tglToDateObj(tgl), NIP: nip, Nama: nama, UnitKerja: unit, Jenis: jenis,
      Keterangan: String(payload.keterangan || '').trim().substring(0, 300),
      NamaFile: String(payload.namaAsli || fname).substring(0, 150), Mime: mime, FileURL: url, DriveFileID: fileId,
      UploadedBy: oleh, CreatedAt: _nowStr(), Status: 'DRAFT', DikirimAt: ''
    }));
    SpreadsheetApp.flush();
    lock.releaseLock(); lock = null;
    // Hemat ruang Drive: file lama yang diganti dibuang ke Sampah
    fileLama.forEach(function (fid) {
      _suketBuangFile(fid);
    });
    _log(oleh, 'UPLOAD_SUKET', tgl + ' ' + jenis + ' ' + nip + ' (' + Math.round(bytes.length / 1024) + ' KB, DRAFT)' +
      (jmlTandai ? ' (mengganti ' + jmlTandai + ' surat lama)' : ''));
    return {
      success: true, id: newId, status: 'DRAFT',
      message: SUKET_JENIS[jenis].label + ' tanggal ' + tgl + ' berhasil diunggah. Klik tombol "Kirim" agar diterima Admin OPD.'
    };
  } catch (e) {
    try { if (lock) lock.releaseLock(); } catch (e2) {}
    Logger.log('uploadSuket ERROR: ' + e.message);
    return _err('Gagal mengunggah surat: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════════════════
// ASN: KIRIM bukti dukung ke Admin OPD (DRAFT -> TERKIRIM)
// payload: { tanggal:'dd/MM/yyyy', jenis:'SPT_DL|SAKIT|IZIN|CUTI' }
// ══════════════════════════════════════════════════════════════════
function kirimSuket(token, payload) {
  var lock = null;
  try {
    var sess = _auth(token);
    if (!sess.nip) return _err('Akun Anda belum terhubung ke data pegawai (NIP kosong). Hubungi admin.');
    payload = payload || {};
    var nip = String(sess.nip).trim();
    var jenis = String(payload.jenis || '').toUpperCase();
    if (!SUKET_JENIS[jenis]) return _err('Jenis surat tidak valid.');
    var tgl = _normalizeTanggalSafe(payload.tanggal || '');
    var dTgl = _suketTglDate(tgl);
    if (!dTgl) return _err('Tanggal tidak valid.');
    var hariIni = _suketTglDate(_todayStr());
    var key = nip + '|' + tgl + '|' + jenis;
    var batasMs = hariIni.getTime() - SUKET_HARI_MUNDUR * 86400000;
    lock = _kunciSkrip();
    lock.waitLock(20000);
    var up = _suketTerunggah(nip)[key];
    if (!up) { lock.releaseLock(); lock = null; return _err('Belum ada file yang diunggah untuk tanggal ' + tgl + '. Unggah file terlebih dahulu.'); }
    if (up.status === 'TERKIRIM') { lock.releaseLock(); lock = null; return _err('Bukti dukung tanggal ' + tgl + ' sudah dikirim ke Admin OPD.'); }
    var st = _suketHitung(dTgl.getTime(), up, _suketBukaMap(nip)[key], batasMs, hariIni.getTime());
    if (!st.dapatKirim) {
      lock.releaseLock(); lock = null;
      return _err('Batas waktu bukti dukung tanggal ' + tgl + ' sudah lewat dan terkunci. Hubungi Admin OPD untuk membuka kunci.');
    }
    var sheet = _getSheet(CONFIG.SHEETS.SUKET);
    var hdr = _suketSiapSheet(sheet);
    var cNip = hdr.indexOf('NIP'), cJns = hdr.indexOf('Jenis'), cTgl = hdr.indexOf('Tanggal'),
        cSt = hdr.indexOf('Status'), cKirim = hdr.indexOf('DikirimAt');
    var lr = sheet.getLastRow();
    var vals = lr >= 2 ? sheet.getRange(2, 1, lr - 1, hdr.length).getValues() : [];
    var ketemu = 0;
    for (var r = 0; r < vals.length; r++) {
      var row = vals[r];
      if (String(row[cNip] || '').trim() === nip && String(row[cJns] || '').toUpperCase() === jenis &&
          _normalizeTanggalSafe(row[cTgl] || '') === tgl && String(row[cSt] || '').toUpperCase() === 'DRAFT') {
        sheet.getRange(r + 2, cSt + 1).setValue('TERKIRIM');
        sheet.getRange(r + 2, cKirim + 1).setValue(_nowStr());
        ketemu++;
      }
    }
    SpreadsheetApp.flush();
    if (!ketemu) { lock.releaseLock(); lock = null; return _err('Data bukti dukung tidak ditemukan.'); }
    _suketTutupBuka(nip, tgl, jenis, 'SELESAI');     // kunci yang dibuka admin selesai begitu ASN mengirim ulang
    SpreadsheetApp.flush();
    lock.releaseLock(); lock = null;
    var oleh = sess.impersonasi ? (sess.impersonasi + ' (atas nama ' + sess.username + ')') : sess.username;
    _log(oleh, 'KIRIM_SUKET', tgl + ' ' + jenis + ' ' + nip);
    return { success: true, status: 'TERKIRIM', message: SUKET_JENIS[jenis].label + ' tanggal ' + tgl + ' berhasil dikirim ke Admin OPD.' };
  } catch (e) {
    try { if (lock) lock.releaseLock(); } catch (e2) {}
    Logger.log('kirimSuket ERROR: ' + e.message);
    return _err('Gagal mengirim bukti dukung: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════════════════
// Lihat isi surat (pemilik surat; atau ADMIN hanya bila sudah TERKIRIM). Dikirim sebagai data URI.
// ══════════════════════════════════════════════════════════════════
function getFileSuket(token, id) {
  try {
    var sess = _auth(token);
    var rec = null;
    _rows(CONFIG.SHEETS.SUKET).forEach(function (r) { if (String(r.ID || '') === String(id || '')) rec = r; });
    if (!rec) return _err('Surat tidak ditemukan.');
    var stRec = String(rec.Status || '').toUpperCase();
    if (stRec === 'DIHAPUS' || stRec === 'DIGANTI') return _err('Surat ini sudah dihapus atau diganti.');
    var milikSendiri = sess.nip && String(rec.NIP || '').trim() === String(sess.nip).trim();
    if (!milikSendiri && sess.role !== 'ADMIN') return _err('Akses ditolak.');
    if (!milikSendiri && String(rec.Status || '').toUpperCase() === 'DRAFT') {
      return _err('Bukti dukung ini belum dikirim oleh ASN.');
    }
    var file = DriveApp.getFileById(String(rec.DriveFileID || ''));
    var blob = file.getBlob();
    return {
      success: true,
      namaFile: String(rec.NamaFile || file.getName()),
      mime: blob.getContentType(),
      dataUri: 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes())
    };
  } catch (e) {
    return _err('Gagal membuka surat: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════════════════
// ADMIN OPD: pantau bukti dukung per bulan.
// Hanya yang sudah DIKIRIM ASN yang bisa dilihat; DRAFT ditampilkan sebagai "belum dikirim".
// ══════════════════════════════════════════════════════════════════
function getSuketAdmin(token, bulan, tahun) {
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') return _err('Akses ditolak');
    var bln = parseInt(bulan, 10), thn = parseInt(tahun, 10);
    if (!bln || bln < 1 || bln > 12 || !thn) return _err('Bulan/tahun tidak valid');
    var dari = new Date(thn, bln - 1, 1, 12, 0, 0);
    var sampai = new Date(thn, bln, 0, 12, 0, 0);
    var hariIniMs = _suketTglDate(_todayStr()).getTime();
    var batasMs = hariIniMs - SUKET_HARI_MUNDUR * 86400000;
    var kebutuhan = _suketKebutuhan({ dariDate: dari, sampaiDate: sampai });
    var ada = _suketTerunggah('');
    var bukaMap = _suketBukaMap('');
    var data = [];
    Object.keys(kebutuhan).forEach(function (k) {
      var it = kebutuhan[k];
      var up = ada[k];
      var h = _suketHitung(it._t, up, bukaMap[k], batasMs, hariIniMs);
      var kirim = h.status === 'TERKIRIM';
      data.push({
        nip: it.nip, nama: it.nama, unit: it.unit, jabatan: it.jabatan,
        tanggal: it.tanggal, hari: it.hari, jenis: it.jenis, singkat: it.singkat, label: it.label,
        status: h.status,                                  // BELUM | DRAFT | TERKIRIM
        sudah: kirim,                                      // true hanya bila sudah dikirim ASN
        id: kirim ? up.id : '', namaFile: kirim ? up.namaFile : '',
        diunggah: kirim ? (up.dikirimAt || up.createdAt) : '',
        keterangan: kirim ? up.keterangan : '',
        oleh: up ? up.uploadedBy : '',
        adaFile: !!up,                                     // ada file (DRAFT/TERKIRIM)
        terkunci: h.terkunci, alasanKunci: h.alasan,
        dibukaAdmin: h.dibukaAdmin, bukaSampai: h.bukaSampai,
        _t: it._t
      });
    });
    var urut = { BELUM: 0, DRAFT: 1, TERKIRIM: 2 };
    data.sort(function (a, b) {
      if (a.status !== b.status) return urut[a.status] - urut[b.status];
      if (a._t !== b._t) return b._t - a._t;
      return String(a.nama).localeCompare(String(b.nama));
    });
    var sudah = 0, draft = 0, belum = 0;
    data.forEach(function (d) {
      if (d.status === 'TERKIRIM') sudah++; else if (d.status === 'DRAFT') draft++; else belum++;
      delete d._t;
    });
    return {
      success: true, bulan: bln, tahun: thn, total: data.length,
      sudah: sudah, draft: draft, belum: belum, hariMundur: SUKET_HARI_MUNDUR, bukaHari: SUKET_BUKA_HARI, data: data
    };
  } catch (e) {
    Logger.log('getSuketAdmin ERROR: ' + e.message);
    return _err('Gagal memuat data surat: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════════════════
// ADMIN OPD: BUKA KUNCI bukti dukung seorang ASN (tanggal + jenis).
// payload: { nip, tanggal:'dd/MM/yyyy', jenis, hari: (opsional, 1–14, default SUKET_BUKA_HARI) }
// ══════════════════════════════════════════════════════════════════
function bukaKunciSuket(token, payload) {
  var lock = null;
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') return _err('Akses ditolak');
    payload = payload || {};
    var nip = String(payload.nip || '').trim();
    var jenis = String(payload.jenis || '').toUpperCase();
    if (!nip) return _err('NIP tidak valid.');
    if (!SUKET_JENIS[jenis]) return _err('Jenis surat tidak valid.');
    var tgl = _normalizeTanggalSafe(payload.tanggal || '');
    var dTgl = _suketTglDate(tgl);
    if (!dTgl) return _err('Tanggal tidak valid.');
    if (dTgl.getTime() > _suketTglDate(_todayStr()).getTime()) return _err('Tanggal tidak boleh di masa depan.');
    var kebutuhan = _suketKebutuhan({ nip: nip, dariDate: dTgl, sampaiDate: dTgl });
    var it = kebutuhan[nip + '|' + tgl + '|' + jenis];
    if (!it) return _err('ASN tersebut tidak tercatat absen ' + SUKET_JENIS[jenis].singkat + ' pada ' + tgl + '.');
    var hari = parseInt(payload.hari, 10);
    if (!hari || hari < 1) hari = SUKET_BUKA_HARI;
    if (hari > 14) hari = 14;
    lock = _kunciSkrip();
    lock.waitLock(20000);
    _suketTutupBuka(nip, tgl, jenis, 'DICABUT');       // satu kunci aktif saja per bukti dukung
    var sheet = _getSheet(CONFIG.SHEETS.SUKETBUKA);
    var sampaiMs = new Date().getTime() + hari * 86400000;
    var oleh = sess.impersonasi ? (sess.impersonasi + ' (atas nama ' + sess.username + ')') : sess.username;
    sheet.appendRow([_genID(), nip, _tglToDateObj(tgl), jenis, oleh, _nowStr(), sampaiMs, 'AKTIF']);
    SpreadsheetApp.flush();
    lock.releaseLock(); lock = null;
    var sampaiStr = Utilities.formatDate(new Date(sampaiMs), CONFIG.TIMEZONE, 'dd/MM/yyyy HH:mm');
    _log(oleh, 'BUKA_KUNCI_SUKET', tgl + ' ' + jenis + ' ' + nip + ' s.d. ' + sampaiStr);
    return { success: true, message: 'Kunci dibuka untuk ' + it.nama + ' (' + it.singkat + ', ' + tgl + ') sampai ' + sampaiStr + '.', bukaSampai: sampaiStr };
  } catch (e) {
    try { if (lock) lock.releaseLock(); } catch (e2) {}
    Logger.log('bukaKunciSuket ERROR: ' + e.message);
    return _err('Gagal membuka kunci: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════════════════
// ADMIN OPD: KUNCI KEMBALI (batalkan kunci yang masih terbuka)
// payload: { nip, tanggal, jenis }
// ══════════════════════════════════════════════════════════════════
function tutupKunciSuket(token, payload) {
  var lock = null;
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') return _err('Akses ditolak');
    payload = payload || {};
    var nip = String(payload.nip || '').trim();
    var jenis = String(payload.jenis || '').toUpperCase();
    var tgl = _normalizeTanggalSafe(payload.tanggal || '');
    if (!nip || !SUKET_JENIS[jenis] || !_suketTglDate(tgl)) return _err('Data tidak valid.');
    lock = _kunciSkrip();
    lock.waitLock(20000);
    var n = _suketTutupBuka(nip, tgl, jenis, 'DICABUT');
    SpreadsheetApp.flush();
    lock.releaseLock(); lock = null;
    var oleh = sess.impersonasi ? (sess.impersonasi + ' (atas nama ' + sess.username + ')') : sess.username;
    _log(oleh, 'TUTUP_KUNCI_SUKET', tgl + ' ' + jenis + ' ' + nip);
    return { success: true, message: n ? 'Bukti dukung dikunci kembali.' : 'Kunci tidak sedang terbuka.' };
  } catch (e) {
    try { if (lock) lock.releaseLock(); } catch (e2) {}
    return _err('Gagal mengunci kembali: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════════════════
// ASN: kalender bukti dukung per bulan.
// Per tanggal:
//   - surat[] : absen DL/SAKIT/IZIN/CUTI yang butuh surat, lengkap dengan status
//               (BELUM / DRAFT / TERKIRIM), dapatUnggah, dapatKirim, terkunci
//   - lain[]  : absen yang tidak butuh surat (HADIR / APEL / WFH) -> hanya penanda
// ══════════════════════════════════════════════════════════════════
function getSuketBulan(token, bulan, tahun) {
  try {
    var sess = _auth(token);
    if (!sess.nip) return _err('Akun Anda belum terhubung ke data pegawai (NIP kosong). Hubungi admin.');
    var nip = String(sess.nip).trim();
    var bln = parseInt(bulan, 10), thn = parseInt(tahun, 10);
    if (!bln || bln < 1 || bln > 12 || !thn) return _err('Bulan/tahun tidak valid');
    var dari = new Date(thn, bln - 1, 1, 12, 0, 0);
    var sampai = new Date(thn, bln, 0, 12, 0, 0);
    var hariIniMs = _suketTglDate(_todayStr()).getTime();
    var batasMs = hariIniMs - SUKET_HARI_MUNDUR * 86400000;
    var kebutuhan = _suketKebutuhan({ nip: nip, dariDate: dari, sampaiDate: sampai });
    var ada = _suketTerunggah(nip);
    var bukaMap = _suketBukaMap(nip);
    var hari = {};
    var ringkas = {};
    Object.keys(SUKET_JENIS).forEach(function (j) {
      ringkas[j] = { label: SUKET_JENIS[j].singkat, total: 0, sudah: 0, draft: 0 };
    });
    function _slot(tgl) {
      return hari[tgl] || (hari[tgl] = { tanggal: tgl, hari: _hari(tgl), surat: [], lain: [] });
    }
    // 1) Hari yang butuh surat
    Object.keys(kebutuhan).forEach(function (k) {
      var it = kebutuhan[k];
      var up = ada[k];
      var h = _suketHitung(it._t, up, bukaMap[k], batasMs, hariIniMs);
      _slot(it.tanggal).surat.push({
        jenis: it.jenis, label: it.label, singkat: it.singkat, sesi: it.sesi,
        status: h.status,
        sudah: h.status === 'TERKIRIM',                    // "sudah" = sudah DIKIRIM ke Admin OPD
        id: up ? up.id : '', namaFile: up ? up.namaFile : '',
        dapatUnggah: h.dapatUnggah, dapatKirim: h.dapatKirim,
        terkunci: h.terkunci, alasanKunci: h.alasan,
        dibukaAdmin: h.dibukaAdmin, bukaSampai: h.bukaSampai,
        dikirimAt: up ? up.dikirimAt : ''
      });
      ringkas[it.jenis].total++;
      if (h.status === 'TERKIRIM') ringkas[it.jenis].sudah++;
      else if (h.status === 'DRAFT') ringkas[it.jenis].draft++;
    });
    // 2) Hari lain (Hadir/Apel/WFH) — sekadar penanda, tidak perlu surat
    [CONFIG.SHEETS.APEL_PAGI, CONFIG.SHEETS.APEL_SORE].forEach(function (sn) {
      var rows = [];
      try { rows = _rows(sn); } catch (e) { rows = []; }
      rows.forEach(function (r) {
        if (String(r.NIP || '').trim() !== nip) return;
        var jenis = String(r.JenisApel || '').toUpperCase();
        if (!jenis || SUKET_JENIS[jenis]) return;
        var tgl = _normalizeTanggalSafe(r.Tanggal || '');
        var d = _suketTglDate(tgl);
        if (!d || d.getTime() < dari.getTime() || d.getTime() > sampai.getTime()) return;
        var s = _slot(tgl);
        if (s.lain.indexOf(jenis) < 0) s.lain.push(jenis);
      });
    });
    var list = Object.keys(hari).map(function (k) { return hari[k]; });
    list.sort(function (a, b) { return _suketTglDate(a.tanggal).getTime() - _suketTglDate(b.tanggal).getTime(); });
    return {
      success: true, bulan: bln, tahun: thn, hari: list, ringkas: ringkas,
      hariMundur: SUKET_HARI_MUNDUR, maxKB: Math.round(SUKET_MAX_BYTES / 1024), hariIni: _todayStr()
    };
  } catch (e) {
    Logger.log('getSuketBulan ERROR: ' + e.message);
    return _err('Gagal memuat kalender bukti dukung: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════════════════
// v2.1 — ADMIN OPD: INPUT / UPLOAD, EDIT, DAN HAPUS SURAT KETERANGAN ASN
//
// Admin OPD bisa langsung mengunggah surat atas nama ASN (tanpa menunggu ASN), mengganti file,
// mengubah keterangan, atau menghapus. Surat yang diunggah/diedit Admin langsung berstatus
// TERKIRIM dan TIDAK terkena batas hari maupun kunci (itu hanya untuk ASN).
// Syarat: ASN tersebut tercatat absen DL / Sakit / Izin / Cuti pada tanggal itu.
// Penghapusan = status baris menjadi DIHAPUS (jejak tetap ada di sheet) + file Drive dibuang.
// ══════════════════════════════════════════════════════════════════
// ── Helper: validasi & decode file data URI. Mengembalikan { err } atau { mime, bytes } ──
function _suketDecodeFile(raw) {
  raw = String(raw || '');
  if (raw.indexOf('data:') !== 0) return { err: 'File tidak terbaca. Pilih ulang file.' };
  var koma = raw.indexOf(',');
  if (koma < 0) return { err: 'Format file tidak valid.' };
  var header = raw.substring(0, koma);
  var b64 = raw.substring(koma + 1).replace(/[\s\r\n]/g, '');
  var mm = header.match(/data:([^;]+)/);
  var mime = mm ? mm[1].toLowerCase().trim() : '';
  if (!SUKET_MIME_OK[mime]) return { err: 'Format file harus PDF, JPG, PNG, atau WEBP.' };
  if (b64.length > SUKET_MAX_BASE64) return { err: 'Ukuran file terlalu besar. Maksimal ' + Math.round(SUKET_MAX_BYTES / 1024) + ' KB.' };
  if (b64.length < 100) return { err: 'File kosong atau rusak.' };
  var bytes;
  try { bytes = Utilities.base64Decode(b64); } catch (eDec) { return { err: 'File rusak, tidak bisa dibaca.' }; }
  if (bytes.length > SUKET_MAX_BYTES) {
    return { err: 'Ukuran file ' + Math.round(bytes.length / 1024) + ' KB melebihi batas ' + Math.round(SUKET_MAX_BYTES / 1024) + ' KB.' };
  }
  return { mime: mime, bytes: bytes };
}
// ── Helper: nama pelaku untuk log ──
function _suketOleh(sess) {
  return sess.impersonasi ? (sess.impersonasi + ' (atas nama ' + sess.username + ')') : sess.username;
}
// ──────────────────────────────────────────────────────────────────
// ADMIN OPD: SIMPAN surat (upload baru / ganti file / ubah keterangan)
// payload: { nip, tanggal:'dd/MM/yyyy', jenis, fileData:'data:...;base64,...' (opsional bila hanya ubah keterangan),
//            namaAsli, keterangan }
// ──────────────────────────────────────────────────────────────────
function simpanSuketAdmin(token, payload) {
  var lock = null;
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') return _err('Akses ditolak');
    payload = payload || {};
    var nip = String(payload.nip || '').trim();
    var jenis = String(payload.jenis || '').toUpperCase();
    if (!nip) return _err('NIP tidak valid.');
    if (!SUKET_JENIS[jenis]) return _err('Jenis surat tidak valid.');
    var tgl = _normalizeTanggalSafe(payload.tanggal || '');
    var dTgl = _suketTglDate(tgl);
    if (!dTgl) return _err('Tanggal tidak valid.');
    if (dTgl.getTime() > _suketTglDate(_todayStr()).getTime()) return _err('Tanggal tidak boleh di masa depan.');
    var key = nip + '|' + tgl + '|' + jenis;
    var it = _suketKebutuhan({ nip: nip, dariDate: dTgl, sampaiDate: dTgl })[key];
    if (!it) return _err('ASN tersebut tidak tercatat absen ' + SUKET_JENIS[jenis].singkat + ' pada ' + tgl + '.');
    var ada = _suketTerunggah(nip)[key];                       // surat aktif (DRAFT / TERKIRIM) bila ada
    var adaFile = String(payload.fileData || '') !== '';
    var ket = (payload.keterangan === undefined || payload.keterangan === null)
      ? (ada ? ada.keterangan : '')
      : String(payload.keterangan).trim().substring(0, 300);
    var oleh = _suketOleh(sess);
    // ── A) Hanya ubah keterangan (tanpa mengganti file) ──
    if (!adaFile) {
      if (!ada) return _err('Pilih file surat terlebih dahulu.');
      if (ada.status !== 'TERKIRIM') return _err('Surat ini baru berstatus draft ASN. Unggah file baru untuk menggantinya.');
      lock = _kunciSkrip();
      lock.waitLock(20000);
      var shK = _getSheet(CONFIG.SHEETS.SUKET);
      var hK = _suketSiapSheet(shK);
      var cId = hK.indexOf('ID'), cKet = hK.indexOf('Keterangan');
      var lrK = shK.getLastRow();
      var vK = lrK >= 2 ? shK.getRange(2, 1, lrK - 1, hK.length).getValues() : [];
      var okK = 0;
      for (var a = 0; a < vK.length; a++) {
        if (String(vK[a][cId] || '') === ada.id) { shK.getRange(a + 2, cKet + 1).setValue(ket); okK++; }
      }
      SpreadsheetApp.flush();
      lock.releaseLock(); lock = null;
      if (!okK) return _err('Data surat tidak ditemukan.');
      _log(oleh, 'EDIT_SUKET_ADMIN', tgl + ' ' + jenis + ' ' + nip + ' (keterangan)');
      return { success: true, message: 'Keterangan surat ' + it.nama + ' (' + it.singkat + ', ' + tgl + ') berhasil disimpan.' };
    }
    // ── B) Upload baru / ganti file ──
    var dec = _suketDecodeFile(payload.fileData);
    if (dec.err) return _err(dec.err);
    var folder;
    try { folder = _suketFolderAsn(nip, tgl); } catch (eFd) { return _err('Folder Drive tidak dapat diakses: ' + eFd.message); }
    var ext = SUKET_MIME_OK[dec.mime];
    var aman = String(it.nama || 'ASN').replace(/[^a-zA-Z0-9]/g, '_').substring(0, 24);
    var fname = 'SUKET_' + jenis + '_' + tgl.replace(/\//g, '-') + '_' + aman + '_' + nip + '_' + new Date().getTime() + '.' + ext;
    var file = folder.createFile(Utilities.newBlob(dec.bytes, dec.mime, fname));
    try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); }
    catch (eShare) { Logger.log('[SUKET] setSharing gagal (kebijakan Workspace?): ' + eShare.message); }
    var fileId = file.getId();
    var url = 'https://drive.google.com/file/d/' + fileId + '/view';
    lock = _kunciSkrip();
    lock.waitLock(20000);
    var sheet = _getSheet(CONFIG.SHEETS.SUKET);
    var hdr = _suketSiapSheet(sheet);
    var cNip = hdr.indexOf('NIP'), cJns = hdr.indexOf('Jenis'), cTgl = hdr.indexOf('Tanggal'),
        cSt = hdr.indexOf('Status'), cFid = hdr.indexOf('DriveFileID');
    var lr = sheet.getLastRow();
    var jmlTandai = 0, fileLama = [];
    if (lr >= 2) {
      var vals = sheet.getRange(2, 1, lr - 1, hdr.length).getValues();
      for (var r = 0; r < vals.length; r++) {
        var row = vals[r];
        var stR = String(row[cSt] || '').toUpperCase();
        if (String(row[cNip] || '').trim() === nip && String(row[cJns] || '').toUpperCase() === jenis &&
            _normalizeTanggalSafe(row[cTgl] || '') === tgl && stR !== 'DIGANTI' && stR !== 'DIHAPUS') {
          sheet.getRange(r + 2, cSt + 1).setValue('DIGANTI');
          if (row[cFid]) fileLama.push(String(row[cFid]));
          jmlTandai++;
        }
      }
    }
    var newId = _genID();
    sheet.appendRow(_suketBaris(hdr, {
      ID: newId, Tanggal: _tglToDateObj(tgl), NIP: nip, Nama: it.nama, UnitKerja: it.unit, Jenis: jenis,
      Keterangan: ket,
      NamaFile: String(payload.namaAsli || fname).substring(0, 150), Mime: dec.mime, FileURL: url, DriveFileID: fileId,
      UploadedBy: oleh + ' [Admin OPD]', CreatedAt: _nowStr(), Status: 'TERKIRIM', DikirimAt: _nowStr()
    }));
    _suketTutupBuka(nip, tgl, jenis, 'SELESAI');                // kunci yang dibuka (bila ada) selesai
    SpreadsheetApp.flush();
    lock.releaseLock(); lock = null;
    fileLama.forEach(function (fid) {
      _suketBuangFile(fid);
    });
    _log(oleh, jmlTandai ? 'EDIT_SUKET_ADMIN' : 'UPLOAD_SUKET_ADMIN',
      tgl + ' ' + jenis + ' ' + nip + ' (' + Math.round(dec.bytes.length / 1024) + ' KB, TERKIRIM)' +
      (jmlTandai ? ' (mengganti ' + jmlTandai + ' surat lama)' : ''));
    return {
      success: true, id: newId, status: 'TERKIRIM',
      message: SUKET_JENIS[jenis].label + ' ' + it.nama + ' tanggal ' + tgl + (jmlTandai ? ' berhasil diperbarui.' : ' berhasil diunggah dan langsung terkirim.')
    };
  } catch (e) {
    try { if (lock) lock.releaseLock(); } catch (e2) {}
    Logger.log('simpanSuketAdmin ERROR: ' + e.message);
    return _err('Gagal menyimpan surat: ' + e.message);
  }
}
// ──────────────────────────────────────────────────────────────────
// ADMIN OPD: HAPUS surat (status -> DIHAPUS, file Drive dibuang)
// payload: { nip, tanggal:'dd/MM/yyyy', jenis }
// ──────────────────────────────────────────────────────────────────
function hapusSuketAdmin(token, payload) {
  var lock = null;
  try {
    var sess = _auth(token);
    if (sess.role !== 'ADMIN') return _err('Akses ditolak');
    payload = payload || {};
    var nip = String(payload.nip || '').trim();
    var jenis = String(payload.jenis || '').toUpperCase();
    var tgl = _normalizeTanggalSafe(payload.tanggal || '');
    if (!nip || !SUKET_JENIS[jenis] || !_suketTglDate(tgl)) return _err('Data tidak valid.');
    lock = _kunciSkrip();
    lock.waitLock(20000);
    var sheet = _getSheet(CONFIG.SHEETS.SUKET);
    var hdr = _suketSiapSheet(sheet);
    var cNip = hdr.indexOf('NIP'), cJns = hdr.indexOf('Jenis'), cTgl = hdr.indexOf('Tanggal'),
        cSt = hdr.indexOf('Status'), cFid = hdr.indexOf('DriveFileID');
    var lr = sheet.getLastRow();
    var vals = lr >= 2 ? sheet.getRange(2, 1, lr - 1, hdr.length).getValues() : [];
    var n = 0, fileIds = [];
    for (var r = 0; r < vals.length; r++) {
      var row = vals[r];
      var stR = String(row[cSt] || '').toUpperCase();
      if (stR === 'DIGANTI' || stR === 'DIHAPUS') continue;
      if (String(row[cNip] || '').trim() === nip && String(row[cJns] || '').toUpperCase() === jenis &&
          _normalizeTanggalSafe(row[cTgl] || '') === tgl) {
        sheet.getRange(r + 2, cSt + 1).setValue('DIHAPUS');
        if (row[cFid]) fileIds.push(String(row[cFid]));
        n++;
      }
    }
    SpreadsheetApp.flush();
    lock.releaseLock(); lock = null;
    if (!n) return _err('Tidak ada surat yang bisa dihapus untuk tanggal tersebut.');
    fileIds.forEach(function (fid) {
      _suketBuangFile(fid);
    });
    var oleh = _suketOleh(sess);
    _log(oleh, 'HAPUS_SUKET_ADMIN', tgl + ' ' + jenis + ' ' + nip);
    return { success: true, message: 'Surat ' + SUKET_JENIS[jenis].singkat + ' tanggal ' + tgl + ' berhasil dihapus. ASN dapat mengunggah ulang bila masih dalam batas waktu.' };
  } catch (e) {
    try { if (lock) lock.releaseLock(); } catch (e2) {}
    Logger.log('hapusSuketAdmin ERROR: ' + e.message);
    return _err('Gagal menghapus surat: ' + e.message);
  }
}
// ══════════════════════════════════════════════════════════════════
// v2.4 — LOKASI FOLDER BUKTI DUKUNG: DIATUR DARI "MENU PENGEMBANG" (HANYA TIM PENGEMBANG)
//
// Lokasi folder akar disimpan di Script Property SUKET_ROOT_FOLDER_ID (berlaku untuk SEMUA OPD,
// karena folder tiap OPD berada di bawah satu folder akar). Bila kosong, dipakai SUKET_ROOT_FOLDER_ID_DEFAULT.
// Yang boleh melihat & mengubah: HANYA akun Tim Pengembang (_devAuth). Admin Pemda / Admin OPD ditolak server.
// Daftarkan di API_FUNCS dan _apiMap pada Code.gs: devGetLokasiSuket, devSimpanLokasiSuket.
// ══════════════════════════════════════════════════════════════════
// Terima URL folder Drive ATAU ID mentah -> kembalikan ID ('' bila tidak dikenali)
function _suketEkstrakFolderId(teks) {
  var t = String(teks || '').trim();
  if (!t) return '';
  var m = t.match(/\/folders\/([a-zA-Z0-9_-]{10,})/) || t.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (m) return m[1];
  return /^[a-zA-Z0-9_-]{10,}$/.test(t) ? t : '';
}
function devGetLokasiSuket(token) {
  try {
    _devAuth(token);
    var prop = String(PropertiesService.getScriptProperties().getProperty('SUKET_ROOT_FOLDER_ID') || '').trim();
    var id = prop || SUKET_ROOT_FOLDER_ID_DEFAULT;
    var info = { id: id, sumber: prop ? 'MENU' : 'BAWAAN', nama: '', url: '', bisaDibuka: false, error: '', idBawaan: SUKET_ROOT_FOLDER_ID_DEFAULT };
    try {
      var f = DriveApp.getFolderById(id);
      if (f.isTrashed()) { info.error = 'Folder ada di Sampah Drive.'; }
      else { info.nama = f.getName(); info.url = f.getUrl(); info.bisaDibuka = true; }
    } catch (e) { info.error = 'Folder tidak dapat dibuka oleh akun pemilik skrip: ' + e.message; }
    var contoh = '';
    try { var l = _opdAktifList(); contoh = l.length ? l[0].nama : ''; } catch (eO) {}
    info.contohOpd = contoh || 'Nama OPD';
    info.multi = _isMulti();   // v2.5: pada multi-OPD folder akar ini tidak dipakai; bukti dukung masuk folder OPD terdaftar
    return { success: true, data: info };
  } catch (e) {
    Logger.log('devGetLokasiSuket ERROR: ' + e.message);
    return _err(e.message);
  }
}
// payload: { folder: '<URL folder Drive atau ID>' }  — kosong = kembalikan ke folder bawaan
function devSimpanLokasiSuket(token, payload) {
  try {
    _devAuth(token);
    payload = payload || {};
    var sp = PropertiesService.getScriptProperties();
    var teks = String(payload.folder || '').trim();
    if (!teks) {
      sp.deleteProperty('SUKET_ROOT_FOLDER_ID');
      _pemdaLog(DEV_LABEL, 'SET_FOLDER_SUKET', 'dikembalikan ke folder bawaan (' + SUKET_ROOT_FOLDER_ID_DEFAULT + ')');
      return { success: true, message: 'Lokasi folder dikembalikan ke folder bawaan sistem.' };
    }
    var id = _suketEkstrakFolderId(teks);
    if (!id) return _err('Tautan / ID folder tidak valid. Salin tautan folder dari Google Drive (…/folders/xxxx) atau ID-nya saja.');
    var f;
    try { f = DriveApp.getFolderById(id); }
    catch (e1) { return _err('Folder tidak ditemukan atau akun pemilik skrip tidak punya akses. Bagikan folder ke akun pemilik skrip sebagai Editor, lalu coba lagi.'); }
    if (f.isTrashed()) return _err('Folder tersebut ada di Sampah Drive.');
    // uji tulis: buat lalu buang subfolder percobaan (memastikan akun skrip benar-benar berstatus Editor)
    try { var uji = f.createFolder('_uji_tulis_' + new Date().getTime()); uji.setTrashed(true); }
    catch (e2) { return _err('Akun pemilik skrip hanya bisa MELIHAT folder "' + f.getName() + '". Jadikan Editor lalu coba lagi.'); }
    var lama = String(sp.getProperty('SUKET_ROOT_FOLDER_ID') || SUKET_ROOT_FOLDER_ID_DEFAULT);
    sp.setProperty('SUKET_ROOT_FOLDER_ID', id);
    _pemdaLog(DEV_LABEL, 'SET_FOLDER_SUKET', lama + ' -> ' + id + ' (' + f.getName() + ')');
    return {
      success: true, id: id, nama: f.getName(), url: f.getUrl(),
      message: 'Lokasi folder bukti dukung disimpan: "' + f.getName() + '". Unggahan berikutnya masuk ke folder ini. File lama tetap bisa dibuka.'
    };
  } catch (e) {
    Logger.log('devSimpanLokasiSuket ERROR: ' + e.message);
    return _err(e.message);
  }
}

// ▓▓ BAGIAN: UjiParalel.gs (dulu file terpisah) ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
// ══════════════════════════════════════════════════════════════════
// UJIPARALEL.GS — alat uji (jalankan dari EDITOR; jangan masuk ke repo publik)
// Mengirim 10 permintaan absen SERENTAK untuk satu ASN uji ke Web App Anda sendiri, lalu menghitung baris.
// Hasil yang benar: tepat 1 baris untuk ASN itu pada hari ini (sesudah perbaikan).
// Jalankan SEBELUM menempel perbaikan (untuk melihat masalahnya) dan SESUDAHNYA (untuk membuktikan).
//
// PERSIAPAN (Project Settings > Script Properties), HAPUS lagi setelah selesai:
//   UJI_ADMIN_USER, UJI_ADMIN_PASS : akun Admin OPD
//   UJI_OPD                        : kode OPD (kosongkan bila bukan mode multi-OPD)
//   UJI_ASN_USERNAME               : username ASN UJI (jangan akun pegawai sungguhan)
// Web App harus sudah di-deploy (Deploy > Manage deployments) versi TERBARU.
// Jangan jalankan pada jam apel saat ASN sungguhan sedang absen.
// ══════════════════════════════════════════════════════════════════
function _ujiPanggil(url, fn, args) {
  var res = UrlFetchApp.fetch(url, { method: 'post', contentType: 'text/plain', payload: JSON.stringify({ fn: fn, args: args }), muteHttpExceptions: true, followRedirects: true });
  return JSON.parse(res.getContentText());
}
function ujiAbsenParalel() {
  var sp = PropertiesService.getScriptProperties();
  var url = ScriptApp.getService().getUrl();
  var u = sp.getProperty('UJI_ADMIN_USER'), p = sp.getProperty('UJI_ADMIN_PASS'), opd = sp.getProperty('UJI_OPD') || '', asn = sp.getProperty('UJI_ASN_USERNAME');
  if (!url || !u || !p || !asn) throw new Error('Lengkapi Script Properties UJI_* dan deploy Web App terlebih dahulu.');
  var la = _ujiPanggil(url, 'login', [u, p, opd, 'ADMIN']);
  if (!la.success) throw new Error('Login admin gagal: ' + la.message);
  var sa = _ujiPanggil(url, 'masukSebagaiASN', [la.token, asn]);
  if (!sa.success) throw new Error('masukSebagaiASN gagal: ' + sa.message);
  var nip = sa.user.nip, tgl = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'dd/MM/yyyy');
  _ujiPanggil(url, 'deleteApelByTanggalNIP', [la.token, 'pagi', tgl, nip]); // mulai dari nol
  _ujiPanggil(url, 'deleteApelByTanggalNIP', [la.token, 'sore', tgl, nip]);
  var reqs = [];
  for (var i = 0; i < 10; i++) {
    reqs.push({ url: url, method: 'post', contentType: 'text/plain', muteHttpExceptions: true, followRedirects: true,
      payload: JSON.stringify({ fn: 'submitAbsenMandiri', args: [sa.token, { sesi: 'PAGI', jenis: 'hadir', keterangan: 'UJI PARALEL' }] }) });
  }
  var t0 = new Date().getTime();
  var resp = UrlFetchApp.fetchAll(reqs);
  var ms = new Date().getTime() - t0;
  var ringkas = { sukses: 0, ulang: 0, ditolakSudahAbsen: 0, sibuk: 0, lain: [] };
  resp.forEach(function (r) {
    var j; try { j = JSON.parse(r.getContentText()); } catch (e) { ringkas.lain.push('bukan JSON'); return; }
    if (j.success && j.ulang) ringkas.ulang++;
    else if (j.success) ringkas.sukses++;
    else if (/sudah melakukan Apel/.test(j.message || '')) ringkas.ditolakSudahAbsen++;
    else if (/sibuk/.test(j.message || '')) ringkas.sibuk++;
    else ringkas.lain.push(j.message);
  });
  // hitung baris sebenarnya di sheet
  if (opd && typeof _isMulti === 'function' && _isMulti()) _setTenant(opd);
  var baris = _rows(CONFIG.SHEETS.APEL_PAGI).filter(function (r) { return String(r.NIP).trim() === String(nip).trim() && _normalizeTanggalSafe(r.Tanggal) === tgl; }).length;
  var hasil = (baris === 1 ? '✅ LULUS' : '❌ GAGAL') + ': baris ApelPagi untuk NIP ' + nip + ' hari ini = ' + baris + ' (harus 1). Waktu 10 permintaan: ' + ms + ' ms. Rincian respons: ' + JSON.stringify(ringkas);
  Logger.log(hasil);
  _ujiPanggil(url, 'deleteApelByTanggalNIP', [la.token, 'pagi', tgl, nip]); // bersihkan data uji (rekap ikut dikoreksi)
  _ujiPanggil(url, 'logout', [sa.token]);
  _ujiPanggil(url, 'logout', [la.token]);
  return hasil;
}
// tes dari github
