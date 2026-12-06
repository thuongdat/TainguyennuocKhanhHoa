/* ==========================================================================
   chon_doi_tuong.js - Chon doi tuong, to mau doi tuong chon, keo khung
   --------------------------------------------------------------------------
   Bon cach chon cung di vao chon_doi_tuong():
     'loc'   bam Loc trong khoi Tim kiem va loc      (layers.js)
     'nhap'  nhap chuot tren ban do                  (identify.js)
     'khung' keo khung chu nhat                      (tep nay)
     'vong'  chon theo ban kinh                      (layers.js)
   va 'tim' khi chon mot ket qua o o tim kiem.

   Doi tuong duoc chon thi: to mau MAU.chon tren ban do, bang duoi chi liet
   ke chung (moi luc mot lop), ben phai hien doi tuong dau tien kem danh sach
   tha xuong. bo_chon() tra moi thu ve trang thai khong chon.

   Nap sau table.js, truoc nhiem_vu.js.
   ========================================================================== */

/* Danh sach dang chon, moi phan tu { ma_lop, chi_so, ten, ten_lop } */
var CHON = { danh_sach: [], nguon: null };

/* Nhom Leaflet ve lop to mau doi tuong dang chon */
var nhom_chon = null;

/* Tham chieu gon toi mot doi tuong, dang ma hien_chi_tiet() va bang dung */
function tham_chieu_doi_tuong(dt) {
  return {
    ma_lop: dt.ma_lop, chi_so: dt.chi_so,
    ten: nhan_doi_tuong(dt.ma_lop, dt.thuoc_tinh), ten_lop: LOP[dt.ma_lop].dn.ten,
  };
}

/* Lop ma keo khung va ban kinh duoc chon: lop chuyen de cua cac nhiem vu
   dang bat. Khong gom ranh gioi xa: khung nao cung cham vai xa nen danh sach
   se lan toan xa ma nguoi dung khong nham toi. */
function cac_lop_chon_duoc() {
  return Object.keys(LOP).filter(function (ma_lop) {
    var l = LOP[ma_lop];
    var nhom = nhom_cua_lop(ma_lop);
    return !l.loi && l.hien && !l.dn.khong_truy_van && nhom && nhom.loai === 'nhiem_vu';
  });
}

/* Sap ket qua keo khung / ban kinh giong truy van diem: diem truoc, roi
   duong, roi vung (luu vuc rat rong, de cuoi); cung loai thi theo thu tu lop
   trong nhom; cung lop thi giu thu tu san co (ban kinh: gan truoc). */
function sap_xep_ket_qua_chon(ket_qua) {
  function uu_tien(r) {
    var hh = LOP[r.ma_lop].doi_tuong[r.chi_so].hinh_hoc;
    var loai = /Point/.test(hh.type) ? 1 : (/LineString/.test(hh.type) ? 2 : 3);
    var nhom = nhom_cua_lop(r.ma_lop);
    return loai * 100 + (nhom ? nhom.lop.indexOf(r.ma_lop) : 99);
  }
  return ket_qua
    .map(function (r, i) { return { r: r, k: uu_tien(r), i: i }; })
    .sort(function (a, b) { return a.k - b.k || a.i - b.i; })
    .map(function (x) { return x.r; });
}

/* --------------------------------------------------------------------------
   Chon va bo chon
   -------------------------------------------------------------------------- */
function chon_doi_tuong(danh_sach, nguon) {
  if (!danh_sach || danh_sach.length === 0) { bo_chon(); return; }

  CHON.danh_sach = danh_sach;
  CHON.nguon = nguon;
  ve_lop_chon();

  /* Bang chuyen sang lop cua doi tuong dau tien, giu thu tu chon */
  BANG.cot_sap_xep = null;
  dung_chon_lop_bang();
  doi_lop_bang(danh_sach[0].ma_lop);

  /* Ket qua loc thi danh sach ben phai trung STT cua bang */
  hien_chi_tiet(nguon === 'loc' ? danh_sach_tu_bang() : danh_sach, 0, nguon);

  /* Mo bang cac doi tuong chon. Tren dien thoai moi luc chi mot thanh: nhap
     chuot va tim kiem thi de thanh thong tin, cach chon khac mo thanh bang. */
  if (!la_dien_thoai() || (nguon !== 'nhap' && nguon !== 'tim')) mo_khu_bang();
}

