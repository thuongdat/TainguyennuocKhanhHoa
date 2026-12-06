/* ==========================================================================
   layers.js - Nap du lieu, ve lop len ban do, cay lop, chu giai, bo loc
   ========================================================================== */

/* Kho du lieu trung tam: ma_lop -> trang thai cua lop do */
var LOP = {};

/* Chi muc tim kiem: danh sach phang moi doi tuong de tra cuu nhanh */
var CHI_MUC_TIM = [];

/* Dieu kien loc dang nhap o khoi Tim kiem va loc. Loc KHONG an doi tuong
   tren ban do: doi tuong cua lop ma_lop thoa dieu kien duoc CHON (to mau,
   dua vao bang), xem chon_doi_tuong.js. */
var BO_LOC = { ma_lop: '', ma_luu_vuc: '', ma_xa: '', tu_khoa: '' };

/* --------------------------------------------------------------------------
   Nap toan bo lop du lieu
   -------------------------------------------------------------------------- */
function nap_tat_ca_lop() {
  /* Moi tinh mot khac: tinh moi lap co the chi co lop ranh gioi. Chi nap
     nhung lop duoc liet ke trong tinh/<ma>.json. */
  /* Trang ban do chi nap lop nen va lop thuoc 5 nhiem vu, xem nhom_lop
     trong config.js. Lop thuoc nhom 'an' khong duoc tai ve. */
  var cac_ma = Object.keys(CAU_HINH.lop).filter(function (ma) {
    return lop_co_san(ma) && lop_tren_ban_do(ma);
  });
  var cac_viec = cac_ma.map(function (ma) { return nap_mot_lop(ma); });
  return Promise.all(cac_viec).then(function () {
    gan_xa_cho_doi_tuong();
    dung_chi_muc_tim();
    dung_bo_loc_luu_vuc();
    dung_bo_loc_xa();
  });
}

function nap_mot_lop(ma_lop) {
  var dn = CAU_HINH.lop[ma_lop];
  LOP[ma_lop] = { dn: dn, ma: ma_lop, doi_tuong: [], nhom: null,
                  hien: dn.hien, loi: null };

  return fetch(duong_dan_du_lieu(dn.tep))
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function (gj) {
      LOP[ma_lop].geojson = gj;
      LOP[ma_lop].doi_tuong = (gj.features || []).map(function (f, i) {
        var dt = {
          ma_lop: ma_lop,
          chi_so: i,
          thuoc_tinh: f.properties || {},
          hinh_hoc: f.geometry,
        };
        /* Lop khai bao zoom_min_doi_tuong (song suoi theo cap) thi moi doi
           tuong co muc zoom bat dau hien rieng */
        if (dn.zoom_min_doi_tuong) dt.zoom_min = dn.zoom_min_doi_tuong(dt.thuoc_tinh);
        return dt;
      });
      ve_lop(ma_lop);
    })
    .catch(function (e) {
      LOP[ma_lop].loi = e.message;
      console.warn('Không nạp được lớp ' + ma_lop
                 + ' (' + duong_dan_du_lieu(dn.tep) + '): ' + e.message);
    });
}

/* --------------------------------------------------------------------------
   Ve mot lop len ban do, co ap dung bo loc hien hanh
   -------------------------------------------------------------------------- */
