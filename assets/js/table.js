/* ==========================================================================
   table.js - Bang thuoc tinh va cac chuc nang xuat du lieu
   ========================================================================== */

/* Trang thai cua bang */
var BANG = {
  ma_lop: null,     /* lop dang xem */
  cot_sap_xep: null,
  tang_dan: true,
  hang_dang_ve: [], /* danh sach doi tuong dang hien, theo dung thu tu da sap xep */
};

/* --------------------------------------------------------------------------
   O chon lop o dau bang.
   Dang co doi tuong duoc chon: chi liet ke cac lop co doi tuong duoc chon,
   kem so luong. Khong chon gi: liet ke cac lop cua nhiem vu dang chon.
   -------------------------------------------------------------------------- */
function dung_chon_lop_bang() {
  var o = document.getElementById('bang-chon-lop');
  o.innerHTML = '';

  var cac_lop = [];
  var dem = {};
  if (CHON.danh_sach.length > 0) {
    CHON.danh_sach.forEach(function (r) {
      if (!dem[r.ma_lop]) { dem[r.ma_lop] = 0; cac_lop.push(r.ma_lop); }
      dem[r.ma_lop]++;
    });
  } else {
    var nhom = nhom_nhiem_vu().filter(function (n) { return n.ma === NHIEM_VU_HIEN_HANH; })[0];
    cac_lop = nhom ? nhom.lop : [];
  }

  cac_lop.forEach(function (ma_lop) {
    var l = LOP[ma_lop];
    if (!l || l.loi) return;
    var opt = document.createElement('option');
    opt.value = ma_lop;
    opt.textContent = l.dn.ten + ' ('
      + (dem[ma_lop] !== undefined ? dem[ma_lop] + ' đang chọn' : l.doi_tuong.length)
      + ')';
    o.appendChild(opt);
  });
}

/* Doi lop dang xem cua bang */
function doi_lop_bang(ma_lop) {
  if (BANG.ma_lop !== ma_lop) BANG.cot_sap_xep = null;
  BANG.ma_lop = ma_lop;
  document.getElementById('bang-chon-lop').value = ma_lop;
  ve_lai_bang();
}

/* Danh sach dong cua bang theo dung thu tu dang hien, o dang ma
   hien_chi_tiet() can. Phan tu i ung voi dong STT i + 1. */
function danh_sach_tu_bang() {
  return BANG.hang_dang_ve.map(tham_chieu_doi_tuong);
}

/* Mo khu bang (tren dien thoai thi mo thanh bang) */
function mo_khu_bang() {
  if (la_dien_thoai()) { dat_thanh_dt('bang'); return; }
  var khu = document.getElementById('khu-bang');
  if (khu.classList.contains('mo')) return;
  khu.classList.add('mo');
  document.getElementById('mo-bang').setAttribute('aria-expanded', 'true');
  setTimeout(function () { ban_do.invalidateSize(); }, 220);
}

/* --------------------------------------------------------------------------
   Ve lai toan bo bang
   -------------------------------------------------------------------------- */
