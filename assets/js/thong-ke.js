/* ==========================================================================
   thong-ke.js - Trang thong ke tong hop
   --------------------------------------------------------------------------
   Doc thang cac tep trong data/ giong trang ban do, khong co ban sao du lieu
   rieng. Nho vay chay lai pipeline Python la trang nay tu co so moi.
   Dung lai CAU_HINH va DINH_DANG tu config.js, tai_ve_csv tu xuat_tep.js.
   ========================================================================== */

/* Kho du lieu da nap: ma_lop -> mang thuoc tinh cua tung doi tuong */
var DL = {};
var RT = null;                 /* noi dung realtime.json */
var MA_LUU_VUC_LOC = '';       /* '' nghia la toan tinh */
var BIEU_DO = {};              /* ma -> doi tuong Chart.js dang hien */

/* Bang mau cho bieu do phan loai, lay tong the tu bang mau du an */
var MAU_PHAN_LOAI = ['#0b5e72', '#16a6c9', '#0f766e', '#7c3aed',
                     '#ea580c', '#b45309', '#64748b', '#be185d'];

/* Cac lop can nap. Lop nao thieu thi bao loi ro rang thay vi hien so 0 */
/* Khong con suc chiu tai doan song (doan_song) va vung han che khai thac
   nuoc duoi dat (vung_han_che_kt): chu dau tu yeu cau go hai muc nay
   ngay 06/12/2026. Hai tep du lieu van con, chi trang nay khong doc. */
var CAC_LOP_CAN = ['luu_vuc', 'song_suoi', 'khai_thac', 'ao_ho',
                   'xa_thai', 'ranh_gioi_xa',
                   /* Bon lop bo sung, scripts/14 */
                   'quan_trac_dia_phuong', 'ao_ho_khong_san_lap', 'luu_luong'];
/* Vet lu, sat lo cung da go khoi trang (06/12/2026): khong thuoc 5 nhiem vu
   kiem ke, giong trang ban do. */


/* --------------------------------------------------------------------------
   Khoi dong
   -------------------------------------------------------------------------- */
document.addEventListener('DOMContentLoaded', function () {
  khoi_phuc_giao_dien();

  if (location.protocol === 'file:') {
    bao_loi('Trang đang được mở trực tiếp từ ổ đĩa (<code>file://</code>). '
      + 'Trình duyệt chặn việc đọc tệp dữ liệu theo cách này. Mở terminal tại '
      + 'thư mục dự án, chạy <code>python -m http.server 8000</code> rồi vào '
      + '<strong>http://localhost:8000/pages/thong-ke.html</strong>.');
    return;
  }

  nap_tinh()
    .then(function () {
      gan_su_kien();
      return nap_tat_ca();
    })
    .then(function () {
      document.getElementById('man-cho').hidden = true;
      document.getElementById('noi-dung-tk').hidden = false;
      an_muc_thieu_du_lieu();
      dung_bo_loc_luu_vuc();
      ve_tat_ca();
      ve_phan_hanh_chinh();   /* khong chiu anh huong bo loc */
      /* Ve xong moi chon tab: chon_tab() goi resize cho bieu do cua tab */
      dung_thanh_tab();
      chon_tab(tab_tu_dia_chi());
    })
    .catch(function (e) {
      bao_loi('Không nạp được dữ liệu: ' + e.message
        + '<br>Hãy chạy lại pipeline trong thư mục <code>scripts/</code> '
        + 'rồi tải lại trang.');
    });
});

function gan_su_kien() {
  document.getElementById('loc-luu-vuc').addEventListener('change', function () {
    MA_LUU_VUC_LOC = this.value;
    ve_tat_ca();
  });

  document.getElementById('xuat-bang').addEventListener('click', xuat_bang_khai_thac);
  document.getElementById('nut-giao-dien').addEventListener('click', doi_giao_dien);
}


/* --------------------------------------------------------------------------
   Nap du lieu
   -------------------------------------------------------------------------- */
function nap_tat_ca() {
  /* Tinh nao chua co lop nao thi bo qua lop do, cac muc tuong ung se an di */
  var viec = CAC_LOP_CAN.filter(lop_co_san).map(function (ma) {
    var dn = CAU_HINH.lop[ma];
    return fetch(duong_dan_du_lieu(dn.tep))
      .then(function (r) {
        if (!r.ok) throw new Error(dn.tep + ' trả về HTTP ' + r.status);
        return r.json();
      })
      .then(function (gj) {
        DL[ma] = (gj.features || []).map(function (f) { return f.properties || {}; });
      });
  });

  /* Thieu realtime thi van xem duoc phan tinh, chi mat bieu do ho chua va WQI */
  viec.push(
    fetch(duong_dan_du_lieu('realtime.json') + '&t=' + Date.now())
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (dl) { RT = dl; })
      .catch(function () { RT = null; })
  );

  return Promise.all(viec);
}

/* Muc nao doi hoi lop ma tinh nay chua co thi an di, thay vi hien bieu do rong.
   Lop can thiet khai bao bang thuoc tinh data-can-lop trong HTML. */