function bo_chon() {
  CHON.danh_sach = [];
  CHON.nguon = null;
  ve_lop_chon();
  dong_chi_tiet();

  /* Bang tro ve liet ke toan bo lop; giu lop dang xem neu van thuoc nhiem vu */
  dung_chon_lop_bang();
  var o = document.getElementById('bang-chon-lop');
  var con = false;
  for (var i = 0; i < o.options.length; i++) {
    if (o.options[i].value === BANG.ma_lop) con = true;
  }
  doi_lop_bang(con ? BANG.ma_lop : (o.options[0] ? o.options[0].value : null));
}

/* Ve lai lop to mau cho moi doi tuong dang chon. Ve hai lan: vien trang day
   ben duoi, mau chon ben tren, de noi ro tren ca nen sang lan nen toi. */
function ve_lop_chon() {
  if (!ban_do.getPane('pane-chon')) {
    var pane = ban_do.createPane('pane-chon');
    pane.style.zIndex = 590;               /* tren moi lop chuyen de, duoi nhan */
    pane.style.pointerEvents = 'none';
  }
  if (nhom_chon) ban_do.removeLayer(nhom_chon);
  nhom_chon = L.layerGroup();

  CHON.danh_sach.forEach(function (r) {
    var dt = LOP[r.ma_lop].doi_tuong[r.chi_so];
    var hh = dt && dt.hinh_hoc;
    if (!hh) return;

    if (hh.type === 'Point') {
      var tam = [hh.coordinates[1], hh.coordinates[0]];
      L.circleMarker(tam, { pane: 'pane-chon', interactive: false, radius: 10,
        color: '#ffffff', weight: 5, fill: false }).addTo(nhom_chon);
      L.circleMarker(tam, { pane: 'pane-chon', interactive: false, radius: 10,
        color: MAU.chon, weight: 2.5, fillColor: MAU.chon, fillOpacity: 0.3 }).addTo(nhom_chon);
      return;
    }

    var la_vung = hh.type === 'Polygon' || hh.type === 'MultiPolygon';
    var day = la_vung ? 2.5 : Math.max(3, do_day_net(r.ma_lop, dt) + 1.5);
    var feature = { type: 'Feature', geometry: hh };
    L.geoJSON(feature, { pane: 'pane-chon', interactive: false,
      style: { color: '#ffffff', weight: day + 3, opacity: 0.9, fill: false } }).addTo(nhom_chon);
    L.geoJSON(feature, { pane: 'pane-chon', interactive: false,
      style: { color: MAU.chon, weight: day, opacity: 1,
               fill: la_vung, fillColor: MAU.chon, fillOpacity: 0.12 } }).addTo(nhom_chon);
  });

  nhom_chon.addTo(ban_do);
}

/* Do day net goc cua mot doi tuong duong, de net to mau day hon mot chut */
function do_day_net(ma_lop, dt) {
  var dn = LOP[ma_lop].dn;
  try {
    return dn.kieu_ve(dt.thuoc_tinh, lay_realtime(dt.thuoc_tinh[dn.khoa])).weight || 2;
  } catch (e) {
    return 2;
  }
}

/* --------------------------------------------------------------------------
   Cong cu keo khung chu nhat
   Bat qua bat_tat_cong_cu('chon_khung', ...) trong map.js. Trong luc bat thi
   khoa keo ban do, nhan giu chuot va keo de ve khung. Chi chay bang chuot:
   trinh duyet dien thoai khong phat mousemove khi keo ngon tay.
   -------------------------------------------------------------------------- */
var khung_bat_dau = null;
var hinh_khung = null;

