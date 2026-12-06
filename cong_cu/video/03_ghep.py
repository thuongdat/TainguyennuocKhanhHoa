# -*- coding: utf-8 -*-
"""
Buoc 3/3: ghep khung hinh va giong thuyet minh thanh MP4.

Doc ra/khung_hinh.json, ra/moc.json, ra/am_thanh/*.mp3 do buoc 1 va 2 sinh.
Moi khung hinh giu den luc khung ke tiep xuat hien (screencast chi gui khung
khi man hinh thay doi), roi chuan hoa ve 30 hinh/giay. Tieng cua tung canh
dat dung moc bat dau canh bang adelay, tron lai bang amix.

Dau ra: ra/gioi_thieu_webgis_khanh_hoa.mp4 (H.264 + AAC, 1920x1080)

Chay: D:\\Anaconda_Data\\envs\\video\\python.exe cong_cu/video/03_ghep.py
"""

import json
import os
import subprocess

import imageio_ffmpeg

THU_MUC = os.path.dirname(os.path.abspath(__file__))
THU_MUC_RA = os.path.join(THU_MUC, "ra")
TEP_RA = os.path.join(THU_MUC_RA, "gioi_thieu_webgis_khanh_hoa.mp4")


def main():
    with open(os.path.join(THU_MUC_RA, "khung_hinh.json")) as f:
        khung = json.load(f)
    with open(os.path.join(THU_MUC_RA, "moc.json")) as f:
        moc = json.load(f)

    t_dau = khung[0][1]
    t_het = moc.pop("het")

    # Danh sach concat: moi khung keo dai toi khung sau, khung cuoi toi het
    dong = []
    for i, (ten, t) in enumerate(khung):
        t_sau = khung[i + 1][1] if i + 1 < len(khung) else t_het
        dong.append("file 'khung_hinh/%s'" % ten)
        dong.append("duration %.4f" % max(t_sau - t, 0.001))
    dong.append("file 'khung_hinh/%s'" % khung[-1][0])   # concat can lap khung cuoi
    tep_ds = os.path.join(THU_MUC_RA, "danh_sach_khung.txt")
    with open(tep_ds, "w") as f:
        f.write("\n".join(dong) + "\n")

    lenh = [imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error",
            "-f", "concat", "-safe", "0", "-i", tep_ds]
    bo_loc, nhan = [], []
    for i, (ma, t) in enumerate(moc.items()):
        lenh += ["-i", os.path.join(THU_MUC_RA, "am_thanh", ma + ".mp3")]
        tre = int(round((t - t_dau) * 1000))
        bo_loc.append("[%d:a]adelay=%d|%d[a%d]" % (i + 1, tre, tre, i))
        nhan.append("[a%d]" % i)
    bo_loc.append("%samix=inputs=%d:normalize=0:dropout_transition=0[tieng]"
                  % ("".join(nhan), len(nhan)))

    # Khung JPEG la dai mau day du (yuvj420p): doi ve dai TV chuan yuv420p de
    # PowerPoint, may chieu va trinh phat tren TV mo duoc on dinh
    bo_loc.append("[0:v]fps=30,scale=in_range=full:out_range=tv,format=yuv420p[hinh]")
    lenh += ["-filter_complex", ";".join(bo_loc),
             "-map", "[hinh]", "-map", "[tieng]",
             "-c:v", "libx264", "-preset", "slow", "-crf", "20",
             "-c:a", "aac", "-b:a", "160k",
             "-t", "%.2f" % (t_het - t_dau),
             "-movflags", "+faststart", TEP_RA]
    subprocess.run(lenh, check=True, cwd=THU_MUC_RA)
    print("Đã ghi: {} ({:.0f} s, {:.1f} MB)".format(
        TEP_RA, t_het - t_dau, os.path.getsize(TEP_RA) / 1e6))


if __name__ == "__main__":
    main()