function an_muc_thieu_du_lieu() {
  var cac_muc = document.querySelectorAll('[data-can-lop]');
  for (var i = 0; i < cac_muc.length; i++) {
    var can = cac_muc[i].getAttribute('data-can-lop').split(/\s+/);
    var du = can.every(function (ma) { return DL[ma] && DL[ma].length > 0; });
    cac_muc[i].hidden = !du;
  }

  /* Khong con muc nao ve nuoc thi noi ro de nguoi dung khong tuong trang bi loi */
  var con = document.querySelectorAll('[data-can-lop]:not([hidden])').length;
  if (con <= 1) {
    var o = document.getElementById('loi-nap');
    o.hidden = false;
    o.innerHTML = '<strong>' + TINH.ten_tinh + ' chưa có lớp dữ liệu chuyên đề '
      + 'về nước.</strong><br>Hiện mới có ranh giới hành chính và nền địa phương. '
      + 'Khi đưa dữ liệu kiểm kê vào <code>data_goc/</code> và chạy script chuẩn hóa, '
      + 'các mục thống kê tương ứng sẽ tự hiện.';
  }
}

function bao_loi(html) {
  document.getElementById('man-cho').hidden = true;
  var o = document.getElementById('loi-nap');
  o.hidden = false;
  o.innerHTML = html;
}


/* --------------------------------------------------------------------------
   Bo loc theo luu vuc
   -------------------------------------------------------------------------- */
function dung_bo_loc_luu_vuc() {
  var o = document.getElementById('loc-luu-vuc');
  (DL.luu_vuc || []).forEach(function (lv) {
    var opt = document.createElement('option');
    opt.value = lv.ma;
    opt.textContent = lv.ten;
    o.appendChild(opt);
  });
}

/* Loc mot mang thuoc tinh theo luu vuc dang chon */
function loc(ma_lop) {
  var ds = DL[ma_lop] || [];
  if (!MA_LUU_VUC_LOC) return ds;
  return ds.filter(function (p) { return p.ma_luu_vuc === MA_LUU_VUC_LOC; });
}

/* Ho la CONG TRINH KHAI THAC trong lop ao_ho: chi cac doi tuong mang luu luong.

   ao_ho.geojson co hai kieu. Kieu cu do scripts/05 tach tu bang khai thac,
   moi ho mang q_khai_thac_m3_ngay va phai cong vao khai thac. Kieu moi do
   scripts/12 nap tu ban ra soat kiem ke la danh muc NGUON NUOC, khong co luu
   luong; khi do cac ho khai thac da nam san trong khai_thac.geojson, cong
   them ao_ho la dem trung.

   Phan biet bang viec doi tuong CO KHOA q_khai_thac_m3_ngay hay khong, chu
   khong xet gia tri: tep kieu cu luon ghi khoa do (ke ca khi gia tri rong),
   tep kieu moi khong bao gio co. */
function ho_khai_thac_trong_ao_ho(ds) {
  return (ds || []).filter(function (p) {
    return Object.prototype.hasOwnProperty.call(p, 'q_khai_thac_m3_ngay');
  });
}

/* Cong trinh khai thac day du, khong phu thuoc ho dang nam o lop nao */
function gop_khai_thac(ds_khai_thac, ds_ao_ho) {
  return (ds_khai_thac || []).concat(ho_khai_thac_trong_ao_ho(ds_ao_ho));
}

function khai_thac_day_du() {
  return gop_khai_thac(loc('khai_thac'), loc('ao_ho'));
}

/* So ho chua trong danh muc khai thac: ho con nam o ao_ho kieu cu, cong voi
   cong trinh loai "Ho..." nam trong khai_thac */
function dem_ho_khai_thac() {
  var trong_khai_thac = loc('khai_thac').filter(function (p) {
    return String(p.loai_hinh || '').indexOf('Hồ') === 0;
  }).length;
  return ho_khai_thac_trong_ao_ho(loc('ao_ho')).length + trong_khai_thac;
}

function tong(ds, truong) {
  return ds.reduce(function (t, p) { return t + (Number(p[truong]) || 0); }, 0);
}

/* Gom nhom va cong don mot truong so theo mot truong phan loai */
function gom_nhom(ds, truong_nhom, truong_cong) {
  var bang = {};
  ds.forEach(function (p) {
    var khoa = p[truong_nhom] || '(không rõ)';
    bang[khoa] = (bang[khoa] || 0) + (truong_cong ? (Number(p[truong_cong]) || 0) : 1);
  });
  return bang;
}


/* --------------------------------------------------------------------------
   Ve lai moi thanh phan chiu anh huong cua bo loc
   -------------------------------------------------------------------------- */
function ve_tat_ca() {
  ve_muc_song_suoi();
  ve_kpi_khai_thac();
  ve_kpi_xa_thai();
  ve_bd_kt_xt_luu_vuc();
  ve_bd_loai_hinh();
  ve_bd_nguon_thai();
  ve_bang_khai_thac();
  ve_muc_bo_sung();
  ve_thoi_diem();
}

/* Moi muc chi ve khi lop cua no co du lieu (muc khong du da bi an) */
function ve_muc_bo_sung() {
  if (DL.quan_trac_dia_phuong) ve_muc_wqi();
  if (DL.ao_ho_khong_san_lap) ve_muc_ho_khong_san_lap();
  if (DL.luu_luong) ve_muc_luu_luong();
}


/* --------------------------------------------------------------------------
   Chat luong nuoc mat (WQI), lop quan_trac_dia_phuong
   -------------------------------------------------------------------------- */