function ve_lop(ma_lop) {
  var l = LOP[ma_lop];
  if (!l || l.loi) return;
  var dn = l.dn;

  if (l.nhom) { ban_do.removeLayer(l.nhom); l.nhom = null; }

  var danh_sach_ve = l.doi_tuong.filter(dt_dang_hien);
  l.so_hien = danh_sach_ve.length;

  var nhom = L.featureGroup([], { pane: 'pane-' + ma_lop });

  danh_sach_ve.forEach(function (dt) {
    var rt = lay_realtime(dt.thuoc_tinh[dn.khoa]);
    var hinh = tao_hinh_leaflet(dt, dn, rt);
    if (!hinh) return;
    hinh._ma_lop = ma_lop;
    hinh._chi_so = dt.chi_so;
    dt.hinh = hinh;
    nhom.addLayer(hinh);

    /* Nhan ten tren ban do cho mot so lop */
    /* nhan_dieu_kien (tuy chon): chi gan nhan cho doi tuong thoa dieu kien */
    if (dn.nhan_tren_ban_do && (!dn.nhan_dieu_kien || dn.nhan_dieu_kien(dt.thuoc_tinh))) {
      hinh.bindTooltip(nhan_doi_tuong(ma_lop, dt.thuoc_tinh), {
        permanent: true, direction: 'center', className: 'nhan-ban-do',
        pane: 'pane-nhan', opacity: 1,
      });
    }
  });

  l.nhom = nhom;
  if (l.hien) nhom.addTo(ban_do);

  cap_nhat_hien_nhan();
  cap_nhat_dem_cay_lop(ma_lop);
}

/* Tao doi tuong Leaflet tuong ung mot feature */
function tao_hinh_leaflet(dt, dn, rt) {
  var hh = dt.hinh_hoc;
  if (!hh) return null;
  var kieu_ve = dn.kieu_ve(dt.thuoc_tinh, rt);

  if (hh.type === 'Point') {
    kieu_ve.pane = 'pane-' + dt.ma_lop;
    var toa_do = [hh.coordinates[1], hh.coordinates[0]];

    /* Lop co khai bao ky_hieu thi ve bang ky hieu lay tu QGIS, xem
       assets/js/ky_hieu.js. Khong co thi giu vong tron nhu truoc. */
    if (typeof tao_diem_co_ky_hieu === 'function') {
      var diem = tao_diem_co_ky_hieu(toa_do, dn, dt.thuoc_tinh, rt,
                                     { pane: 'pane-' + dt.ma_lop });
      if (diem) return diem;
    }

    return L.circleMarker(toa_do, kieu_ve);
  }

  /* Duong va vung: dung L.geoJSON de xu ly ca Multi* */
  return L.geoJSON(
    { type: 'Feature', geometry: hh, properties: dt.thuoc_tinh },
    { style: kieu_ve, pane: 'pane-' + dt.ma_lop,
      interactive: kieu_ve.interactive !== false }
  );
}

/* Doi tuong co duoc ve o muc zoom hien tai khong. Doi tuong khong duoc ve
   thi cung khong nhap trung, khong lot vao keo khung hay ban kinh. */
function dt_dang_hien(dt) {
  return !dt.zoom_min || ban_do.getZoom() >= dt.zoom_min;
}

/* Goi khi zoom xong: ve lai cac lop an/hien doi tuong theo zoom */
function cap_nhat_lop_theo_zoom() {
  Object.keys(LOP).forEach(function (ma_lop) {
    var l = LOP[ma_lop];
    if (!l.loi && l.dn.zoom_min_doi_tuong) ve_lop(ma_lop);
  });
}

/* Chi hien nhan khi da zoom du gan, tranh roi mat */
function cap_nhat_hien_nhan() {
  var hien = ban_do.getZoom() >= 10;
  var pane = ban_do.getPane('pane-nhan');
  if (pane) pane.style.display = hien ? '' : 'none';
}

/* --------------------------------------------------------------------------
   Bat tat lop
   -------------------------------------------------------------------------- */
function dat_hien_lop(ma_lop, hien) {
  var l = LOP[ma_lop];
  if (!l || !l.nhom) return;
  l.hien = hien;
  if (hien) l.nhom.addTo(ban_do);
  else ban_do.removeLayer(l.nhom);
  dung_chu_giai();
}

/* --------------------------------------------------------------------------
   Cay lop du lieu o bang trai
   -------------------------------------------------------------------------- */