function ve_lai_bang() {
  var bang = document.getElementById('bang-tt');
  var dau = bang.querySelector('thead');
  var than = bang.querySelector('tbody');
  dau.innerHTML = '';
  than.innerHTML = '';

  var l = LOP[BANG.ma_lop];
  if (!l || l.loi) {
    BANG.hang_dang_ve = [];
    document.getElementById('to-map').disabled = true;
    document.getElementById('bang-tom-tat').textContent = 'Không có dữ liệu.';
    return;
  }

  var dn = l.dn;
  var cac_cot = dn.cot_bang.map(function (ma_truong) {
    var tr = dn.truong.filter(function (t) { return t.ma === ma_truong; })[0];
    if (tr) return tr;
    /* Truong khoa (thuong la 'ma') khong khai bao trong truong[] nen dat ten
       hien thi rieng, khop voi cot 'Mã' cua tep CSV xuat ra */
    if (ma_truong === dn.khoa || ma_truong === 'ma') return { ma: ma_truong, ten: 'Mã' };
    return { ma: ma_truong, ten: ma_truong };
  });

  /* ----- Dong tieu de, nhap vao de sap xep ----- */
  var hang_dau = document.createElement('tr');
  var th_stt = document.createElement('th');
  th_stt.textContent = 'STT';
  th_stt.className = 'cot-stt';
  hang_dau.appendChild(th_stt);
  cac_cot.forEach(function (cot) {
    var th = document.createElement('th');
    th.textContent = cot.ten + (cot.don_vi ? ' (' + cot.don_vi + ')' : '');
    if (BANG.cot_sap_xep === cot.ma) {
      var mui = document.createElement('span');
      mui.className = 'huong';
      mui.textContent = BANG.tang_dan ? ' ▲' : ' ▼';
      th.appendChild(mui);
    }
    th.addEventListener('click', function () { sap_xep_bang(cot.ma); });
    hang_dau.appendChild(th);
  });
  dau.appendChild(hang_dau);

  /* ----- Du lieu: cac doi tuong dang chon cua lop nay (giu thu tu chon),
     hoac ca lop neu khong chon gi. Roi sap xep neu nguoi dung bam cot. ----- */
  var dang_chon = CHON.danh_sach.length > 0;
  var danh_sach = dang_chon
    ? CHON.danh_sach.filter(function (r) { return r.ma_lop === BANG.ma_lop; })
        .map(function (r) { return l.doi_tuong[r.chi_so]; })
    : l.doi_tuong.slice();

  if (BANG.cot_sap_xep) {
    var khoa = BANG.cot_sap_xep;
    var huong = BANG.tang_dan ? 1 : -1;
    danh_sach = danh_sach.slice().sort(function (a, b) {
      var va = a.thuoc_tinh[khoa], vb = b.thuoc_tinh[khoa];
      if (va === undefined || va === null) return 1;
      if (vb === undefined || vb === null) return -1;
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * huong;
      return String(va).localeCompare(String(vb), 'vi') * huong;
    });
  }

  BANG.hang_dang_ve = danh_sach;

  danh_sach.forEach(function (dt, vi_tri) {
    var tr = document.createElement('tr');
    tr.dataset.chiSo = dt.chi_so;
    var td_stt = document.createElement('td');
    td_stt.textContent = vi_tri + 1;
    td_stt.className = 'cot-stt';
    tr.appendChild(td_stt);
    cac_cot.forEach(function (cot) {
      var td = document.createElement('td');
      var gt = dinh_dang_gia_tri(cot, dt.thuoc_tinh[cot.ma]);
      if (gt === null) {
        td.textContent = '--';
        td.className = 'o-trong';
      } else {
        /* Khong lap lai don vi trong tung o vi tieu de cot da co */
        td.textContent = (DINH_DANG[cot.dinh_dang || 'chu'] || DINH_DANG.chu)(
          dt.thuoc_tinh[cot.ma]) || '--';
      }
      tr.appendChild(td);
    });
    /* Bam mot dong: hien chi tiet ben phai nhu khi nhap tren ban do, kem
       danh sach tha xuong la cac dong cua bang. Khong tu phong ban do, viec
       do de nut To map lam. */
    tr.addEventListener('click', function () {
      hien_chi_tiet(danh_sach_tu_bang(), vi_tri, 'bang');
    });
    than.appendChild(tr);
  });

  /* ----- Dong tom tat ----- */
  var tom_tat = dang_chon
    ? 'Đang chọn ' + danh_sach.length.toLocaleString('vi-VN') + ' trên tổng '
      + l.doi_tuong.length.toLocaleString('vi-VN') + ' đối tượng'
      + (CHON.danh_sach.length > danh_sach.length
         ? ' (cả các lớp: ' + CHON.danh_sach.length.toLocaleString('vi-VN') + ')' : '')
    : danh_sach.length.toLocaleString('vi-VN') + ' đối tượng';
  document.getElementById('bang-tom-tat').textContent = tom_tat;
  document.getElementById('bo-chon').hidden = !dang_chon;
  document.getElementById('to-map').disabled = danh_sach.length === 0;
}

