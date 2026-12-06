# -*- coding: utf-8 -*-
"""
Buoc 2/3: quay thao tac tren trang WebGIS bang Playwright + Chrome co san.

Can chay truoc:
    python scripts/chay_web.py                 (trang web, cong 8000)
    cd backend && <tainguyennuoc>\\python.exe main.py   (backend QTQG, cong 8001)
    cong_cu/video/01_tao_giong.py              (sinh ra/thoi_luong.json)

Dau ra (trong cong_cu/video/ra/):
    khung_hinh/*.jpg   tung khung hinh, kem moc thoi gian
    khung_hinh.json    danh sach [ten tep, thoi diem]
    moc.json           thoi diem bat dau tung canh (cung dong ho voi khung hinh)

VI SAO KHONG DUNG record_video CUA PLAYWRIGHT: bo ghi do nen VP8 o khoang
1 Mbit/s nen chu va duong net ban do bi nhoe. O day lay khung hinh JPEG chat
luong cao qua CDP Page.startScreencast, buoc 3 moi ghep thanh video.

Con tro chuot va phu de VE NGAY TRONG TRANG (lop phu HTML), vi video quay tu
trinh duyet khong co con tro that, va ve chu trong trinh duyet thi dung font
tieng Viet cua trang, khong phu thuoc font cua ffmpeg.

Chay: D:\\Anaconda_Data\\envs\\video\\python.exe cong_cu/video/02_quay.py
"""

import asyncio
import base64
import json
import os
import shutil
import time

from playwright.async_api import async_playwright

THU_MUC = os.path.dirname(os.path.abspath(__file__))
THU_MUC_RA = os.path.join(THU_MUC, "ra")
THU_MUC_KHUNG = os.path.join(THU_MUC_RA, "khung_hinh")
GOC_WEB = "http://localhost:8000/"
GOC_API = "http://localhost:8001"
RONG, CAO = 1920, 1080
DEM_CUOI_CANH = 0.7          # giay nghi sau loi moi canh

# ---------------------------------------------------------------------------
# Lop phu: con tro, gon khi nhap, phu de, the tieu de. Chen vao moi trang.
# ---------------------------------------------------------------------------
LOP_PHU = r"""
(function () {
  function dung() {
    if (document.getElementById('__vd_tro')) return;
    var css = document.createElement('style');
    css.textContent = ''
      + '#__vd_tro{position:fixed;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;'
      + 'border-radius:50%;background:rgba(255,255,255,.85);border:3px solid #e11d48;'
      + 'box-shadow:0 0 0 2px rgba(0,0,0,.35);z-index:2147483646;pointer-events:none;'
      + 'transition:transform .12s}'
      + '#__vd_tro.nhan{transform:scale(.7)}'
      + '.__vd_gon{position:fixed;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;'
      + 'border:3px solid #e11d48;z-index:2147483645;pointer-events:none;'
      + 'animation:__vd_gon .6s ease-out forwards}'
      + '@keyframes __vd_gon{to{transform:scale(4.5);opacity:0}}'
      + '#__vd_pd{position:fixed;left:50%;bottom:58px;transform:translateX(-50%);max-width:1500px;'
      + 'padding:12px 28px;background:rgba(10,20,30,.80);color:#fff;border-radius:10px;'
      + 'font:500 34px/1.35 "Be Vietnam Pro",Arial,sans-serif;text-align:center;'
      + 'z-index:2147483644;pointer-events:none;opacity:0;transition:opacity .25s}'
      + '#__vd_the{position:fixed;inset:0;z-index:2147483643;pointer-events:none;'
      + 'display:flex;flex-direction:column;align-items:center;justify-content:center;'
      + 'background:linear-gradient(135deg,#0b4f63,#0e7490 55%,#155e75);color:#fff;'
      + 'font-family:"Be Vietnam Pro",Arial,sans-serif;text-align:center;'
      + 'opacity:0;transition:opacity .8s}'
      + '#__vd_the h1{font-size:64px;margin:0 0 18px;font-weight:700}'
      + '#__vd_the h2{font-size:36px;margin:0 0 40px;font-weight:500;opacity:.92}'
      + '#__vd_the p{font-size:28px;margin:6px;opacity:.85}';
    document.head.appendChild(css);

    var tro = document.createElement('div'); tro.id = '__vd_tro';
    tro.style.transform = 'translate(-100px,-100px)';
    var pd = document.createElement('div'); pd.id = '__vd_pd';
    var the = document.createElement('div'); the.id = '__vd_the';
    document.body.appendChild(the);
    document.body.appendChild(pd);
    document.body.appendChild(tro);

    var x = window.__vd_x || -100, y = window.__vd_y || -100;
    tro.style.left = x + 'px'; tro.style.top = y + 'px'; tro.style.transform = '';
    document.addEventListener('mousemove', function (e) {
      tro.style.left = e.clientX + 'px'; tro.style.top = e.clientY + 'px';
    }, true);
    document.addEventListener('mousedown', function (e) {
      tro.classList.add('nhan');
      var g = document.createElement('div'); g.className = '__vd_gon';
      g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px';
      document.body.appendChild(g);
      setTimeout(function () { g.remove(); }, 700);
    }, true);
    document.addEventListener('mouseup', function () { tro.classList.remove('nhan'); }, true);
  }
  window.__vd_phu_de = function (chu) {
    dung();
    var pd = document.getElementById('__vd_pd');
    if (chu) { pd.textContent = chu; pd.style.opacity = 1; } else { pd.style.opacity = 0; }
  };
  window.__vd_the = function (html) {
    dung();
    var the = document.getElementById('__vd_the');
    if (html) { the.innerHTML = html; the.style.opacity = 1; } else { the.style.opacity = 0; }
  };
  window.__vd_dat_tro = function (x, y) {
    dung();
    var tro = document.getElementById('__vd_tro');
    tro.style.left = x + 'px'; tro.style.top = y + 'px';
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', dung);
  else dung();
})();
"""