function ve_muc_wqi() {
  var ds = loc('quan_trac_dia_phuong');
  var co_wqi = ds.filter(function (p) { return p.wqi !== null && p.wqi !== undefined; });
  var theo_loai = gom_nhom(co_wqi, 'phan_loai_wqi', null);
  function dem(cac_loai) {
    return cac_loai.reduce(function (t, k) { return t + (theo_loai[k] || 0); }, 0);
  }
  var tot = dem(['Rất tốt', 'Tốt']);
  var tb = dem(['Trung bình']);
  var xau = dem(['Xấu', 'Kém', 'Ô nhiễm rất nặng']);

  document.getElementById('hang-kpi-wqi').innerHTML = ''
    + the_kpi('Vị trí quan trắc', so(ds.length),
              co_wqi.length + ' vị trí có WQI', '')
    + the_kpi('Rất tốt và tốt (WQI trên 75)', so(tot),
              phan_tram_cua(tot, co_wqi.length) + ' số vị trí', 'tot')
    + the_kpi('Trung bình (WQI 51 - 75)', so(tb),
              phan_tram_cua(tb, co_wqi.length) + ' số vị trí', tb ? 'theodoi' : '')
    + the_kpi('Xấu, kém (WQI từ 50 trở xuống)', so(xau),
              phan_tram_cua(xau, co_wqi.length) + ' số vị trí', xau ? 'xau' : 'tot');

  var cac_loai = Object.keys(MAU_WQI);
  ve_bieu_do('bd-wqi', {
    type: 'bar',
    data: {
      labels: cac_loai,
      datasets: [{
        data: cac_loai.map(function (k) { return theo_loai[k] || 0; }),
        backgroundColor: cac_loai.map(function (k) { return MAU_WQI[k]; }),
        borderColor: '#33415588',
        borderWidth: 1,
        borderRadius: 3,
      }],
    },
    options: tuy_chon_chung({
      scales: {
        x: { grid: { display: false } },
        y: { beginAtZero: true, ticks: { precision: 0 } },
      },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: function (c) { return c.parsed.y + ' vị trí'; } } },
      },
    }),
  });

  var thap = co_wqi.slice().sort(function (a, b) { return a.wqi - b.wqi; }).slice(0, 10);
  var bang = document.getElementById('bang-wqi');
  bang.querySelector('thead').innerHTML = '<tr><th>Vị trí</th><th>Nguồn nước</th>'
    + '<th>Xã, phường</th><th>WQI</th><th>Phân loại</th><th>Kỳ</th></tr>';
  bang.querySelector('tbody').innerHTML = thap.map(function (p) {
    return '<tr>'
      + '<td>' + (p.ten || '--') + '</td>'
      + '<td>' + (p.nguon_nuoc || '--') + '</td>'
      + '<td>' + (p.xa_phuong || '--') + '</td>'
      + '<td>' + so(p.wqi) + '</td>'
      + '<td>' + (p.phan_loai_wqi || '--') + '</td>'
      + '<td>' + (p.thoi_diem_wqi || '--') + '</td>'
      + '</tr>';
  }).join('');
}

function phan_tram_cua(phan, tong_so) {
  return tong_so ? Math.round(phan / tong_so * 100) + '%' : '--';
}


/* --------------------------------------------------------------------------
   Ho, ao, dam khong duoc san lap
   -------------------------------------------------------------------------- */
function ve_muc_ho_khong_san_lap() {
  var ds = loc('ao_ho_khong_san_lap');
  var dien_tich = tong(ds, 'dien_tich_ha');
  var dung_tich = tong(ds, 'dung_tich_trieu_m3');
  var co_dung_tich = ds.filter(function (p) { return p.dung_tich_trieu_m3; }).length;

  document.getElementById('hang-kpi-ho').innerHTML = ''
    + the_kpi('Hồ, ao, đầm không được san lấp', so(ds.length),
              MA_LUU_VUC_LOC ? 'trong lưu vực đang chọn' : 'trên toàn tỉnh', '')
    + the_kpi('Tổng diện tích mặt nước', so_le(dien_tich), 'ha', '')
    + the_kpi('Tổng dung tích toàn bộ', so_le(dung_tich),
              'triệu m³ · ' + co_dung_tich + ' hồ có số liệu', '');

  ve_bd_theo_luu_vuc('bd-ho-luu-vuc', ds, null, '#0f766e', 'hồ');
  ve_bd_theo_luu_vuc('bd-ho-dung-tich', ds, 'dung_tich_trieu_m3', '#0b5e72', 'triệu m³');
}

/* Bieu do thanh ngang theo ten_luu_vuc, dem (truong_cong = null) hoac cong don */
function ve_bd_theo_luu_vuc(id_canvas, ds, truong_cong, mau, don_vi) {
  var bang = gom_nhom(ds, 'ten_luu_vuc', truong_cong);
  var nhan = Object.keys(bang).sort(function (a, b) { return bang[b] - bang[a]; });

  ve_bieu_do(id_canvas, {
    type: 'bar',
    data: {
      labels: nhan.map(function (k) { return k.replace('Lưu vực ', ''); }),
      datasets: [{ data: nhan.map(function (k) { return bang[k]; }),
                   backgroundColor: mau, borderRadius: 3 }],
    },
    options: tuy_chon_chung({
      indexAxis: 'y',
      scales: {
        x: { beginAtZero: true, ticks: { callback: function (v) { return so(v); } } },
        y: { grid: { display: false }, ticks: { autoSkip: false, font: { size: 10.5 } } },
      },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: function (c) {
          return so_le(c.parsed.x) + ' ' + don_vi;
        } } },
      },
    }),
  });
}