function dung_cay_lop() {
  var hop = document.getElementById('cay-lop');
  hop.innerHTML = '';

  CAU_HINH.nhom_lop.forEach(function (nhom) {
    /* Cay lop chi hien nhom nen va nhom cua nhiem vu dang chon */
    if (nhom.loai === 'an') return;
    if (nhom.loai === 'nhiem_vu' && nhom.ma !== NHIEM_VU_HIEN_HANH) return;
    /* Nhom nao khong con lop nao thuoc tinh nay thi khong hien */
    if (!nhom.lop.some(lop_co_san)) return;

    var khoi = document.createElement('div');
    khoi.className = 'nhom-lop';

    var dau = document.createElement('div');
    dau.className = 'nhom-lop__dau';
    dau.innerHTML = '<span class="nhom-lop__mui">&#9660;</span>'
                  + '<span>' + nhom.ten + '</span>';
    dau.addEventListener('click', function () { khoi.classList.toggle('dong'); });
    khoi.appendChild(dau);

    var than = document.createElement('div');
    than.className = 'nhom-lop__than';

    nhom.lop.forEach(function (ma_lop) {
      if (!lop_co_san(ma_lop)) return;
      var l = LOP[ma_lop];
      var dn = CAU_HINH.lop[ma_lop];
      if (!dn) return;

      var hang = document.createElement('div');
      hang.className = 'hang-lop' + (l && l.loi ? ' loi' : '');

      var hop_chon = document.createElement('input');
      hop_chon.type = 'checkbox';
      hop_chon.id = 'chon-' + ma_lop;
      hop_chon.checked = !!(l && l.hien && !l.loi);
      hop_chon.disabled = !!(l && l.loi);
      hop_chon.addEventListener('change', function () {
        dat_hien_lop(ma_lop, hop_chon.checked);
      });

      var nhan = document.createElement('label');
      nhan.htmlFor = hop_chon.id;
      nhan.textContent = dn.ten;
      nhan.title = (l && l.loi)
        ? 'Không nạp được tệp ' + duong_dan_du_lieu(dn.tep) + ': ' + l.loi
        : dn.mo_ta || dn.ten;

      var dem = document.createElement('span');
      dem.className = 'hang-lop__dem';
      dem.id = 'dem-' + ma_lop;
      dem.textContent = (l && l.loi) ? '!' : (l ? l.doi_tuong.length : 0);

      hang.appendChild(hop_chon);
      hang.appendChild(nhan);
      hang.appendChild(dem);
      than.appendChild(hang);
    });

    khoi.appendChild(than);
    hop.appendChild(khoi);
  });
}

function cap_nhat_dem_cay_lop(ma_lop) {
  var o = document.getElementById('dem-' + ma_lop);
  if (!o) return;
  var l = LOP[ma_lop];
  if (!l) return;
  if (l.loi) { o.textContent = '!'; return; }
  o.textContent = (l.so_hien !== undefined && l.so_hien !== l.doi_tuong.length)
    ? l.so_hien + '/' + l.doi_tuong.length
    : l.doi_tuong.length;
}

/* --------------------------------------------------------------------------
   Chu giai, chi hien cho cac lop dang bat
   -------------------------------------------------------------------------- */
