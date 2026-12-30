# Cổng kiểm trước khi đưa web lên mạng

Thiết kế cổng, rủi ro còn lại và quyết định: [docs/release-gate.md](docs/release-gate.md). Chạy: `npm install` rồi `npm run gate`.

## 1. Cái nào trượt ở lần chạy đầu

Bằng chứng: [evidence/01-cong-truot-lan-dau.txt](evidence/01-cong-truot-lan-dau.txt). Kết luận lúc đó: `CHƯA CHO LÊN`. 11 phép thử trượt, do 6 lỗi gốc:

| # | Phép thử trượt | Chuyện gì xảy ra | Commit sửa |
|---|---|---|---|
| 1 | 1.1, 1.2 | `GET //` hoặc người dùng rớt mạng giữa chừng làm **tắt cả máy chủ** | `08b6ce0` |
| 2 | 1.3 (ba phép) | Mã phòng `[1]` hoặc `"0x1"` làm tắt máy chủ; `true` thì đặt được phòng 1 | `84f7517` |
| 3 | 1.4 | Lặp tuần từ 30/12/9999 lưu ngày méo `+010000-01` | `2480b5e` |
| 4 | 4.5 | Chữ "ọ" bị cắt giữa hai gói mạng, lưu thành ký tự hỏng | `e90e504` |
| 5 | 2.1, 2.2, 2.3 | Không giới hạn dung lượng: 200 KB vẫn lưu, gửi 30 MB vẫn nhận | `90f5b31` |
| 6 | 2.4 | Tiêu đề và tên dài bao nhiêu cũng được | `f2a1168` |

Kết quả cổng sau từng lần sửa: [evidence/02-sua-tung-loi.txt](evidence/02-sua-tung-loi.txt).

Phép 3 (múi giờ), 5, 6, 7, 8 đạt ngay từ đầu. Đạt ngay chưa chứng minh được phép kiểm có tác dụng, nên phần 2 cố tình phá đúng các chỗ này.

## 2. Cố tình làm hỏng trên nhánh nháp

Mỗi nhánh đổi đúng một dòng, không gộp vào `main`.

| Nhánh | Làm hỏng gì | Phép kiểm bắt được | Bộ test cũ (phép 7) | Bằng chứng |
|---|---|---|---|---|
| `nhap/hong-huy-lich` | Hủy lịch thì xóa hẳn dòng | 3, 4 | Trượt | [03](evidence/03-nhap-hong-huy-lich.txt) |
| `nhap/hong-mui-gio` | Đọc giờ của máy thay vì giờ Việt Nam | 3 | **Vẫn xanh 27/27** | [04](evidence/04-nhap-hong-mui-gio.txt) |
| `nhap/hong-trung-phong` | Bỏ bước kiểm trùng giờ | 5 | Trượt | [05](evidence/05-nhap-hong-trung-phong.txt) |
| `nhap/hong-du-lieu-that` | Bỏ qua `DB_PATH`, ghi vào `server/data.db` | 2, 3, 4, 5, 8 | Trượt | [06](evidence/06-nhap-hong-du-lieu-that.txt) |

Nhánh múi giờ cho thấy rõ nhất vì sao cần cổng: máy làm bài ở Việt Nam nên bộ test cũ không thấy gì, chỉ lộ ra khi máy chủ chạy ở múi giờ khác.

Phép 6 chưa được thử phá.

## 3. Lần chạy cuối

`CHO LÊN`, 8/8 phép đạt, chạy khi đã có sẵn `server/data.db`; mã SHA-256 của tệp trước và sau giống nhau: [evidence/07-cong-dat-voi-data-db-that.txt](evidence/07-cong-dat-voi-data-db-that.txt).

Quyết định: chưa mở cho cả công ty, cho một nhóm nhỏ dùng thử trong mạng nội bộ. Lý do ở cuối [docs/release-gate.md](docs/release-gate.md#quyết-định).
