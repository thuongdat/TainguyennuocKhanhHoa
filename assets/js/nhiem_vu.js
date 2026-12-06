/* ==========================================================================
   nhiem_vu.js - Thanh 5 nhiem vu kiem ke, loc theo xa/phuong, nut To map
   --------------------------------------------------------------------------
   Nhiem vu (Số lượng nguồn, Lượng dòng chảy, Chất lượng nước, KTSDNM,
   Xả thải) khai bao o CAU_HINH.nhom_lop, loai 'nhiem_vu'. Chon mot nhiem vu
   thi chi cac lop cua nhom do duoc bat, cay lop va o "Loại đối tượng" chi
   liet ke cac lop do. Lop nen hanh chinh giu nguyen.

   Nap sau table.js va truoc app.js.
   ========================================================================== */

/* Ma nhom nhiem vu dang chon */
var NHIEM_VU_HIEN_HANH = null;

/* Chi muc xa/phuong: [{ ma, ten, khung: [tay, nam, dong, bac], vung: [...] }]
   vung la danh sach da giac, moi da giac la mang cac vong (vong dau la vien
   ngoai, cac vong sau la lo thung), toa do [kinh do, vi do]. */
var CHI_MUC_XA = [];

/* --------------------------------------------------------------------------
   Thanh nhiem vu
   -------------------------------------------------------------------------- */
function dung_thanh_nhiem_vu() {
  var hop = document.getElementById('thanh-nhiem-vu');
  hop.innerHTML = '';

  nhom_nhiem_vu().forEach(function (nhom) {
    var so = 0;
    nhom.lop.forEach(function (ma_lop) {
      var l = LOP[ma_lop];
      if (l && !l.loi) so += l.doi_tuong.length;
    });

    var nut = document.createElement('button');
    nut.type = 'button';
    nut.className = 'nut-nhiem-vu';
    nut.dataset.nhiemVu = nhom.ma;
    nut.title = nhom.ten_day_du || nhom.ten;
    nut.innerHTML = '<span>' + nhom.ten + '</span>'
                  + '<span class="nut-nhiem-vu__so">' + so.toLocaleString('vi-VN') + '</span>';
    /* Nhom chua co lop nao du lieu thi van hien nut nhung khong bam duoc */
    nut.disabled = !nhom.lop.some(function (ma) { return LOP[ma] && !LOP[ma].loi; });
    nut.addEventListener('click', function () { chon_nhiem_vu(nhom.ma); });
    hop.appendChild(nut);
  });
}

/* Nhiem vu ghi trong dia chi trang (#nv=<ma>), de gui lien ket cho nguoi khac */
function nhiem_vu_tu_dia_chi() {
  var m = /nv=([a-z_]+)/.exec(location.hash || '');
  var ma = m ? m[1] : null;
  var co = nhom_nhiem_vu().some(function (n) { return n.ma === ma; });
  return co ? ma : nhom_nhiem_vu()[0].ma;
}

function chon_nhiem_vu(ma) {
  var nhom = nhom_nhiem_vu().filter(function (n) { return n.ma === ma; })[0];
  if (!nhom) return;
  NHIEM_VU_HIEN_HANH = ma;

  var cac_nut = document.querySelectorAll('.nut-nhiem-vu');
  for (var i = 0; i < cac_nut.length; i++) {
    var dang_chon = cac_nut[i].dataset.nhiemVu === ma;
    cac_nut[i].classList.toggle('dang-chon', dang_chon);
    cac_nut[i].setAttribute('aria-pressed', dang_chon ? 'true' : 'false');
  }

  /* Bat lop cua nhiem vu nay, tat lop cua cac nhiem vu khac */
  nhom_nhiem_vu().forEach(function (n) {
    n.lop.forEach(function (ma_lop) {
      if (LOP[ma_lop] && !LOP[ma_lop].loi) dat_hien_lop(ma_lop, n.ma === ma);
    });
  });

  if (history.replaceState) history.replaceState(null, '', '#nv=' + ma);

  /* Trang thong ke chia cung 5 tab: mo dung tab cua nhiem vu dang xem */
  var lk_tk = document.querySelector('.dau-trang__menu a[data-trang="thong-ke"]');
  if (lk_tk) lk_tk.href = 'pages/thong-ke.html#nv=' + ma;

  /* Bo loc va lua chon cu thuoc nhiem vu truoc, xoa di */
  document.getElementById('loc-luu-vuc').value = '';
  document.getElementById('loc-xa').value = '';
  document.getElementById('loc-tu-khoa').value = '';
  document.getElementById('ket-qua-loc').textContent = '';
  dung_chon_loai_loc(nhom.lop);

  dung_cay_lop();
  dung_chu_giai();
  BANG.ma_lop = document.getElementById('loc-loai').value;
  bo_chon();
}