/* --------------------------------------------------------------------------
   Luu luong dong chay
   -------------------------------------------------------------------------- */
function ve_muc_luu_luong() {
  var ds = loc('luu_luong').slice().sort(function (a, b) {
    return (b.q_ca_nam || 0) - (a.q_ca_nam || 0);
  });

  ve_bieu_do('bd-luu-luong-diem', {
    type: 'bar',
    data: {
      labels: ds.map(function (p) {
        return (p.luu_vuc_kiem_ke || p.ma) + (p.xa_phuong ? ' (' + p.xa_phuong + ')' : '');
      }),
      datasets: [
        { label: 'Mùa mưa', backgroundColor: '#0369a1', borderRadius: 2,
          data: ds.map(function (p) { return p.q_mua_mua || 0; }) },
        { label: 'Mùa khô', backgroundColor: '#f59e0b', borderRadius: 2,
          data: ds.map(function (p) { return p.q_mua_kho || 0; }) },
      ],
    },
    options: tuy_chon_chung({
      indexAxis: 'y',
      scales: {
        x: { stacked: true, beginAtZero: true },
        y: { stacked: true, grid: { display: false }, ticks: { font: { size: 10 } } },
      },
      plugins: { tooltip: { callbacks: { label: function (c) {
        return c.dataset.label + ': ' + so_le(c.parsed.x) + ' triệu m³';
      } } } },
    }),
  });

  /* Ty le tung thang so voi ca nam cua moi diem, roi lay trung binh. Khong
     cong luu luong cac diem voi nhau vi nhieu diem nam tren cung mot song. */
  var thang = [];
  for (var t = 1; t <= 12; t++) thang.push(t);
  var ty_le = thang.map(function (t) {
    var cac = ds.map(function (p) {
      var nam = 0;
      thang.forEach(function (k) { nam += Number(p['q_thang_' + k]) || 0; });
      return nam ? (Number(p['q_thang_' + t]) || 0) / nam * 100 : null;
    }).filter(function (v) { return v !== null; });
    return cac.length ? cac.reduce(function (a, b) { return a + b; }, 0) / cac.length : 0;
  });

  ve_bieu_do('bd-luu-luong-thang', {
    type: 'bar',
    data: {
      labels: thang.map(function (t) { return 'T' + t; }),
      datasets: [{
        data: ty_le,
        backgroundColor: thang.map(function (t) {
          return t >= 9 && t <= 12 ? '#0369a1' : '#f59e0b';
        }),
        borderRadius: 3,
      }],
    },
    options: tuy_chon_chung({
      scales: {
        x: { grid: { display: false } },
        y: { beginAtZero: true, ticks: { callback: function (v) { return v + '%'; } } },
      },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: function (c) {
          return c.parsed.y.toFixed(1).replace('.', ',') + '% lượng dòng chảy năm';
        } } },
      },
    }),
  });
}


/* --------------------------------------------------------------------------
   Song, suoi va luu vuc (tab So luong nguon)
   -------------------------------------------------------------------------- */
function ve_muc_song_suoi() {
  var song = loc('song_suoi');
  var ds_lv = (DL.luu_vuc || []).filter(function (lv) {
    return !MA_LUU_VUC_LOC || lv.ma === MA_LUU_VUC_LOC;
  });

  document.getElementById('hang-kpi-song').innerHTML = ''
    + the_kpi('Sông, suối', so(song.length),
              MA_LUU_VUC_LOC ? 'trong lưu vực đang chọn' : 'trên toàn tỉnh', '')
    + the_kpi('Tổng chiều dài', so_le(tong(song, 'chieu_dai_km')), 'km', '')
    + the_kpi('Lưu vực sông', so(ds_lv.length), MA_LUU_VUC_LOC ? 'đang chọn' : 'trên toàn tỉnh', '')
    + the_kpi('Diện tích lưu vực trong tỉnh', so(tong(ds_lv, 'dien_tich_trong_tinh_km2')), 'km²', '');

  /* So song theo cap, mau theo ky hieu song tren ban do (SONG_THEO_CAP) */
  var cac_cap = Object.keys(SONG_THEO_CAP);
  var dem_cap = cac_cap.map(function (cap) {
    return song.filter(function (p) { return p.cap_song === cap; }).length;
  });
  ve_bieu_do('bd-song-cap', {
    type: 'bar',
    data: {
      labels: cac_cap,
      datasets: [{ data: dem_cap, borderRadius: 3,
                   backgroundColor: cac_cap.map(function (c) { return SONG_THEO_CAP[c].mau; }) }],
    },
    options: tuy_chon_chung({
      scales: {
        x: { grid: { display: false } },
        y: { beginAtZero: true, ticks: { precision: 0 } },
      },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: function (c) { return c.parsed.y + ' sông, suối'; } } },
      },
    }),
  });

  /* So song va tong chieu dai theo luu vuc, luu vuc nhieu song dung truoc */
  var bang_so = {}, bang_dai = {};
  song.forEach(function (p) {
    var k = p.ten_luu_vuc || '(không rõ)';
    bang_so[k] = (bang_so[k] || 0) + 1;
    bang_dai[k] = (bang_dai[k] || 0) + (Number(p.chieu_dai_km) || 0);
  });
  var cac_lv = Object.keys(bang_so).sort(function (a, b) { return bang_so[b] - bang_so[a]; });
  ve_bieu_do('bd-song-luu-vuc', {
    type: 'bar',
    data: {
      labels: cac_lv.map(function (k) { return k.replace('Lưu vực ', ''); }),
      datasets: [
        { label: 'Số sông, suối', data: cac_lv.map(function (k) { return bang_so[k]; }),
          backgroundColor: SONG_THEO_CAP['Cấp II'].mau, borderRadius: 2, xAxisID: 'x' },
        { label: 'Tổng chiều dài (km)', data: cac_lv.map(function (k) { return Math.round(bang_dai[k]); }),
          backgroundColor: SONG_THEO_CAP['Cấp IV'].mau, borderRadius: 2, xAxisID: 'x2' },
      ],
    },
    options: tuy_chon_chung({
      indexAxis: 'y',
      scales: {
        x: { beginAtZero: true, position: 'bottom', ticks: { precision: 0 },
             title: { display: true, text: 'Số sông, suối', font: { size: 11 } } },
        x2: { beginAtZero: true, position: 'top', grid: { display: false },
              title: { display: true, text: 'km', font: { size: 11 } } },
        y: { grid: { display: false }, ticks: { autoSkip: false, font: { size: 10.5 } } },
      },
    }),
  });
}


