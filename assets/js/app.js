/* ==========================================================================
   app.js - Khoi dong ung dung va gan su kien cho giao dien
   ========================================================================== */

document.addEventListener('DOMContentLoaded', function () {
  khoi_phuc_giao_dien();

  /* Canh bao khi mo tep truc tiep bang duong dan file:// */
  if (location.protocol === 'file:') {
    canh_bao_mo_sai_cach();
    return;
  }

  /* Phai biet dang xem tinh nao truoc khi khoi tao ban do, vi tam ban do,
     pham vi va danh sach lop deu lay tu tep tham so cua tinh. */
  nap_tinh()
    .then(function () {
      khoi_tao_ban_do();
      gan_su_kien_giao_dien();
      /* Nap du lieu quan trac VA danh muc ky hieu truoc khi ve lop dau tien:
         mau ky hieu lay tu so do quan trac, con hinh ky hieu lay tu danh muc.
         Thieu danh muc thi ky_hieu.js tu thoai ve vong tron, nen nap_danh_muc
         khong bao gio nem loi ra ngoai. */
      return Promise.all([nap_realtime(), nap_danh_muc_ky_hieu()]);
    })
    .then(nap_tat_ca_lop)
    .then(function () {
      /* Thanh 5 nhiem vu kiem ke; chon nhiem vu ghi trong dia chi trang,
         mac dinh la nhiem vu dau tien (Số lượng nguồn) */
      dung_thanh_nhiem_vu();
      chon_nhiem_vu(nhiem_vu_tu_dia_chi());
      document.getElementById('man-cho').hidden = true;
      /* Tinh lai kich thuoc khung ban do truoc khi khop pham vi, neu khong
         Leaflet van dung kich thuoc luc trang moi dung xong va khop sai. */
      ban_do.invalidateSize();
      ve_toan_tinh();
      bat_lam_moi_dinh_ky();
      bao_cao_lop_loi();
    })
    .catch(function (e) {
      document.getElementById('man-cho').hidden = true;
      console.error('Không khởi động được ứng dụng:', e);
      hien_mach_bao('Không khởi động được: ' + e.message, 10000);
    });
});

/* --------------------------------------------------------------------------
   An/hien ba thanh tren dien thoai
   Man hinh hep (cung nguong 860px voi style.css) thi ban do chiem tron man
   hinh, ba thanh (lop du lieu, thong tin, bang thuoc tinh) truot de len ban do.
   Trang thai nam o lop dt-mo-<ten> tren <body>; moi luc chi mo mot thanh.
   -------------------------------------------------------------------------- */
var MQ_DIEN_THOAI = window.matchMedia ? window.matchMedia('(max-width: 860px)') : null;
var CAC_THANH_DT = ['trai', 'phai', 'bang'];

function la_dien_thoai() {
  return !!MQ_DIEN_THOAI && MQ_DIEN_THOAI.matches;
}

/* Mo dung mot thanh, dong cac thanh con lai. Truyen null de dong het. */
function dat_thanh_dt(ten) {
  CAC_THANH_DT.forEach(function (t) {
    document.body.classList.toggle('dt-mo-' + t, t === ten);
  });

  var cac_nut = document.querySelectorAll('.nut-dt__nut');
  for (var i = 0; i < cac_nut.length; i++) {
    cac_nut[i].classList.toggle('dang-bat', cac_nut[i].dataset.thanh === ten);
  }

  /* table.js xet lop "mo" cua khu bang, nen giu lop do dong bo voi thanh */
  var khu = document.getElementById('khu-bang');
  khu.classList.toggle('mo', ten === 'bang');
  document.getElementById('mo-bang')
    .setAttribute('aria-expanded', ten === 'bang' ? 'true' : 'false');
}

/* Bam lai nut cua thanh dang mo thi dong thanh do */
function bat_tat_thanh_dt(ten) {
  var dang_mo = document.body.classList.contains('dt-mo-' + ten);
  dat_thanh_dt(dang_mo ? null : ten);
}

/* --------------------------------------------------------------------------
   Gan su kien cho toan bo giao dien
   -------------------------------------------------------------------------- */