/* O "Loại đối tượng" cua khoi Tim kiem va loc: cac lop cua nhiem vu */
function dung_chon_loai_loc(cac_lop) {
  var o = document.getElementById('loc-loai');
  o.innerHTML = '';
  cac_lop.forEach(function (ma_lop) {
    var l = LOP[ma_lop];
    if (!l || l.loi) return;
    var opt = document.createElement('option');
    opt.value = ma_lop;
    opt.textContent = l.dn.ten + ' (' + l.doi_tuong.length.toLocaleString('vi-VN') + ')';
    o.appendChild(opt);
  });
}

/* --------------------------------------------------------------------------
   Xa/phuong cua tung doi tuong
   Du lieu goc chi mot so lop co truong xa_phuong, lai co the ghi ten xa cu
   truoc sap nhap; song suoi thi khong co. Vi vay tinh lai tu ranh gioi 65 xa
   moi, mot lan sau khi nap lop. Ket qua de o dt.ma_xa, KHONG ghi vao
   thuoc_tinh: khong lot vao CSV xuat ra va khong dung quy uoc ten truong.
   -------------------------------------------------------------------------- */
function gan_xa_cho_doi_tuong() {
  CHI_MUC_XA = [];
  var l_xa = LOP['ranh_gioi_xa'];
  if (!l_xa || l_xa.loi) return;

  l_xa.doi_tuong.forEach(function (dt) {
    var vung = cac_da_giac(dt.hinh_hoc);
    if (vung.length === 0) return;
    CHI_MUC_XA.push({
      ma: String(dt.thuoc_tinh.ma),
      ten: dt.thuoc_tinh.ten || String(dt.thuoc_tinh.ma),
      khung: khung_bao(vung),
      vung: vung,
    });
  });

  nhom_nhiem_vu().forEach(function (nhom) {
    nhom.lop.forEach(function (ma_lop) {
      var l = LOP[ma_lop];
      if (!l || l.loi) return;
      l.doi_tuong.forEach(function (dt) { dt.ma_xa = xa_cua_hinh(dt.hinh_hoc); });
    });
  });
}

/* Danh sach ma xa ma mot hinh hoc nam trong hoac di qua.
   Diem: xa chua diem. Duong: cac xa chua it nhat mot dinh. Vung: cac xa co
   dinh nam trong vung, cong cac xa co tam nam trong vung (xa nho nam tron
   trong mot luu vuc thi khong dinh nao cua luu vuc roi vao no). */
function xa_cua_hinh(hh) {
  if (!hh) return [];
  var dinh = [];
  thu_thap_toa_do(hh.coordinates, dinh);

  var tim_thay = {};
  var xa_vua_trung = null;
  dinh.forEach(function (p) {
    /* Hai dinh lien nhau hau nhu luon cung mot xa: thu xa vua trung truoc */
    if (xa_vua_trung && diem_trong_xa(p, xa_vua_trung)) return;
    xa_vua_trung = null;
    for (var i = 0; i < CHI_MUC_XA.length; i++) {
      if (diem_trong_xa(p, CHI_MUC_XA[i])) {
        xa_vua_trung = CHI_MUC_XA[i];
        tim_thay[xa_vua_trung.ma] = true;
        return;
      }
    }
  });

  if (hh.type === 'Polygon' || hh.type === 'MultiPolygon') {
    var vung = cac_da_giac(hh);
    CHI_MUC_XA.forEach(function (xa) {
      if (tim_thay[xa.ma]) return;
      var tam = [(xa.khung[0] + xa.khung[2]) / 2, (xa.khung[1] + xa.khung[3]) / 2];
      if (diem_trong_da_giac_dia_ly(tam, vung)) tim_thay[xa.ma] = true;
    });
  }

  return Object.keys(tim_thay);
}