THE_MO_DAU = """
<h1>HỆ THỐNG WEBGIS TÀI NGUYÊN NƯỚC</h1>
<h2>Tỉnh Khánh Hòa (sau hợp nhất với Ninh Thuận, hiệu lực 01/07/2025)</h2>
<p>Kiểm kê nguồn nước mặt · Khai thác, xả thải · Quan trắc · Sức chịu tải</p>
<p>Báo cáo trước Hội đồng nghiệm thu</p>
"""

THE_KET = """
<h1>XIN TRÂN TRỌNG CẢM ƠN</h1>
<h2>Hệ thống WebGIS Tài nguyên nước tỉnh Khánh Hòa</h2>
<p>thuongdat.github.io/TainguyennuocKhanhHoa</p>
"""


# ---------------------------------------------------------------------------
# Thao tac chuot co the nhin thay
# ---------------------------------------------------------------------------
class May:
    """Gom trang Playwright va vi tri con tro hien tai."""

    def __init__(self, trang):
        self.p = trang
        self.x, self.y = RONG / 2, CAO / 2

    async def den(self, x, y, buoc=28):
        await self.p.mouse.move(x, y, steps=buoc)
        self.x, self.y = x, y

    async def tam(self, chon):
        """Tam cua phan tu (cuon vao tam nhin neu can)."""
        pt = self.p.locator(chon).first
        await pt.scroll_into_view_if_needed()
        h = await pt.bounding_box()
        return h["x"] + h["width"] / 2, h["y"] + h["height"] / 2

    async def nhap(self, chon, nghi=0.5):
        x, y = await self.tam(chon)
        await self.den(x, y)
        await asyncio.sleep(0.15)
        await self.p.mouse.click(x, y)
        await asyncio.sleep(nghi)

    async def nhap_xy(self, x, y, nghi=0.5):
        await self.den(x, y)
        await asyncio.sleep(0.15)
        await self.p.mouse.click(x, y)
        await asyncio.sleep(nghi)

    async def chon(self, chon, gia_tri=None, nhan=None, nghi=0.8):
        """O chon (select): tro toi, 'nhan' (hieu ung) roi dat gia tri.

        Khong mo hop tha cua he dieu hanh vi no khong hien trong khung hinh."""
        x, y = await self.tam(chon)
        await self.den(x, y)
        await self.p.mouse.down()
        await self.p.mouse.up()
        await self.p.keyboard.press("Escape")
        if nhan is not None:
            await self.p.select_option(chon, label=nhan)
        else:
            await self.p.select_option(chon, value=gia_tri)
        await asyncio.sleep(nghi)

    async def go(self, chon, chu):
        await self.nhap(chon, nghi=0.2)
        await self.p.keyboard.type(chu, delay=90)

    async def cuon(self, x, y, tong, lan=10, nghi=0.12):
        await self.den(x, y, buoc=12)
        for _ in range(lan):
            await self.p.mouse.wheel(0, tong / lan)
            await asyncio.sleep(nghi)

    async def diem_ban_do(self, lat, lng):
        """Toa do man hinh cua mot diem tren ban do Leaflet chinh."""
        return await self.p.evaluate("""([la, lo]) => {
            var p = ban_do.latLngToContainerPoint([la, lo]);
            var h = ban_do.getContainer().getBoundingClientRect();
            return [h.left + p.x, h.top + p.y];
        }""", [lat, lng])

    async def bat_lop(self, ma_lop, bat=True):
        """Bat/tat lop bang cach nhap that vao o kiem trong cay lop."""
        dang = await self.p.is_checked("#chon-" + ma_lop)
        if dang != bat:
            await self.nhap("#chon-" + ma_lop, nghi=0.45)