function gan_su_kien_giao_dien() {

  /* ----- Thu gon hai bang hai ben ----- */
  document.getElementById('thu-gon-trai').addEventListener('click', function () {
    if (la_dien_thoai()) { dat_thanh_dt(null); return; }
    var than = document.querySelector('.than-trang');
    than.classList.toggle('thu-trai');
    this.innerHTML = than.classList.contains('thu-trai') ? '&#10095;' : '&#10094;';
    setTimeout(function () { ban_do.invalidateSize(); }, 220);
  });

  document.getElementById('thu-gon-phai').addEventListener('click', function () {
    if (la_dien_thoai()) { dat_thanh_dt(null); return; }
    var than = document.querySelector('.than-trang');
    than.classList.toggle('thu-phai');
    this.innerHTML = than.classList.contains('thu-phai') ? '&#10094;' : '&#10095;';
    setTimeout(function () { ban_do.invalidateSize(); }, 220);
  });

  /* ----- Ba nut an/hien thanh ben tren dien thoai ----- */
  var cac_nut_dt = document.querySelectorAll('.nut-dt__nut');
  for (var k = 0; k < cac_nut_dt.length; k++) {
    cac_nut_dt[k].addEventListener('click', function () {
      bat_tat_thanh_dt(this.dataset.thanh);
    });
  }

  /* ----- Tim kiem va loc -----
     Bam Loc: bang liet ke ket qua, ben phai hien doi tuong STT 1.
     Doi loai doi tuong (o loc hoac o dau bang): ve lai, chua chon gi. */
  document.getElementById('ap-dung-loc').addEventListener('click', function () {
    ap_dung_loc(true);
  });
  document.getElementById('xoa-loc').addEventListener('click', xoa_loc);
  document.getElementById('loc-tu-khoa').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') ap_dung_loc(true);
  });
  document.getElementById('loc-loai').addEventListener('change', function () {
    document.getElementById('ket-qua-loc').textContent = '';
    BANG.ma_lop = this.value;
    bo_chon();
  });

  /* ----- Bang ket qua ----- */
  document.getElementById('bang-chon-lop').addEventListener('change', function () {
    doi_lop_bang(this.value);
  });
  document.getElementById('to-map').addEventListener('click', phong_toi_ket_qua);
  document.getElementById('bo-chon').addEventListener('click', function () {
    document.getElementById('ket-qua-loc').textContent = '';
    bo_chon();
  });

  /* ----- Danh sach tha xuong: doi tuong trung diem nhap, ket qua loc
     hoac cac dong cua bang ----- */
  document.getElementById('danh-sach-trung').addEventListener('change', function () {
    hien_chi_tiet(KET_QUA_TRUNG, Number(this.value), NGUON_CHI_TIET);
  });

  /* ----- Cong cu tren ban do ----- */
  document.getElementById('cc-toan-tinh').addEventListener('click', ve_toan_tinh);

  document.getElementById('cc-do-khoang-cach').addEventListener('click', function () {
    bat_tat_cong_cu('do_khoang_cach', 'cc-do-khoang-cach');
  });

  document.getElementById('cc-chon-ban-kinh').addEventListener('click', function () {
    bat_tat_cong_cu('chon_ban_kinh', 'cc-chon-ban-kinh');
  });

  document.getElementById('cc-chon-khung').addEventListener('click', function () {
    bat_tat_cong_cu('chon_khung', 'cc-chon-khung');
  });

  document.getElementById('cc-toa-do').addEventListener('click', function () {
    bat_tat_cong_cu('toa_do', 'cc-toa-do');
  });

  /* Nhan Esc de huy cong cu dang dung */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!document.getElementById('hop-thoai').hidden) { dong_hop_thoai(); return; }
    if (cong_cu_dang_bat) {
      document.getElementById(cong_cu_dang_bat.id_nut).classList.remove('dang-bat');
      huy_cong_cu();
      return;
    }
    if (la_dien_thoai()) dat_thanh_dt(null);
  });

  /* ----- Bang thuoc tinh ----- */
  document.getElementById('mo-bang').addEventListener('click', function () {
    /* Tren dien thoai nut nay dong ca thanh bang, vi thanh da che ba nut noi */
    if (la_dien_thoai()) { dat_thanh_dt(null); return; }
    var khu = document.getElementById('khu-bang');
    khu.classList.toggle('mo');
    this.setAttribute('aria-expanded', khu.classList.contains('mo') ? 'true' : 'false');
    setTimeout(function () { ban_do.invalidateSize(); }, 220);
  });

  document.getElementById('xuat-csv').addEventListener('click', xuat_bang_csv);
  document.getElementById('xuat-geojson').addEventListener('click', xuat_bang_geojson);

  /* ----- Tim kiem ----- */
  var o_tim = document.getElementById('o-tim-kiem');
  var o_kq = document.getElementById('ket-qua-tim');

  o_tim.addEventListener('input', function () {
    var kq = tim_kiem(o_tim.value);
    if (o_tim.value.trim().length < 2) { o_kq.hidden = true; return; }

    o_kq.innerHTML = '';
    if (kq.length === 0) {
      o_kq.innerHTML = '<li class="khong-co">Không tìm thấy đối tượng phù hợp</li>';
    } else {
      kq.forEach(function (m) {
        var li = document.createElement('li');
        li.innerHTML = m.ten + '<small>' + m.ten_lop
                     + (m.ma ? ' &middot; ' + m.ma : '') + '</small>';
        li.addEventListener('click', function () {
          o_kq.hidden = true;
          o_tim.value = '';
          di_den_doi_tuong(m.ma_lop, m.chi_so);
        });
        o_kq.appendChild(li);
      });
    }
    o_kq.hidden = false;
  });

  /* An ket qua tim khi nhap ra ngoai */
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.o-tim-kiem')) o_kq.hidden = true;
  });

  /* ----- Menu dieu huong ----- */
  var cac_muc = document.querySelectorAll('.dau-trang__menu a');
  for (var i = 0; i < cac_muc.length; i++) {
    cac_muc[i].addEventListener('click', function (e) {
      /* Muc nao tro den mot trang that thi de trinh duyet chuyen trang */
      var dich = this.getAttribute('href');
      if (dich && dich !== '#') return;

      e.preventDefault();
      var trang = this.dataset.trang;
      if (trang === 'canh-bao') mo_hop_canh_bao();
      else if (trang === 'huong-dan') mo_hop_huong_dan();
      /* Muc "Bản đồ" khong mo hop thoai, chi dong hop dang mo */
      else dong_hop_thoai();
    });
  }

  /* ----- Doi nen sang / toi ----- */
  document.getElementById('nut-giao-dien').addEventListener('click', doi_giao_dien);

  /* ----- Hop thoai ----- */
  document.getElementById('dong-hop-thoai').addEventListener('click', dong_hop_thoai);
  document.getElementById('lop-mo').addEventListener('click', dong_hop_thoai);

  /* ----- Hien nhan va lop nen theo muc zoom ----- */
  ban_do.on('zoomend', cap_nhat_hien_nhan);
  /* Song suoi an/hien theo cap khi doi muc zoom */
  ban_do.on('zoomend', cap_nhat_lop_theo_zoom);
  ban_do.on('zoomend', cap_nhat_nen_theo_zoom);
}

