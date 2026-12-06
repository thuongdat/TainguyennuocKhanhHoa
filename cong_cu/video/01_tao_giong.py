# -*- coding: utf-8 -*-
"""
Buoc 1/3: sinh giong thuyet minh tu kich_ban.json bang edge-tts.

Dau ra (trong cong_cu/video/ra/):
    am_thanh/<ma>.mp3     tieng cua tung canh
    thoi_luong.json       thoi luong tung canh va moc phu de (giay)

Phu de chia theo dau cau, moi dong toi da ~75 ky tu. Thoi diem hien tung
dong lay tu moc tu (WordBoundary) ma dich vu doc tra ve, nen khop voi tieng.

Luu y: van ban thuyet minh duoc gui len dich vu doc cua Microsoft.

Chay: D:\\Anaconda_Data\\envs\\video\\python.exe cong_cu/video/01_tao_giong.py
"""

import asyncio
import json
import os
import re
import subprocess

import edge_tts
import imageio_ffmpeg

THU_MUC = os.path.dirname(os.path.abspath(__file__))
THU_MUC_RA = os.path.join(THU_MUC, "ra")
DO_DAI_DONG = 75


def chia_phu_de(loi):
    """Chia loi thanh cac dong ngan: truoc het theo dau cau, roi theo dau phay."""
    cac_cau = [c.strip() for c in re.split(r"(?<=[.:;])\s+", loi) if c.strip()]
    ra = []
    for cau in cac_cau:
        if len(cau) <= DO_DAI_DONG:
            ra.append(cau)
            continue
        dong = ""
        for manh in re.split(r"(?<=,)\s+", cau):
            if dong and len(dong) + 1 + len(manh) > DO_DAI_DONG:
                ra.append(dong)
                dong = manh
            else:
                dong = (dong + " " + manh).strip()
        if dong:
            ra.append(dong)
    return ra


def thoi_luong_tep(duong_dan):
    """Doc thoi luong tu dong 'Duration:' cua ffmpeg -i."""
    kq = subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-i", duong_dan],
                        capture_output=True, text=True, errors="ignore")
    m = re.search(r"Duration: (\d+):(\d+):(\d+\.\d+)", kq.stderr)
    h, p, s = m.groups()
    return int(h) * 3600 + int(p) * 60 + float(s)


async def doc_tieng(loi, giong, toc_do, tep_ra):
    """Goi dich vu doc, tra ve moc bat dau tung tu (giay)."""
    giao_tiep = edge_tts.Communicate(loi, giong, rate=toc_do,
                                     boundary="WordBoundary")
    moc_tu = []
    with open(tep_ra, "wb") as f:
        async for goi in giao_tiep.stream():
            if goi["type"] == "audio":
                f.write(goi["data"])
            elif goi["type"] == "WordBoundary":
                moc_tu.append(goi["offset"] / 1e7)
    return moc_tu


async def doc_mot_canh(canh, giong, toc_do, tep_ra):
    # Dich vu doi khi dong ket noi giua chung (loi tam thoi): thu lai 4 lan
    for lan in range(4):
        try:
            moc_tu = await doc_tieng(canh["loi"], giong, toc_do, tep_ra)
            break
        except edge_tts.exceptions.EdgeTTSException as loi:
            if lan == 3:
                raise
            print("  thử lại {} sau lỗi: {}".format(canh["ma"], type(loi).__name__))
            await asyncio.sleep(3 * (lan + 1))

    # Gan moc cho tung dong phu de theo so tu da doc truoc dong do
    cac_dong = chia_phu_de(canh["loi"])
    phu_de, so_tu = [], 0
    for dong in cac_dong:
        i = min(so_tu, len(moc_tu) - 1)
        phu_de.append({"bat_dau": round(moc_tu[i] if moc_tu else 0, 2),
                       "chu": dong})
        so_tu += len(dong.split())
    return phu_de


async def main():
    with open(os.path.join(THU_MUC, "kich_ban.json"), encoding="utf-8") as f:
        kb = json.load(f)
    os.makedirs(os.path.join(THU_MUC_RA, "am_thanh"), exist_ok=True)

    ket_qua, tong = {}, 0.0
    for canh in kb["canh"]:
        tep = os.path.join(THU_MUC_RA, "am_thanh", canh["ma"] + ".mp3")
        phu_de = await doc_mot_canh(canh, kb["giong"], kb["toc_do"], tep)
        tl = thoi_luong_tep(tep)
        ket_qua[canh["ma"]] = {"thoi_luong": round(tl, 2), "phu_de": phu_de}
        tong += tl
        print("  {:<20} {:5.1f} s  {} dòng phụ đề".format(canh["ma"], tl, len(phu_de)))

    with open(os.path.join(THU_MUC_RA, "thoi_luong.json"), "w",
              encoding="utf-8") as f:
        json.dump(ket_qua, f, ensure_ascii=False, indent=1)
    print("Tổng thời lượng lời: {:.0f} s ({}:{:02d})".format(
        tong, int(tong // 60), int(tong % 60)))


if __name__ == "__main__":
    asyncio.run(main())