function diem_trong_xa(p, xa) {
  var k = xa.khung;
  if (p[0] < k[0] || p[0] > k[2] || p[1] < k[1] || p[1] > k[3]) return false;
  return diem_trong_da_giac_dia_ly(p, xa.vung);
}

/* Diem [kinh do, vi do] co nam trong mot trong cac da giac khong.
   Phep tia (ray casting) tren toa do dia ly; voi pham vi mot xa sai so do
   bo qua do cong Trai Dat la khong dang ke. Lo thung duoc tinh dung vi moi
   lan cat vien deu dao trang thai. */
function diem_trong_da_giac_dia_ly(p, vung) {
  var x = p[0], y = p[1];
  for (var g = 0; g < vung.length; g++) {
    var trong = false;
    var cac_vong = vung[g];
    for (var v = 0; v < cac_vong.length; v++) {
      var vong = cac_vong[v];
      for (var i = 0, j = vong.length - 1; i < vong.length; j = i++) {
        var xi = vong[i][0], yi = vong[i][1], xj = vong[j][0], yj = vong[j][1];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) {
          trong = !trong;
        }
      }
    }
    if (trong) return true;
  }
  return false;
}

/* Dua Polygon / MultiPolygon ve cung mot dang: mang cac da giac */
function cac_da_giac(hh) {
  if (!hh) return [];
  if (hh.type === 'Polygon') return [hh.coordinates];
  if (hh.type === 'MultiPolygon') return hh.coordinates;
  return [];
}

function khung_bao(vung) {
  var dinh = [];
  thu_thap_toa_do(vung, dinh);
  var k = [Infinity, Infinity, -Infinity, -Infinity];
  dinh.forEach(function (p) {
    if (p[0] < k[0]) k[0] = p[0];
    if (p[1] < k[1]) k[1] = p[1];
    if (p[0] > k[2]) k[2] = p[0];
    if (p[1] > k[3]) k[3] = p[1];
  });
  return k;
}

function ten_xa_theo_ma(ma) {
  for (var i = 0; i < CHI_MUC_XA.length; i++) {
    if (CHI_MUC_XA[i].ma === ma) return CHI_MUC_XA[i].ten;
  }
  return ma;
}

/* O chon xa/phuong trong khoi Tim kiem va loc */
function dung_bo_loc_xa() {
  var o = document.getElementById('loc-xa');
  CHI_MUC_XA.slice()
    .sort(function (a, b) { return a.ten.localeCompare(b.ten, 'vi'); })
    .forEach(function (xa) {
      var opt = document.createElement('option');
      opt.value = xa.ma;
      opt.textContent = xa.ten;
      o.appendChild(opt);
    });
}

/* --------------------------------------------------------------------------
   Nut To map: phong ban do vua khit moi doi tuong dang liet ke trong bang
   -------------------------------------------------------------------------- */
function phong_toi_ket_qua() {
  var dinh = [];
  BANG.hang_dang_ve.forEach(function (dt) {
    if (dt.hinh_hoc) thu_thap_toa_do(dt.hinh_hoc.coordinates, dinh);
  });
  if (dinh.length === 0) return;

  var pham_vi = L.latLngBounds(dinh.map(function (p) { return [p[1], p[0]]; }));
  if (pham_vi.getNorthEast().equals(pham_vi.getSouthWest())) {
    /* Mot diem duy nhat thi fitBounds se phong toi muc toi da */
    ban_do.setView(pham_vi.getCenter(), 14);
  } else {
    ban_do.fitBounds(pham_vi, { padding: [40, 40], maxZoom: 14 });
  }

  /* Tren dien thoai thanh bang che ban do, dong lai de thay ket qua */
  if (la_dien_thoai()) dat_thanh_dt(null);
}