def lam_nong_backend():
    """Goi truoc cac endpoint cua backend QTQG.

    Lan ket noi dau toi CSDL QTQG mat ~10 s, co khi tra 503. Goi truoc de bo
    nho dem cua backend da co du lieu, canh Quan trac khong phai cho. Nen chay
    backend voi CACHE_GIAY du dai (vd. 900) de bo dem con hieu luc toi canh 9.
    """
    import urllib.request
    for duong in ["/api/suc-khoe", "/api/quan-trac/tram.geojson",
                  "/api/quan-trac/so-do"]:
        for lan in range(4):
            try:
                with urllib.request.urlopen(GOC_API + duong, timeout=60) as r:
                    r.read()
                break
            except Exception as loi:
                print("  làm nóng {} lần {}: {}".format(duong, lan + 1, loi))
                time.sleep(3)


async def bat_nhanh(p, cac_lop, bat):
    """Bat/tat nhieu lop cung luc (khong ve chuot), dung khi chuyen canh."""
    await p.evaluate("""([ds, bat]) => ds.forEach(function (ma) {
        var o = document.getElementById('chon-' + ma);
        if (o && o.checked !== bat) o.click(); })""", [cac_lop, bat])


async def cho_trang_ban_do(p):
    await p.wait_for_function(
        "typeof LOP !== 'undefined' && document.getElementById('man-cho') "
        "&& getComputedStyle(document.getElementById('man-cho')).display === 'none' "
        "|| (document.getElementById('man-cho') && document.getElementById('man-cho').hidden)",
        timeout=60000)
    await asyncio.sleep(1.0)


# ---------------------------------------------------------------------------
# Tung canh. Moi ham nhan May; thoi luong canh do loi quyet dinh.
# ---------------------------------------------------------------------------
LOP_TAT_LUC_DAU = ["luu_vuc", "mat_nuoc", "song_suoi", "ho_chua", "ao_ho",
                   "ao_ho_khong_san_lap", "khai_thac", "xa_thai", "doan_song",
                   "quan_trac", "quan_trac_dia_phuong", "quan_trac_ndd",
                   "luu_luong", "vet_lu", "sat_lo", "vung_han_che_kt"]


async def canh_01_mo_dau(m, tl):
    # The tieu de da hien tu truoc; giu ~60% thoi luong roi mo ra ban do
    await asyncio.sleep(tl * 0.62)
    await m.p.evaluate("__vd_the(null)")
    await asyncio.sleep(0.9)
    await m.den(RONG * 0.55, CAO * 0.5, buoc=40)