/* mo_hop_thoai() va dong_hop_thoai() da chuyen sang assets/js/dung_chung.js,
   vi pages/quan-trac.html cung dung chung the hop thoai do ma khong nap duoc
   tep nay. Khong dinh nghia lai o day. */

/* Thong ke tong hop nay nam o trang rieng pages/thong-ke.html,
   xem assets/js/thong-ke.js. */

/* --------------------------------------------------------------------------
   Hop thoai huong dan su dung
   -------------------------------------------------------------------------- */
function mo_hop_huong_dan() {
  var html = '<div class="doan-huong-dan">'

    + '<h3>Năm nhiệm vụ kiểm kê</h3>'
    + '<p>Thanh nút dưới tiêu đề chia dữ liệu kiểm kê nguồn nước mặt thành năm nhóm: '
    + '<em>Số lượng nguồn</em> (sông suối, lưu vực, ao hồ), <em>Lượng dòng chảy</em>, '
    + '<em>Chất lượng nước</em> (WQI), <em>KTSDNM</em> (khai thác, sử dụng nước mặt) '
    + 'và <em>Xả thải</em>. Chọn một nút thì bản đồ, cây lớp, bộ lọc và bảng chỉ còn '
    + 'các lớp của nhóm đó. Lớp nền hành chính luôn giữ nguyên.</p>'

    + '<h3>Truy vấn bằng nhấp chuột</h3>'
    + '<ol>'
    + '<li>Nhấp vào một đối tượng trên bản đồ, thông tin hiện ở cửa sổ bên phải.</li>'
    + '<li>Nếu điểm nhấp trúng nhiều đối tượng, cửa sổ hiện một danh sách thả xuống '
    + 'liệt kê tất cả. Chọn mục nào thì xem thuộc tính của mục đó.</li>'
    + '<li>Bật/tắt từng lớp bằng ô đánh dấu trong khối <em>Lớp dữ liệu</em> bên trái.</li>'
    + '</ol>'

    + '<h3>Tìm kiếm và lọc</h3>'
    + '<ol>'
    + '<li>Chọn <em>Loại đối tượng</em>, rồi nhập một phần tên, chọn xã/phường hoặc '
    + 'lưu vực. Bỏ trống ô nào thì ô đó không lọc.</li>'
    + '<li>Bấm <em>Lọc</em>: bảng dưới bản đồ liệt kê các đối tượng thỏa điều kiện, '
    + 'mỗi dòng một đối tượng, mỗi cột một trường thông tin. Cửa sổ bên phải hiện '
    + 'đối tượng số thứ tự 1 kèm danh sách toàn bộ kết quả.</li>'
    + '<li>Bấm một dòng của bảng để xem chi tiết đối tượng đó ở cửa sổ bên phải.</li>'
    + '<li>Bấm <em>To map</em> ở góc phải bảng để bản đồ phóng vừa khít mọi đối tượng '
    + 'đang có trong bảng.</li>'
    + '</ol>'
    + '<p class="ghi-chu-nho">Xã/phường của mỗi đối tượng được xác định theo ranh '
    + 'giới 65 xã, phường, đặc khu sau sáp nhập. Trường "Xã, phường" trong dữ liệu '
    + 'gốc có thể vẫn ghi tên đơn vị cũ.</p>'

    + '<h3>Xuất dữ liệu</h3>'
    + '<ul>'
    + '<li>Nhấp vào tiêu đề cột để sắp xếp.</li>'
    + '<li><em>Xuất CSV</em> xuất các đối tượng đang có trong bảng, theo đúng bộ lọc '
    + 'và thứ tự đang hiển thị. Tệp có BOM UTF-8 nên Excel đọc đúng tiếng Việt.</li>'
    + '<li><em>Xuất GeoJSON</em> giữ nguyên hình học, mở được ngay trong QGIS.</li>'
    + '</ul>'

    + '<h3>Chọn đối tượng</h3>'
    + '<p>Đối tượng được chọn đổi sang màu hồng tím trên bản đồ, bảng dưới bản đồ '
    + 'chỉ liệt kê các đối tượng được chọn (mỗi lúc một lớp, đổi lớp ở ô đầu bảng). '
    + 'Có bốn cách chọn: bấm <em>Lọc</em>, nhấp chuột vào bản đồ, kéo khung và chọn '
    + 'theo bán kính. Bấm <em>Bỏ chọn</em> để bảng trở về liệt kê toàn bộ lớp.</p>'

    + '<h3>Sông suối theo cấp</h3>'
    + '<p>Sông cấp I nét xanh đậm và dày nhất, cấp II, III, IV mảnh và nhạt dần. '
    + 'Nhìn tổng quan cả tỉnh chỉ hiện sông chính, phóng to dần sẽ hiện thêm sông nhánh.</p>'

    + '<h3>Công cụ trên bản đồ</h3>'
    + '<ul>'
    + '<li><strong>Kéo khung</strong>: nhấn giữ chuột và kéo một khung chữ nhật, mọi '
    + 'đối tượng thuộc lớp đang bật nằm trong khung được chọn.</li>'
    + '<li><strong>Chọn theo bán kính</strong>: nhấp đặt tâm, nhấp lần hai để chốt '
    + 'bán kính. Mọi đối tượng thuộc lớp đang bật trong vòng tròn được chọn.</li>'
    + '<li><strong>Đo khoảng cách</strong>: nhấp lần lượt các điểm, nhấp đúp để kết thúc.</li>'
    + '<li><strong>Xem toạ độ</strong>: nhấp vào bản đồ để lấy toạ độ WGS84 của điểm đó.</li>'
    + '<li>Nhấn <code>Esc</code> để huỷ công cụ đang dùng.</li>'
    + '</ul>'

    + '</div>';

  mo_hop_thoai('Hướng dẫn sử dụng', html);
}