function dung_chu_giai() {
  var hop = document.getElementById('chu-giai');
  hop.innerHTML = '';
  var co_gi = false;

  Object.keys(CAU_HINH.lop).filter(lop_co_san).forEach(function (ma_lop) {
    var l = LOP[ma_lop];
    var dn = CAU_HINH.lop[ma_lop];
    if (!l || !l.hien || l.loi || !dn.chu_giai) return;
    co_gi = true;

    var nhom = document.createElement('div');
    nhom.className = 'chu-giai__nhom';
    nhom.innerHTML = '<div class="chu-giai__ten">' + dn.ten + '</div>';

    dn.chu_giai.forEach(function (cg) {
      var hang = document.createElement('div');
      hang.className = 'chu-giai__hang';

      /* Lop co ky hieu rieng thi chu giai ve dung ky hieu do, khong ve o mau
         vuong, de nguoi doc nhan ra ngay tren ban do. */
      var html_kh = '';
      if (cg.kieu === 'diem' && typeof chu_giai_ky_hieu === 'function'
          && typeof khai_bao_ky_hieu === 'function') {
        var kb_cg = cg.ky_hieu
          ? (typeof cg.ky_hieu === 'string' ? { tep: cg.ky_hieu } : cg.ky_hieu)
          : khai_bao_ky_hieu(dn, {}, null);
        if (kb_cg) {
          html_kh = chu_giai_ky_hieu(kb_cg, { fillColor: cg.mau,
                                              color: '#ffffff' });
        }
      }

      if (html_kh) {
        var bao = document.createElement('span');
        bao.className = 'chu-giai__o chu-giai__o--kh';
        bao.innerHTML = html_kh;
        hang.appendChild(bao);
      } else {
        var o = document.createElement('span');
        o.className = 'chu-giai__o chu-giai__o--' + cg.kieu;
        o.style.background = cg.mau;
        if (cg.kieu === 'duong' && cg.day) o.style.height = cg.day + 'px';
        if (cg.kieu === 'vung') o.style.opacity = '0.55';
        hang.appendChild(o);
      }

      hang.appendChild(document.createTextNode(cg.nhan));
      nhom.appendChild(hang);
    });

    hop.appendChild(nhom);
  });

  if (!co_gi) {
    hop.innerHTML = '<p class="ghi-chu-nho">Chưa bật lớp dữ liệu nào.</p>';
  }
}

/* --------------------------------------------------------------------------
   Bo loc
   -------------------------------------------------------------------------- */
/* Doi tuong (cua lop dang loc) co thoa cac dieu kien dang nhap khong */
function khop_bo_loc(dt) {
  var tt = dt.thuoc_tinh;

  if (BO_LOC.ma_xa && (dt.ma_xa || []).indexOf(BO_LOC.ma_xa) < 0) return false;

  if (BO_LOC.ma_luu_vuc) {
    /* Lop luu vuc tu loc bang chinh ma cua no */
    var ma_lv = (dt.ma_lop === 'luu_vuc') ? tt.ma : tt.ma_luu_vuc;
    if (ma_lv !== BO_LOC.ma_luu_vuc) return false;
  }

  if (BO_LOC.tu_khoa) {
    var ten = bo_dau(nhan_doi_tuong(dt.ma_lop, tt));
    if (ten.indexOf(BO_LOC.tu_khoa) < 0) return false;
  }

  return true;
}

function dung_bo_loc_luu_vuc() {
  var o = document.getElementById('loc-luu-vuc');
  var l = LOP['luu_vuc'];
  if (!l || l.loi) return;
  l.doi_tuong.forEach(function (dt) {
    var opt = document.createElement('option');
    opt.value = dt.thuoc_tinh.ma;
    opt.textContent = dt.thuoc_tinh.ten;
    o.appendChild(opt);
  });
}

/* Doc dieu kien loc tu giao dien.
   chon_ket_qua = true (bam Loc): cac doi tuong thoa dieu kien duoc chon, to
   mau tren ban do, bang liet ke chung va ben phai hien doi tuong STT 1 kem
   danh sach tha xuong (yeu cau: nhieu doi tuong duoc chon thi hien doi
   tuong dau tien). chon_ket_qua = false (doi loai, xoa loc): bo chon, bang
   tro ve liet ke toan bo lop. */