/* --------------------------------------------------------------------------
   Thanh 5 tab nhiem vu
   Cung 5 nhiem vu voi trang ban do, lay tu CAU_HINH.nhom_lop (loai
   'nhiem_vu'). Tab dang chon ghi vao #nv=<ma>, cung quy uoc voi trang ban do,
   nen chuyen qua lai giua hai trang van giu nhiem vu dang xem.
   -------------------------------------------------------------------------- */
function dung_thanh_tab() {
  var hop = document.getElementById('thanh-nhiem-vu');
  hop.innerHTML = '';
  nhom_nhiem_vu().forEach(function (nhom) {
    var co_tab = !!document.querySelector('.tab-tk[data-nhiem-vu="' + nhom.ma + '"]');
    if (!co_tab) return;
    var so_dt = 0;
    nhom.lop.forEach(function (ma) { so_dt += (DL[ma] || []).length; });

    var nut = document.createElement('button');
    nut.type = 'button';
    nut.className = 'nut-nhiem-vu';
    nut.dataset.nhiemVu = nhom.ma;
    nut.title = nhom.ten_day_du || nhom.ten;
    nut.innerHTML = '<span>' + nhom.ten + '</span>'
                  + '<span class="nut-nhiem-vu__so">' + so_dt.toLocaleString('vi-VN') + '</span>';
    nut.disabled = so_dt === 0;
    nut.addEventListener('click', function () { chon_tab(nhom.ma); });
    hop.appendChild(nut);
  });
  hop.hidden = false;
}

function tab_tu_dia_chi() {
  var m = /nv=([a-z_]+)/.exec(location.hash || '');
  var ma = m ? m[1] : null;
  var co = nhom_nhiem_vu().some(function (n) { return n.ma === ma; });
  return co ? ma : nhom_nhiem_vu()[0].ma;
}

function chon_tab(ma) {
  var cac_tab = document.querySelectorAll('.tab-tk');
  for (var i = 0; i < cac_tab.length; i++) {
    cac_tab[i].hidden = cac_tab[i].dataset.nhiemVu !== ma;
  }
  var cac_nut = document.querySelectorAll('.nut-nhiem-vu');
  for (var k = 0; k < cac_nut.length; k++) {
    var dang_chon = cac_nut[k].dataset.nhiemVu === ma;
    cac_nut[k].classList.toggle('dang-chon', dang_chon);
    cac_nut[k].setAttribute('aria-pressed', dang_chon ? 'true' : 'false');
  }

  if (history.replaceState) history.replaceState(null, '', '#nv=' + ma);
  document.getElementById('lien-ket-ban-do').href = '../index.html#nv=' + ma;

  /* Chart.js ve trong khoi dang an thi kich thuoc bang 0: tinh lai kich
     thuoc cac bieu do vua hien */
  Object.keys(BIEU_DO).forEach(function (id) {
    var canvas = document.getElementById(id);
    if (canvas && canvas.offsetParent) BIEU_DO[id].resize();
  });
}


/* --------------------------------------------------------------------------
   The chi tieu
   -------------------------------------------------------------------------- */
function ve_kpi_khai_thac() {
  var kt = khai_thac_day_du();
  var so_ho = dem_ho_khai_thac();
  document.getElementById('hang-kpi-kt').innerHTML = ''
    + the_kpi('Khai thác nước mặt (quy đổi)',
              so(tong(kt, 'q_khai_thac_m3_ngay')), 'm³/ngày · ' + kt.length + ' công trình', '')
    + the_kpi('Hồ chứa trong danh mục khai thác',
              so(so_ho), 'trên tổng ' + kt.length + ' công trình khai thác', '');
}