async def canh_02_ban_do_nen(m, tl):
    await m.den(960, 160, buoc=30)          # luot qua dau trang
    await asyncio.sleep(0.6)
    # Khong dung nen Duong pho (OpenStreetMap): may nay khong phan giai duoc
    # tile.openstreetmap.org nen nen do hien trang
    for nen in ["dia_hinh", "sang", "dia_phuong"]:
        await m.nhap('#danh-sach-nen .the-nen[data-nen="%s"]' % nen, nghi=1.6)
    await asyncio.sleep(1.2)
    x, y = await m.diem_ban_do(12.25, 109.19)          # Nha Trang
    await m.cuon(x, y, -900, lan=6, nghi=0.25)
    await asyncio.sleep(1.4)
    await m.nhap("#cc-toan-tinh", nghi=1.2)
    await m.nhap('#danh-sach-nen .the-nen[data-nen="ve_tinh"]', nghi=0.8)


async def canh_03_lop_du_lieu(m, tl):
    for ma in ["luu_vuc", "song_suoi", "ao_ho_khong_san_lap", "khai_thac",
               "xa_thai", "quan_trac_dia_phuong", "vet_lu", "sat_lo",
               "vung_han_che_kt"]:
        await m.bat_lop(ma)
        await asyncio.sleep(0.5)
    # Cuon thanh trai xuong phan chu giai
    x, y = await m.tam("#cay-lop")
    await m.cuon(x, y, 1600, lan=8, nghi=0.2)
    await asyncio.sleep(1.5)
    await m.cuon(x, y, -2400, lan=6, nghi=0.1)


async def canh_04_truy_van(m, tl):
    # Bay toi Ninh Tho, noi vung han che (2 tang), luu vuc, xa chong nhau
    diem = await m.p.evaluate("""() => {
        var d = LOP.vung_han_che_kt.doi_tuong.find(function (x) {
            return x.thuoc_tinh.ma === 'HCKT-002'; });
        var c = d.hinh.getBounds().getCenter(); return [c.lat, c.lng];
    }""")
    await m.p.evaluate("([a, b]) => { ban_do.flyTo([a, b], 13, {duration: 2.2}); }", diem)
    await asyncio.sleep(3.0)
    x, y = await m.diem_ban_do(*diem)
    await m.nhap_xy(x, y, nghi=1.6)
    # Chon muc "Vung han che..." trong danh sach tha xuong
    nhan = await m.p.evaluate("""() => {
        var o = Array.from(document.querySelectorAll('#danh-sach-trung option'));
        var t = o.find(function (x) { return /hạn chế/i.test(x.textContent); }) || o[1] || o[0];
        return t ? t.textContent : null;
    }""")
    if nhan:
        await m.chon("#danh-sach-trung", nhan=nhan, nghi=1.2)
    x, y = await m.tam("#chi-tiet-doi-tuong")
    await m.den(x, y - 80, buoc=30)
    await m.cuon(x, y - 80, 500, lan=5, nghi=0.3)


async def canh_05_tim_loc_bang(m, tl):
    await m.go("#o-tim-kiem", "Hồ Hoa Sơn")
    await asyncio.sleep(0.6)
    await m.nhap("#ket-qua-tim li", nghi=1.4)
    await m.chon("#loc-luu-vuc", gia_tri="LV02", nghi=0.2)
    await m.nhap("#ap-dung-loc", nghi=0.6)
    await m.nhap("#mo-bang", nghi=0.5)
    await m.chon("#bang-chon-lop", gia_tri="ao_ho_khong_san_lap", nghi=0.8)
    x, y = await m.tam("#xuat-csv")
    await m.den(x, y)
    await asyncio.sleep(1.0)
    x, y = await m.tam("#xuat-geojson")
    await m.den(x, y, buoc=15)


async def canh_06_suc_chiu_tai(m, tl):
    # Don ban do nhanh de loi va hinh di cung nhau
    await bat_nhanh(m.p, ["ao_ho_khong_san_lap", "quan_trac_dia_phuong", "vet_lu",
                          "sat_lo", "vung_han_che_kt", "khai_thac", "xa_thai"], False)
    await m.nhap("#mo-bang", nghi=0.3)          # dong bang
    await m.nhap("#xoa-loc", nghi=0.3)
    await m.nhap("#cc-toan-tinh", nghi=0.6)
    await m.bat_lop("doan_song")
    await asyncio.sleep(3.0)
    await m.nhap('.dau-trang__menu a[data-trang="canh-bao"]', nghi=1.0)
    x, y = await m.tam("#hop-thoai-than")
    await m.cuon(x, y, 600, lan=6, nghi=0.35)
    await asyncio.sleep(max(0.5, tl - 13))
    await m.nhap("#dong-hop-thoai", nghi=0.4)