/* --------------------------------------------------------------------------
   Nen sang / toi
   -------------------------------------------------------------------------- */
function doi_giao_dien() {
  var hien_tai = document.documentElement.getAttribute('data-giao-dien');
  var moi;
  if (hien_tai === 'toi') moi = 'sang';
  else if (hien_tai === 'sang') moi = 'toi';
  else {
    /* Chua chon lan nao: dao nguoc so voi thiet dat cua he dieu hanh */
    var he_toi = window.matchMedia('(prefers-color-scheme: dark)').matches;
    moi = he_toi ? 'sang' : 'toi';
  }

  document.documentElement.setAttribute('data-giao-dien', moi);
  try { localStorage.setItem('giao_dien', moi); } catch (e) { /* bo qua */ }

  /* Doi ban do nen cho khop voi nen giao dien, nhung chi khi dang dung nen
     sang hoac nen toi. Nguoi dung dang xem anh ve tinh, duong pho hay nen dia
     phuong thi giu nguyen, doi giao dien khong duoc keo ho ve nen khac. */
  if (ma_nen_dang_dung === 'sang' || ma_nen_dang_dung === 'toi') {
    dat_lop_nen(moi === 'toi' ? 'toi' : 'sang');
  }

  /* Ve lai bieu do de doi mau chu va luoi */
  if (KET_QUA_TRUNG.length > 0) {
    var chon = KET_QUA_TRUNG[Number(document.getElementById('danh-sach-trung').value) || 0];
    if (chon) {
      var l = LOP[chon.ma_lop];
      ve_bieu_do_realtime(l.doi_tuong[chon.chi_so].thuoc_tinh[l.dn.khoa]);
    }
  }
}