function ap_dung_loc(chon_ket_qua) {
  BO_LOC.ma_lop = document.getElementById('loc-loai').value;
  BO_LOC.ma_luu_vuc = document.getElementById('loc-luu-vuc').value;
  BO_LOC.ma_xa = document.getElementById('loc-xa').value;
  BO_LOC.tu_khoa = bo_dau(document.getElementById('loc-tu-khoa').value.trim());

  var o_kq = document.getElementById('ket-qua-loc');
  o_kq.textContent = '';
  var l = LOP[BO_LOC.ma_lop];
  if (!chon_ket_qua || !l || l.loi) { bo_chon(); return; }

  var khop = l.doi_tuong.filter(khop_bo_loc);
  var co_dieu_kien = BO_LOC.ma_luu_vuc || BO_LOC.ma_xa || BO_LOC.tu_khoa;
  o_kq.textContent = co_dieu_kien
    ? 'Có ' + khop.length.toLocaleString('vi-VN') + ' trên tổng '
      + l.doi_tuong.length.toLocaleString('vi-VN') + ' đối tượng thỏa điều kiện lọc.'
    : 'Không có điều kiện lọc: chọn toàn bộ '
      + l.doi_tuong.length.toLocaleString('vi-VN') + ' đối tượng.';

  if (khop.length === 0) {
    bo_chon();
    hien_mach_bao('Không có đối tượng nào thỏa điều kiện lọc.', 3000);
    return;
  }
  chon_doi_tuong(khop.map(tham_chieu_doi_tuong), 'loc');
}

function xoa_loc() {
  document.getElementById('loc-luu-vuc').value = '';
  document.getElementById('loc-xa').value = '';
  document.getElementById('loc-tu-khoa').value = '';
  ap_dung_loc(false);
}

/* --------------------------------------------------------------------------
   Chi muc tim kiem
   -------------------------------------------------------------------------- */
function dung_chi_muc_tim() {
  CHI_MUC_TIM = [];
  Object.keys(LOP).forEach(function (ma_lop) {
    var l = LOP[ma_lop];
    if (l.loi) return;
    var dn = l.dn;
    if (dn.khong_truy_van) return;
    l.doi_tuong.forEach(function (dt) {
      var ten = nhan_doi_tuong(ma_lop, dt.thuoc_tinh);
      CHI_MUC_TIM.push({
        ma_lop: ma_lop,
        ten_lop: dn.ten,
        chi_so: dt.chi_so,
        ten: ten,
        ten_khong_dau: bo_dau(ten),
        ma: dt.thuoc_tinh[dn.khoa] || '',
      });
    });
  });
}

function tim_kiem(tu_khoa) {
  var k = bo_dau(tu_khoa.trim());
  if (k.length < 2) return [];
  return CHI_MUC_TIM.filter(function (m) {
    return m.ten_khong_dau.indexOf(k) >= 0 || bo_dau(m.ma).indexOf(k) >= 0;
  }).slice(0, 25);
}

/* --------------------------------------------------------------------------
   Phong to den mot doi tuong va mo bang thong tin
   -------------------------------------------------------------------------- */
function di_den_doi_tuong(ma_lop, chi_so) {
  var l = LOP[ma_lop];
  if (!l) return;
  var dt = l.doi_tuong[chi_so];
  if (!dt) return;

  /* Doi tuong thuoc nhiem vu khac thi chuyen sang nhiem vu do truoc */
  var nhom = nhom_cua_lop(ma_lop);
  if (nhom && nhom.loai === 'nhiem_vu' && nhom.ma !== NHIEM_VU_HIEN_HANH) {
    chon_nhiem_vu(nhom.ma);
  }

  /* Bat lop neu dang tat, de nguoi dung thay duoc doi tuong */
  if (!l.hien) {
    var hop_chon = document.getElementById('chon-' + ma_lop);
    if (hop_chon) hop_chon.checked = true;
    dat_hien_lop(ma_lop, true);
  }

  var tam = tam_hinh_hoc(dt.hinh_hoc);
  if (dt.hinh_hoc.type === 'Point') {
    ban_do.setView(tam, Math.max(ban_do.getZoom(), 13));
  } else {
    var dinh = [];
    thu_thap_toa_do(dt.hinh_hoc.coordinates, dinh);
    var pv = L.latLngBounds(dinh.map(function (p) { return [p[1], p[0]]; }));
    if (pv.isValid()) ban_do.fitBounds(pv, { padding: [50, 50], maxZoom: 14 });
    else ban_do.setView(tam, 13);
  }

  chon_doi_tuong([tham_chieu_doi_tuong(dt)], 'tim');
}