function ve_kpi_xa_thai() {
  var xt = loc('xa_thai');
  var nguon = {};
  xt.forEach(function (p) { if (p.nguon_tiep_nhan) nguon[p.nguon_tiep_nhan] = 1; });
  document.getElementById('hang-kpi-xt').innerHTML = ''
    + the_kpi('Xả thải vào nguồn nước', so(tong(xt, 'q_xa_m3_ngay')), 'm³/ngày', '')
    + the_kpi('Điểm xả thải', so(xt.length),
              MA_LUU_VUC_LOC ? 'trong lưu vực đang chọn' : 'trên toàn tỉnh', '')
    + the_kpi('Nguồn tiếp nhận', so(Object.keys(nguon).length), 'sông, suối, kênh nhận nước thải', '');
}

/* Nhan nguon "dữ liệu thật" / "mô phỏng" tren the so da go theo yeu cau
   chu dau tu (06/12/2026); nguon goc nam o truong nguon_dl cua tung lop. */
function the_kpi(nhan, gia_tri, phu, trang_thai) {
  return '<div class="the-so__o' + (trang_thai ? ' the-so__o--' + trang_thai : '') + '">'
       + '<div class="the-so__nhan">' + nhan + '</div>'
       + '<div class="the-so__gt">' + gia_tri + '</div>'
       + '<div class="the-so__phu">' + phu + '</div>'
       + '</div>';
}

function mau_theo_dung_tich_kpi(ty_le) {
  if (ty_le === null) return '';
  if (ty_le < 0.30) return 'xau';
  if (ty_le < 0.50) return 'theodoi';
  return 'tot';
}


/* --------------------------------------------------------------------------
   Bieu do: khai thac (tab KTSDNM) va xa thai (tab Xa thai) theo luu vuc
   Luon ve toan bo luu vuc de con so sanh duoc, luu vuc dang chon lam noi bat.
   -------------------------------------------------------------------------- */
function ve_bd_kt_xt_luu_vuc() {
  var ds_lv = DL.luu_vuc || [];
  var kt = gop_khai_thac(DL.khai_thac, DL.ao_ho);
  ve_bd_mot_dai_luu_vuc('bd-kt-luu-vuc', ds_lv.map(function (lv) {
    return tong(kt.filter(function (p) { return p.ma_luu_vuc === lv.ma; }), 'q_khai_thac_m3_ngay');
  }), '#0b5e72', 'Khai thác (quy đổi)');
  ve_bd_mot_dai_luu_vuc('bd-xt-luu-vuc', ds_lv.map(function (lv) {
    return tong((DL.xa_thai || []).filter(function (p) { return p.ma_luu_vuc === lv.ma; }),
                'q_xa_m3_ngay');
  }), '#ea580c', 'Xả thải');
}

function ve_bd_mot_dai_luu_vuc(id_canvas, gia_tri, mau_co_ban, nhan_dai) {
  var ds_lv = DL.luu_vuc || [];
  /* Lam mo cac luu vuc khong duoc chon */
  function mau(i) {
    if (!MA_LUU_VUC_LOC) return mau_co_ban;
    return ds_lv[i].ma === MA_LUU_VUC_LOC ? mau_co_ban : mau_co_ban + '33';
  }
  ve_bieu_do(id_canvas, {
    type: 'bar',
    data: {
      labels: ds_lv.map(function (lv) { return lv.ten.replace('Lưu vực sông ', ''); }),
      datasets: [{ label: nhan_dai, data: gia_tri, borderRadius: 3,
                   backgroundColor: gia_tri.map(function (_, i) { return mau(i); }) }],
    },
    options: tuy_chon_chung({
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 10 } } },
        y: { beginAtZero: true, ticks: { callback: function (v) { return so(v); } } },
      },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: function (c) {
          return c.dataset.label + ': ' + so(c.parsed.y) + ' m³/ngày';
        } } },
      },
    }),
  });
}


/* --------------------------------------------------------------------------
   Bieu do: co cau khai thac theo loai hinh
   -------------------------------------------------------------------------- */
function ve_bd_loai_hinh() {
  ve_bd_co_cau('bd-loai-hinh',
               gom_nhom(khai_thac_day_du(), 'loai_hinh', 'q_khai_thac_m3_ngay'));
}

/* Co cau xa thai theo nguon thai (san xuat cong nghiep, y te, sinh hoat) */
function ve_bd_nguon_thai() {
  ve_bd_co_cau('bd-nguon-thai', gom_nhom(loc('xa_thai'), 'nguon_thai', 'q_xa_m3_ngay'));
}

/* Bieu do vanh khuyen theo luu luong, don vi m3/ngay */
function ve_bd_co_cau(id_canvas, bang) {
  var nhan = Object.keys(bang).sort(function (a, b) { return bang[b] - bang[a]; });

  ve_bieu_do(id_canvas, {
    type: 'doughnut',
    data: {
      labels: nhan,
      datasets: [{
        data: nhan.map(function (k) { return bang[k]; }),
        backgroundColor: nhan.map(function (_, i) {
          return MAU_PHAN_LOAI[i % MAU_PHAN_LOAI.length];
        }),
        borderColor: lay_mau('--nen-the', '#fff'),
        borderWidth: 2,
      }],
    },
    options: tuy_chon_chung({
      cutout: '58%',
      scales: {},
      plugins: {
        legend: { display: true, position: 'right',
                  labels: { boxWidth: 10, font: { size: 11 },
                            color: lay_mau('--chu-mo', '#5c6b7a') } },
        tooltip: { callbacks: { label: function (c) {
          var tong_ds = c.dataset.data.reduce(function (a, b) { return a + b; }, 0);
          var pt = tong_ds ? (c.parsed / tong_ds * 100).toFixed(1) : '0';
          return c.label + ': ' + so(c.parsed) + ' m³/ngày (' + pt + '%)';
        } } },
      },
    }),
  });
}


