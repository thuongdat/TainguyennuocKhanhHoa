# Video giới thiệu WebGIS

Bộ công cụ quay tự động video giới thiệu trang WebGIS (khoảng 2 phút 30 giây), có
thuyết minh giọng AI tiếng Việt và phụ đề. Chạy lại được bất cứ lúc nào khi dữ
liệu hay lời thuyết minh thay đổi.

## Chuẩn bị (một lần)

Môi trường conda riêng `video`, không dùng chung với `tainguyennuoc`:

```bash
conda create -n video python=3.11
D:\Anaconda_Data\envs\video\python.exe -m pip install playwright edge-tts imageio-ffmpeg
```

Không cần `playwright install`: script dùng Chrome đã cài trên máy
(`channel="chrome"`). `imageio-ffmpeg` mang sẵn ffmpeg.

## Chạy

Mở hai cửa sổ để chạy trang web và backend:

```bash
python scripts/chay_web.py
cd backend && set CHE_DO=that && set CACHE_GIAY=900 && D:\Anaconda_Data\envs\tainguyennuoc\python.exe main.py
```

`CACHE_GIAY=900` giữ bộ nhớ đệm 15 phút để cảnh Quan trắc không phải chờ CSDL
QTQG (lần kết nối đầu mất khoảng 10 giây, có khi trả 503).

Rồi chạy ba bước:

```bash
D:\Anaconda_Data\envs\video\python.exe -X utf8 cong_cu/video/01_tao_giong.py
D:\Anaconda_Data\envs\video\python.exe -X utf8 cong_cu/video/02_quay.py
D:\Anaconda_Data\envs\video\python.exe -X utf8 cong_cu/video/03_ghep.py
```

Kết quả: `cong_cu/video/ra/gioi_thieu_webgis_khanh_hoa.mp4` (1920x1080, H.264 + AAC).

## Sửa lời thuyết minh

Chỉ sửa trường `loi` trong `kich_ban.json`, rồi chạy lại cả ba bước. Thời lượng
mỗi cảnh tự theo độ dài lời. Viết số bằng chữ ("hai trăm") để giọng đọc không
đọc lệch. Đổi giọng nam: `"giong": "vi-VN-NamMinhNeural"`.

Muốn đổi thao tác của một cảnh thì sửa hàm `canh_<ma>` tương ứng trong `02_quay.py`.

## Lưu ý

- Văn bản thuyết minh được gửi lên dịch vụ đọc của Microsoft (edge-tts). Dịch vụ
  thỉnh thoảng đóng kết nối, script tự thử lại.
- Không quay nền "Đường phố": máy này không phân giải được `tile.openstreetmap.org`
  nên nền đó hiện trống.
- Thư mục `ra/` nặng khoảng 900 MB (khung hình JPEG) và đã được gitignore. Xóa
  `ra/khung_hinh/` sau khi ghép xong nếu cần chỗ.