function bat_dau_chon_khung() {
  khung_bat_dau = null;
  hinh_khung = null;
  nhom_ve_phu.clearLayers();
  ban_do.dragging.disable();
  ban_do.on('mousedown', xu_ly_khung_xuong);
  hien_mach_bao('Nhấn giữ chuột và kéo để vẽ khung chọn đối tượng.');
}

function huy_chon_khung() {
  ban_do.off('mousedown', xu_ly_khung_xuong);
  ban_do.off('mousemove', xu_ly_khung_di);
  ban_do.off('mouseup', xu_ly_khung_len);
  ban_do.dragging.enable();
  khung_bat_dau = null;
  hinh_khung = null;
}

function xu_ly_khung_xuong(e) {
  khung_bat_dau = e.latlng;
  ban_do.on('mousemove', xu_ly_khung_di);
  ban_do.on('mouseup', xu_ly_khung_len);
}

function xu_ly_khung_di(e) {
  var pv = L.latLngBounds(khung_bat_dau, e.latlng);
  if (hinh_khung) { hinh_khung.setBounds(pv); return; }
  hinh_khung = L.rectangle(pv, { color: MAU.chon, weight: 1.5, dashArray: '5 4',
                                 fillOpacity: 0.08, interactive: false }).addTo(nhom_ve_phu);
}

function xu_ly_khung_len(e) {
  var a = ban_do.latLngToContainerPoint(khung_bat_dau);
  var b = ban_do.latLngToContainerPoint(e.latlng);
  var pv = L.latLngBounds(khung_bat_dau, e.latlng);

  /* Ket thuc cong cu sau mot nhip: ngay sau mouseup trinh duyet con phat su
     kien click, neu cong_cu_dang_bat da la null thi click do se chay truy van
     diem va thay mat ket qua chon theo khung. */
  var id_nut = cong_cu_dang_bat && cong_cu_dang_bat.id_nut;
  huy_chon_khung();
  nhom_ve_phu.clearLayers();
  ban_do.getContainer().style.cursor = '';
  if (id_nut) document.getElementById(id_nut).classList.remove('dang-bat');
  setTimeout(function () { cong_cu_dang_bat = null; }, 0);

  /* Keo qua ngan thi coi nhu bam nham, khong chon gi */
  if (Math.abs(a.x - b.x) < 5 && Math.abs(a.y - b.y) < 5) return;
  chon_trong_khung(pv);
}

function chon_trong_khung(pv) {
  var ket_qua = [];
  cac_lop_chon_duoc().forEach(function (ma_lop) {
    LOP[ma_lop].doi_tuong.filter(dt_dang_hien).forEach(function (dt) {
      if (hinh_cham_khung(dt.hinh_hoc, pv)) ket_qua.push(tham_chieu_doi_tuong(dt));
    });
  });

  if (ket_qua.length === 0) {
    bo_chon();
    hien_mach_bao('Không có đối tượng nào thuộc các lớp đang bật trong khung.', 3000);
    return;
  }
  chon_doi_tuong(sap_xep_ket_qua_chon(ket_qua), 'khung');
  hien_mach_bao('Đã chọn ' + ket_qua.length + ' đối tượng trong khung.', 3000);
}

/* Hinh hoc co cham khung khong: co it nhat mot dinh nam trong khung, hoac
   (voi vung) tam khung nam trong vung. Doan song cat ngang khung ma khong co
   dinh nao ben trong thi bo qua; song suoi co dinh day nen hiem gap. */
function hinh_cham_khung(hh, pv) {
  if (!hh) return false;
  var dinh = [];
  thu_thap_toa_do(hh.coordinates, dinh);
  for (var i = 0; i < dinh.length; i++) {
    if (pv.contains([dinh[i][1], dinh[i][0]])) return true;
  }
  if (hh.type === 'Polygon' || hh.type === 'MultiPolygon') {
    var tam = pv.getCenter();
    return diem_trong_da_giac_dia_ly([tam.lng, tam.lat], cac_da_giac(hh));
  }
  return false;
}