/* --------------------------------------------------------------------------
   Bang danh sach cong trinh khai thac
   -------------------------------------------------------------------------- */
var COT_BANG = [
  { ma: 'ma', ten: 'Mã' },
  { ma: 'ten_cong_trinh', ten: 'Tên công trình' },
  { ma: 'loai_hinh', ten: 'Loại công trình' },
  { ma: 'muc_dich_su_dung', ten: 'Mục đích' },
  { ma: 'xa_phuong', ten: 'Xã, phường' },
  { ma: 'ten_luu_vuc', ten: 'Lưu vực' },
  { ma: 'dung_tich_ho_trieu_m3', ten: 'Dung tích hồ (triệu m³)', so: true },
  { ma: 'q_khai_thac_m3_ngay', ten: 'Q khai thác quy đổi (m³/ngày)', so: true },
];

function ve_bang_khai_thac() {
  var ds = khai_thac_day_du().slice().sort(function (a, b) {
    return (b.q_khai_thac_m3_ngay || 0) - (a.q_khai_thac_m3_ngay || 0);
  });

  var bang = document.getElementById('bang-khai-thac');
  var dau = bang.querySelector('thead');
  var than = bang.querySelector('tbody');

  dau.innerHTML = '<tr>' + COT_BANG.map(function (c) {
    return '<th>' + c.ten + '</th>';
  }).join('') + '</tr>';

  than.innerHTML = ds.map(function (p) {
    return '<tr>'
      + '<td>' + (p.ma || '--') + '</td>'
      + '<td>' + (p.ten_cong_trinh || '--') + '</td>'
      + '<td>' + (p.loai_hinh || '--') + '</td>'
      + '<td>' + (p.muc_dich_su_dung || '--') + '</td>'
      + '<td>' + (p.xa_phuong || '--') + '</td>'
      + '<td>' + (p.ten_luu_vuc || '--') + '</td>'
      + '<td>' + (p.dung_tich_ho_trieu_m3 ? so_le(p.dung_tich_ho_trieu_m3) : '--') + '</td>'
      + '<td>' + so(p.q_khai_thac_m3_ngay) + '</td>'
      + '</tr>';
  }).join('');

  document.getElementById('tom-tat-bang').textContent =
    ds.length + ' công trình' + (MA_LUU_VUC_LOC ? ' trong lưu vực đang chọn' : ' trên toàn tỉnh');
}

function xuat_bang_khai_thac() {
  var ds = khai_thac_day_du().slice().sort(function (a, b) {
    return (b.q_khai_thac_m3_ngay || 0) - (a.q_khai_thac_m3_ngay || 0);
  });

  var cot = COT_BANG.map(function (c) { return c.ten; });
  cot.push('Nguồn dữ liệu');

  var hang = ds.map(function (p) {
    return [p.ma, p.ten_cong_trinh, p.loai_hinh, p.muc_dich_su_dung, p.xa_phuong,
            p.ten_luu_vuc, p.dung_tich_ho_trieu_m3, p.q_khai_thac_m3_ngay,
            p.nguon_dl || ''];
  });

  var ten = 'thong_ke_khai_thac'
          + (MA_LUU_VUC_LOC ? '_' + MA_LUU_VUC_LOC : '') + '.csv';
  tai_ve_csv(ten, cot, hang);
}


/* --------------------------------------------------------------------------
   Phan du lieu hanh chinh, nguon that, khong chiu anh huong bo loc luu vuc
   -------------------------------------------------------------------------- */
function ve_phan_hanh_chinh() {
  var xa = DL.ranh_gioi_xa || [];
  if (xa.length === 0) return;

  var dien_tich = tong(xa, 'dien_tich_km2');
  var dan_so = tong(xa, 'dan_so');
  var mat_do = dien_tich > 0 ? dan_so / dien_tich : 0;

  /* Loai don vi suy tu tien to cua ten. Truong phan_loai trong du lieu goc la
     phan loai dia hinh (Hai dao, Mien nui), khong phai loai don vi hanh chinh. */
  var theo_loai = gom_nhom(xa.map(function (p) {
    return { loai: loai_don_vi(p.ten) };
  }), 'loai', null);

  var mo_ta_loai = Object.keys(theo_loai)
    .sort(function (a, b) { return theo_loai[b] - theo_loai[a]; })
    .map(function (k) { return theo_loai[k] + ' ' + k.toLowerCase(); })
    .join(', ');

  document.getElementById('hang-kpi-hc').innerHTML = ''
    + the_kpi('Đơn vị hành chính cấp xã', xa.length, mo_ta_loai, '')
    + the_kpi('Tổng diện tích', so_le(dien_tich), 'km²', '')
    + the_kpi('Tổng dân số', so(dan_so), 'người', '')
    + the_kpi('Mật độ dân số', so(Math.round(mat_do)), 'người/km²', '');

  ve_top_xa('bd-dan-so', xa, 'dan_so', '#0b5e72', 'người');
  ve_top_xa('bd-dien-tich', xa, 'dien_tich_km2', '#0f766e', 'km²');
}

/* Ten don vi luon bat dau bang loai: "Phuong Ba Ngoi", "Xa Dien Khanh",
   "Dac khu Truong Sa". Lay tien to do lam loai don vi. */
