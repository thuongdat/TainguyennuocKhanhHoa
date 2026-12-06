"""Kiem thu cach to chuc lop tren trang ban do theo 5 nhiem vu kiem ke.

CAU_HINH.nhom_lop trong assets/js/config.js la nguon su that duy nhat:
  - loai 'nen'      : lop nen hanh chinh, luon co tren trang ban do
  - loai 'nhiem_vu' : mot nut tren thanh nhiem vu, theo dung yeu cau du an
  - loai 'an'       : lop co du lieu nhung tam thoi chua dua len trang ban do

Sai sot de xay ra nhat la mot lop co trong lop_co_san cua tinh.json ma khong
nam trong nhom nao (lop bien mat khoi trang ma khong co loi nao bao), hoac nam
trong hai nhom (bi bat/tat lan nhau khi doi nhiem vu).
"""

import json
import os
import re

import cau_hinh

TEN_NHIEM_VU = ["Số lượng nguồn", "Lượng dòng chảy", "Chất lượng nước",
                "KTSDNM", "Xả thải"]


def _doc(*phan):
    with open(os.path.join(cau_hinh.GOC_DU_AN, *phan), encoding="utf-8") as f:
        return f.read()


def _cac_nhom():
    """Tach tung khoi { ma, ten, loai, lop: [...] } trong mang nhom_lop."""
    chu = _doc("assets", "js", "config.js")
    doan = chu[chu.index("nhom_lop: ["):chu.index("/* ---------------- Dinh nghia tung lop")]
    nhom = []
    for khoi in re.findall(r"\{\s*ma:.*?lop:\s*\[[^\]]*\]", doan, re.S):
        nhom.append({
            "ma": re.search(r"ma:\s*'([^']+)'", khoi).group(1),
            "ten": re.search(r"ten:\s*'([^']+)'", khoi).group(1),
            "loai": re.search(r"loai:\s*'([^']+)'", khoi).group(1),
            "lop": re.findall(r"'([a-z_]+)'", khoi[khoi.index("lop:"):]),
        })
    return nhom


def test_du_nam_nhiem_vu_dung_thu_tu():
    ten = [n["ten"] for n in _cac_nhom() if n["loai"] == "nhiem_vu"]
    assert ten == TEN_NHIEM_VU


def test_chi_co_ba_loai_nhom():
    for n in _cac_nhom():
        assert n["loai"] in ("nen", "nhiem_vu", "an"), n["ma"]


def test_moi_lop_trong_nhom_deu_duoc_khai_bao():
    chu = _doc("assets", "js", "config.js")
    for n in _cac_nhom():
        for lop in n["lop"]:
            assert "\n    " + lop + ": {" in chu, lop + " chua khai bao trong CAU_HINH.lop"


def test_moi_lop_co_san_nam_trong_dung_mot_nhom():
    co_san = json.loads(_doc("tinh.json"))["lop_co_san"]
    tat_ca = [lop for n in _cac_nhom() for lop in n["lop"]]
    for lop in co_san:
        assert tat_ca.count(lop) == 1, lop + " nam trong " + str(tat_ca.count(lop)) + " nhom"


def test_trang_ban_do_chi_gom_lop_kiem_ke():
    """Yeu cau du an: tam thoi chua dua cac lop ngoai kiem ke len trang."""
    tren_trang = [lop for n in _cac_nhom() if n["loai"] != "an" for lop in n["lop"]]
    for lop in ["doan_song", "quan_trac", "quan_trac_ndd", "vet_lu", "sat_lo",
                "vung_han_che_kt"]:
        assert lop not in tren_trang, lop