async def canh_07_du_lieu_that(m, tl):
    await bat_nhanh(m.p, ["doan_song"], False)
    await bat_nhanh(m.p, ["song_suoi", "khai_thac", "xa_thai"], True)
    await asyncio.sleep(1.8)
    await bat_nhanh(m.p, ["ao_ho_khong_san_lap", "quan_trac_dia_phuong",
                          "vet_lu", "sat_lo"], True)
    await asyncio.sleep(1.5)
    await m.bat_lop("vung_han_che_kt")
    await asyncio.sleep(0.8)
    # Phong vao vung Phan Rang, noi tap trung vung han che khai thac
    await m.p.evaluate("() => { ban_do.flyTo([11.55, 108.98], 11.5, {duration: 2.4}); }")
    await asyncio.sleep(3.2)
    x, y = await m.diem_ban_do(11.585, 108.985)
    await m.den(x, y, buoc=35)


async def canh_08_thong_ke(m, tl):
    await m.nhap('.dau-trang__menu a[data-trang="thong-ke"]', nghi=0.2)
    await m.p.wait_for_load_state("networkidle")
    await asyncio.sleep(1.2)
    await m.cuon(960, 600, 2600, lan=14, nghi=0.18)
    await asyncio.sleep(0.8)
    await m.cuon(960, 600, 3200, lan=14, nghi=0.18)


async def canh_09_quan_trac(m, tl):
    await m.p.evaluate("window.scrollTo({top: 0, behavior: 'smooth'})")
    await asyncio.sleep(0.6)
    await m.nhap('.dau-trang__menu a[href="quan-trac.html"]', nghi=0.2)
    await m.p.wait_for_selector("#noi-dung-qt:not([hidden])", timeout=60000)
    await asyncio.sleep(1.5)
    x, y = await m.tam("#ban-do-qt")
    await m.den(x, y, buoc=30)
    await asyncio.sleep(1.0)
    ma_tram = await m.p.evaluate("""() => {
        var o = Array.from(document.querySelectorAll('#chon-tram option'));
        var t = o.find(function (x) { return /QT1-KH/.test(x.textContent); })
             || o.find(function (x) { return /QT/.test(x.textContent); });
        return t ? t.value : null;
    }""")
    if ma_tram:
        await m.chon("#chon-tram", gia_tri=ma_tram, nghi=1.2)
    thong_so = await m.p.evaluate("""() => {
        var o = Array.from(document.querySelectorAll('#chon-thong-so option'));
        var t = o.find(function (x) { return /mực nước/i.test(x.textContent); });
        return t ? t.value : null;
    }""")
    if thong_so:
        await m.chon("#chon-thong-so", gia_tri=thong_so, nghi=1.2)
    x, y = await m.tam("#bd-chuoi")
    await m.den(x - 150, y, buoc=30)
    await m.den(x + 250, y, buoc=60)
    await asyncio.sleep(0.8)
    await m.cuon(960, 700, 700, lan=6, nghi=0.25)


async def canh_10_ket_thuc(m, tl):
    await m.p.evaluate("__vd_the(%s)" % json.dumps(THE_KET))


CAC_CANH = {
    "01_mo_dau": canh_01_mo_dau,
    "02_ban_do_nen": canh_02_ban_do_nen,
    "03_lop_du_lieu": canh_03_lop_du_lieu,
    "04_truy_van": canh_04_truy_van,
    "05_tim_loc_bang": canh_05_tim_loc_bang,
    "06_suc_chiu_tai": canh_06_suc_chiu_tai,
    "07_du_lieu_that": canh_07_du_lieu_that,
    "08_thong_ke": canh_08_thong_ke,
    "09_quan_trac": canh_09_quan_trac,
    "10_ket_thuc": canh_10_ket_thuc,
}