function loai_don_vi(ten) {
  var t = String(ten || '').trim();
  if (t.indexOf('Đặc khu ') === 0) return 'Đặc khu';
  if (t.indexOf('Phường ') === 0) return 'Phường';
  if (t.indexOf('Thị trấn ') === 0) return 'Thị trấn';
  if (t.indexOf('Xã ') === 0) return 'Xã';
  return 'Đơn vị khác';
}

function ve_top_xa(id_canvas, xa, truong, mau, don_vi) {
  var top = xa.slice().sort(function (a, b) {
    return (Number(b[truong]) || 0) - (Number(a[truong]) || 0);
  }).slice(0, 10).reverse();

  ve_bieu_do(id_canvas, {
    type: 'bar',
    data: {
      labels: top.map(function (p) { return p.ten; }),
      datasets: [{
        data: top.map(function (p) { return Number(p[truong]) || 0; }),
        backgroundColor: mau,
        borderRadius: 3,
      }],
    },
    options: tuy_chon_chung({
      indexAxis: 'y',
      scales: {
        x: { beginAtZero: true, ticks: { callback: function (v) { return so(v); } } },
        y: { grid: { display: false }, ticks: { autoSkip: false, font: { size: 10.5 } } },
      },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: function (c) {
          return so_le(c.parsed.x) + ' ' + don_vi;
        } } },
      },
    }),
  });
}


/* --------------------------------------------------------------------------
   Tien ich ve bieu do
   -------------------------------------------------------------------------- */
function ve_bieu_do(id_canvas, cau_hinh) {
  if (BIEU_DO[id_canvas]) BIEU_DO[id_canvas].destroy();
  var canvas = document.getElementById(id_canvas);
  if (!canvas) return;
  BIEU_DO[id_canvas] = new Chart(canvas, cau_hinh);
}

/* Tuy chon dung chung, da gan mau chu va mau luoi theo nen sang hay toi */
function tuy_chon_chung(rieng) {
  var mau_chu = lay_mau('--chu-mo', '#5c6b7a');
  var mau_luoi = lay_mau('--vien-nhat', '#e7ebef');

  var chung = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 300 },
    plugins: {
      legend: { labels: { boxWidth: 12, font: { size: 11 }, color: mau_chu } },
      tooltip: { intersect: false, mode: 'index' },
    },
    scales: {
      x: { ticks: { color: mau_chu, font: { size: 11 } }, grid: { color: mau_luoi } },
      y: { ticks: { color: mau_chu, font: { size: 11 } }, grid: { color: mau_luoi } },
    },
  };

  /* Gop nong, du cho muc dich o day */
  var kq = Object.assign({}, chung, rieng || {});
  kq.plugins = Object.assign({}, chung.plugins, (rieng || {}).plugins || {});

  if (rieng && rieng.scales !== undefined) {
    kq.scales = {};
    Object.keys(rieng.scales).forEach(function (truc) {
      kq.scales[truc] = Object.assign({}, chung.scales[truc] || {}, rieng.scales[truc]);
      kq.scales[truc].ticks = Object.assign(
        {}, (chung.scales[truc] || {}).ticks || {}, rieng.scales[truc].ticks || {});
      if (rieng.scales[truc].grid) {
        kq.scales[truc].grid = Object.assign(
          { color: mau_luoi }, rieng.scales[truc].grid);
      }
    });
  }

  return kq;
}

function lay_mau(bien, mac_dinh) {
  var v = getComputedStyle(document.body).getPropertyValue(bien).trim();
  return v || mac_dinh;
}


/* --------------------------------------------------------------------------
   Dinh dang va giao dien
   -------------------------------------------------------------------------- */
function so(v) { return DINH_DANG.so(v) || '0'; }
function so_le(v) { return DINH_DANG.so_le(v) || '0'; }
function phan_tram(v) { return DINH_DANG.phan_tram(v) || '--'; }

function ve_thoi_diem() {
  var o_ct = document.getElementById('thoi-diem-cap-nhat');
  if (!RT || !RT.thoi_diem || !RT.so_doi_tuong) {
    o_ct.textContent = '--';
    return;
  }
  var d = new Date(RT.thoi_diem);
  var chu = isNaN(d.getTime()) ? RT.thoi_diem
    : d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric',
                                 hour: '2-digit', minute: '2-digit' });
  o_ct.textContent = chu + (RT.che_do !== 'that' ? ' (mô phỏng)' : '');
}

function doi_giao_dien() {
  var hien_tai = document.documentElement.getAttribute('data-giao-dien');
  var moi;
  if (hien_tai === 'toi') moi = 'sang';
  else if (hien_tai === 'sang') moi = 'toi';
  else moi = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'sang' : 'toi';

  document.documentElement.setAttribute('data-giao-dien', moi);
  try { localStorage.setItem('giao_dien', moi); } catch (e) { /* bo qua */ }

  /* Ve lai toan bo bieu do de doi mau chu va mau luoi */
  ve_tat_ca();
  ve_phan_hanh_chinh();
}

function khoi_phuc_giao_dien() {
  try {
    var da_luu = localStorage.getItem('giao_dien');
    if (da_luu) document.documentElement.setAttribute('data-giao-dien', da_luu);
  } catch (e) { /* trinh duyet chan localStorage, bo qua */ }
}