function khoi_phuc_giao_dien() {
  try {
    var da_luu = localStorage.getItem('giao_dien');
    if (da_luu) document.documentElement.setAttribute('data-giao-dien', da_luu);
  } catch (e) { /* trinh duyet chan localStorage, bo qua */ }
}

/* --------------------------------------------------------------------------
   Thong bao khi co lop khong nap duoc
   -------------------------------------------------------------------------- */
function bao_cao_lop_loi() {
  var cac_loi = Object.keys(LOP).filter(function (ma) { return LOP[ma].loi; });
  if (cac_loi.length === 0) return;

  var ten = cac_loi.map(function (ma) { return CAU_HINH.lop[ma].ten; }).join(', ');
  hien_mach_bao('Chưa nạp được lớp: ' + ten
              + '. Xem hướng dẫn tạo dữ liệu trong README.', 8000);
}

/* --------------------------------------------------------------------------
   Canh bao khi mo bang duong dan file://
   Trinh duyet chan fetch() tren giao thuc file nen khong nap duoc GeoJSON.
   -------------------------------------------------------------------------- */
function canh_bao_mo_sai_cach() {
  document.getElementById('man-cho').hidden = true;
  document.querySelector('.khu-ban-do').innerHTML =
      '<div style="display:grid;place-content:center;height:100%;padding:28px;'
    + 'text-align:center;max-width:620px;margin:0 auto">'
    + '<h2 style="margin-bottom:10px;font-size:16px">Cần chạy qua máy chủ web</h2>'
    + '<p style="font-size:13px;line-height:1.7;color:var(--chu-mo)">'
    + 'Trang đang được mở trực tiếp từ ổ đĩa (<code>file://</code>). '
    + 'Trình duyệt chặn việc đọc tệp GeoJSON theo cách này, nên bản đồ không nạp được '
    + 'dữ liệu.</p>'
    + '<p style="font-size:13px;line-height:1.7;color:var(--chu-mo);margin-top:12px">'
    + 'Mở terminal tại thư mục dự án và chạy:</p>'
    + '<pre style="margin:10px 0;padding:11px 14px;background:var(--nen-chim);'
    + 'border:1px solid var(--vien);border-radius:6px;font-size:13px;text-align:left">'
    + 'python -m http.server 8000</pre>'
    + '<p style="font-size:13px;color:var(--chu-mo)">Rồi mở '
    + '<strong>http://localhost:8000</strong>. '
    + 'Khi đưa lên GitHub Pages thì không cần bước này.</p>'
    + '</div>';
}