# ---------------------------------------------------------------------------
# Chay
# ---------------------------------------------------------------------------
async def chay_phu_de(p, phu_de, t0):
    """Doi phu de dung moc. Trang co the dang chuyen nen bo qua loi."""
    for dong in phu_de:
        cho = t0 + dong["bat_dau"] - time.time()
        if cho > 0:
            await asyncio.sleep(cho)
        for _ in range(20):
            try:
                await p.evaluate("(c) => __vd_phu_de(c)", dong["chu"])
                break
            except Exception:
                await asyncio.sleep(0.25)


async def main():
    with open(os.path.join(THU_MUC, "kich_ban.json"), encoding="utf-8") as f:
        kb = json.load(f)
    with open(os.path.join(THU_MUC_RA, "thoi_luong.json"), encoding="utf-8") as f:
        thoi_luong = json.load(f)

    print("Làm nóng backend QTQG...")
    lam_nong_backend()
    shutil.rmtree(THU_MUC_KHUNG, ignore_errors=True)
    os.makedirs(THU_MUC_KHUNG)
    khung = []

    async with async_playwright() as pw:
        tr = await pw.chromium.launch(channel="chrome", headless=True)
        bc = await tr.new_context(viewport={"width": RONG, "height": CAO},
                                  device_scale_factor=1, locale="vi-VN")
        await bc.add_init_script(LOP_PHU)
        p = await bc.new_page()
        loi_console = []
        p.on("console", lambda msg: loi_console.append(msg.text)
             if msg.type == "error" else None)

        await p.goto(GOC_WEB, wait_until="networkidle")
        await cho_trang_ban_do(p)
        m = May(p)
        await p.evaluate("(h) => __vd_the(h)", THE_MO_DAU)
        await asyncio.sleep(1.0)
        # Tat bot lop sau the tieu de de canh 3 bat dan tung nhom
        await p.evaluate("""(ds) => ds.forEach(function (ma) {
            var o = document.getElementById('chon-' + ma);
            if (o && o.checked) o.click(); })""", LOP_TAT_LUC_DAU)
        await asyncio.sleep(1.0)

        # Bat dau lay khung hinh
        cdp = await bc.new_cdp_session(p)

        def nhan_khung(su_kien):
            ten = "%06d.jpg" % len(khung)
            with open(os.path.join(THU_MUC_KHUNG, ten), "wb") as f:
                f.write(base64.b64decode(su_kien["data"]))
            khung.append([ten, su_kien["metadata"]["timestamp"]])
            asyncio.ensure_future(cdp.send("Page.screencastFrameAck",
                                           {"sessionId": su_kien["sessionId"]}))

        cdp.on("Page.screencastFrame", nhan_khung)
        await cdp.send("Page.startScreencast", {
            "format": "jpeg", "quality": 92,
            "maxWidth": RONG, "maxHeight": CAO, "everyNthFrame": 1})
        await asyncio.sleep(0.5)

        moc = {}
        for canh in kb["canh"]:
            ma = canh["ma"]
            tl = thoi_luong[ma]["thoi_luong"]
            t0 = time.time()
            moc[ma] = t0
            viec_pd = asyncio.ensure_future(
                chay_phu_de(p, thoi_luong[ma]["phu_de"], t0))
            await CAC_CANH[ma](m, tl)
            await viec_pd
            con = t0 + tl + DEM_CUOI_CANH - time.time()
            if con > 0:
                await asyncio.sleep(con)
            else:
                print("  ! {} thao tác dài hơn lời {:.1f} s".format(ma, -con))
            try:
                await p.evaluate("__vd_phu_de(null)")
            except Exception:
                pass
            print("  {:<20} xong ({:.1f} s)".format(ma, time.time() - t0))

        await asyncio.sleep(1.5)
        moc["het"] = time.time()
        await cdp.send("Page.stopScreencast")
        await asyncio.sleep(0.5)
        await tr.close()

    with open(os.path.join(THU_MUC_RA, "khung_hinh.json"), "w") as f:
        json.dump(khung, f)
    with open(os.path.join(THU_MUC_RA, "moc.json"), "w") as f:
        json.dump(moc, f, indent=1)
    print("Đã lấy {} khung hình.".format(len(khung)))
    if loi_console:
        print("Lỗi console ({}):".format(len(loi_console)))
        for t in sorted(set(loi_console))[:20]:
            print("  * " + t[:200])


if __name__ == "__main__":
    asyncio.run(main())