/* Lam noi bat tam thoi mot doi tuong vua duoc chon */
var hinh_nhay_sang = null;

function nhay_sang_doi_tuong(dt) {
  if (hinh_nhay_sang) { nhom_ve_phu.removeLayer(hinh_nhay_sang); hinh_nhay_sang = null; }
  if (!dt || !dt.hinh_hoc) return;

  if (dt.hinh_hoc.type === 'Point') {
    hinh_nhay_sang = L.circleMarker(tam_hinh_hoc(dt.hinh_hoc), {
      radius: 16, color: '#f59e0b', weight: 3, fill: false, dashArray: '4 3',
    });
  } else {
    hinh_nhay_sang = L.geoJSON({ type: 'Feature', geometry: dt.hinh_hoc }, {
      style: { color: '#f59e0b', weight: 5, opacity: 0.9, fill: false },
    });
  }
  hinh_nhay_sang.addTo(nhom_ve_phu);
}

/* --------------------------------------------------------------------------
   Liet ke doi tuong trong mot vong ban kinh
   -------------------------------------------------------------------------- */
function liet_ke_trong_vong(tam, ban_kinh) {
  var ket_qua = [];

  /* Chi xet lop chuyen de cua cac nhiem vu, khong xet ranh gioi xa: vong
     nao cung nam trong mot vai xa nen danh sach se lan toan xa */
  cac_lop_chon_duoc().forEach(function (ma_lop) {
    LOP[ma_lop].doi_tuong.filter(dt_dang_hien).forEach(function (dt) {
      var tam_dt = tam_hinh_hoc(dt.hinh_hoc);
      if (!tam_dt) return;
      var kc = tam.distanceTo(tam_dt);
      if (kc <= ban_kinh) {
        var r = tham_chieu_doi_tuong(dt);
        r.khoang_cach = kc;
        ket_qua.push(r);
      }
    });
  });

  if (ket_qua.length === 0) {
    bo_chon();
    hien_mach_bao('Không có đối tượng nào thuộc các lớp đang bật trong bán kính '
                + dinh_dang_khoang_cach(ban_kinh) + '.', 3000);
    return;
  }

  /* Gan truoc, roi gom theo loai hinh hoc va lop (bang moi luc mot lop) */
  ket_qua.sort(function (a, b) { return a.khoang_cach - b.khoang_cach; });
  chon_doi_tuong(sap_xep_ket_qua_chon(ket_qua), 'vong');
  hien_mach_bao('Đã chọn ' + ket_qua.length + ' đối tượng trong bán kính '
              + dinh_dang_khoang_cach(ban_kinh) + '.', 3000);
}

/* --------------------------------------------------------------------------
   Tam hinh hoc cua mot feature, dung chung nhieu noi
   -------------------------------------------------------------------------- */
function tam_hinh_hoc(hh) {
  if (!hh) return null;
  var cac_diem = [];
  thu_thap_toa_do(hh.coordinates, cac_diem);
  if (cac_diem.length === 0) return null;
  var tong_lat = 0, tong_lng = 0;
  cac_diem.forEach(function (p) { tong_lng += p[0]; tong_lat += p[1]; });
  return L.latLng(tong_lat / cac_diem.length, tong_lng / cac_diem.length);
}

/* De quy lay moi cap toa do trong mot cau truc coordinates bat ky */
function thu_thap_toa_do(toa_do, ket_qua) {
  if (!Array.isArray(toa_do)) return;
  if (typeof toa_do[0] === 'number') { ket_qua.push(toa_do); return; }
  for (var i = 0; i < toa_do.length; i++) thu_thap_toa_do(toa_do[i], ket_qua);
}
