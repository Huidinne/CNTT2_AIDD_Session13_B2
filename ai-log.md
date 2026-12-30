# Nhật ký giao việc

Ngày làm: 30/12/2026.

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào |
|---|---|---|---|
| 1 | Dán nguyên văn đề bài "[Sáng tạo] Cổng kiểm trước khi đưa web lên mạng" (mục 1 đến 5), không thêm lời nào khác | `docs/release-gate.md`, cổng `npm run gate`, 6 commit sửa lỗi, 4 nhánh nháp, bảng rủi ro và bản nháp quyết định | Đối chiếu tệp trong `evidence/`; chạy lại `npm run gate` |

Agent tự chia việc theo thứ tự: thăm dò trên cơ sở dữ liệu tạm, viết cổng, chạy cho trượt, sửa từng lỗi, phá trên nhánh nháp, viết tài liệu.

## 2. Một chỗ agent làm lệch hoặc làm thiếu

- Lệch gì: script sửa lỗi đầu tiên viết bằng Python, trong khi máy không có Python.
- Phát hiện bằng cách nào: lệnh báo `Python was not found`, và `git log` không có commit sửa nào.
- Đã xử lý và kiểm lại ra sao: chuyển sang Node, chạy lại từ lỗi 1. Kiểm bằng `git log` (đủ 6 commit) và kết quả cổng sau từng commit trong `evidence/02-sua-tung-loi.txt`.

Chỗ còn thiếu: phép 8 chỉ phát hiện dữ liệu thật bị đụng sau khi đã xảy ra, không ngăn trước. Phát hiện khi chạy nhánh `nhap/hong-du-lieu-that`; đã ghi thành giới hạn trong `docs/release-gate.md`.