function sap_xep_bang(ma_cot) {
  if (BANG.cot_sap_xep === ma_cot) BANG.tang_dan = !BANG.tang_dan;
  else { BANG.cot_sap_xep = ma_cot; BANG.tang_dan = true; }
  ve_lai_bang();
}

/* --------------------------------------------------------------------------
   Dong bo lua chon giua ban do va bang
   -------------------------------------------------------------------------- */
function chon_hang_bang(ma_lop, chi_so) {
  /* Bang dang liet ke ket qua loc cua mot loai doi tuong. Nhap tren ban do
     trung doi tuong cua lop khac thi khong doi bang, chi bo to sang. */
  bo_chon_hang_bang();
  if (BANG.ma_lop !== ma_lop) return;
  var hang = document.querySelector('#bang-tt tbody tr[data-chi-so="' + chi_so + '"]');
  if (!hang) return;
  hang.classList.add('dang-chon');

  /* Chi cuon den hang khi bang dang mo */
  if (document.getElementById('khu-bang').classList.contains('mo')) {
    hang.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

function bo_chon_hang_bang() {
  var cac_hang = document.querySelectorAll('#bang-tt tbody tr.dang-chon');
  for (var i = 0; i < cac_hang.length; i++) {
    cac_hang[i].classList.remove('dang-chon');
  }
}

/* --------------------------------------------------------------------------
   Xuat du lieu
   -------------------------------------------------------------------------- */

/* Xuat bang dang xem ra CSV, theo dung bo loc va thu tu sap xep hien tai */
function xuat_bang_csv() {
  var l = LOP[BANG.ma_lop];
  if (!l || l.loi) return;
  var dn = l.dn;

  /* Xuat day du moi truong da khai bao, khong chi cac cot dang hien */
  var cot = dn.truong.map(function (tr) {
    return tr.ten + (tr.don_vi ? ' (' + tr.don_vi + ')' : '');
  });
  cot.unshift('Mã');
  cot.push('Kinh độ');
  cot.push('Vĩ độ');

  var hang = BANG.hang_dang_ve.map(function (dt) {
    var d = [dt.thuoc_tinh[dn.khoa] || ''];
    dn.truong.forEach(function (tr) {
      var v = dt.thuoc_tinh[tr.ma];
      d.push(v === undefined || v === null ? '' : v);
    });
    var tam = tam_hinh_hoc(dt.hinh_hoc);
    d.push(tam ? tam.lng.toFixed(6) : '');
    d.push(tam ? tam.lat.toFixed(6) : '');
    return d;
  });

  tai_ve_csv(BANG.ma_lop + '.csv', cot, hang);
}

/* Xuat bang dang xem ra GeoJSON, giu nguyen hinh hoc */
function xuat_bang_geojson() {
  var l = LOP[BANG.ma_lop];
  if (!l || l.loi) return;

  var gj = {
    type: 'FeatureCollection',
    name: BANG.ma_lop,
    crs: { type: 'name', properties: { name: 'urn:ogc:def:crs:OGC:1.3:CRS84' } },
    metadata: {
      xuat_tu: CAU_HINH.he_thong.ten,
      thoi_diem_xuat: new Date().toISOString(),
      so_doi_tuong: BANG.hang_dang_ve.length,
    },
    features: BANG.hang_dang_ve.map(function (dt) {
      return { type: 'Feature', geometry: dt.hinh_hoc, properties: dt.thuoc_tinh };
    }),
  };

  tai_ve_tep(BANG.ma_lop + '.geojson',
             JSON.stringify(gj, null, 1),
             'application/geo+json');
}

/* Cac ham tai_ve_csv(), boc_o_csv() va tai_ve_tep() nam trong
   assets/js/xuat_tep.js vi trang thong ke cung dung chung. */
