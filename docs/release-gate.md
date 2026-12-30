# Cổng kiểm trước khi đưa web lên mạng

Tài liệu này trả lời câu hỏi của chị Linh: **"Dựa vào đâu mà bảo là ổn?"**

Dựa vào một lệnh duy nhất, chạy trong khoảng 10 giây, trên thư mục dự án:

```bash
npm install     # chỉ cần lần đầu
npm run gate
```

- Dòng cuối ghi `KẾT LUẬN: CHO LÊN` (mã thoát 0) khi **mọi** phép kiểm đạt.
- Chỉ một phép trượt là `CHƯA CHO LÊN` (mã thoát 1), kèm tên phép thử trượt và lý do.
- Phép kiểm không chạy được phép thử nào, hoặc bỏ qua phép thử nào, cũng tính là trượt.

## Các phép kiểm

Muốn chạy riêng một phép: `node --test gate/<tên tệp>`.

| # | Phép kiểm | Vì sao cần | Cách chạy riêng | Thế nào là đạt |
|---|---|---|---|---|
| 1 | Máy chủ không tắt vì dữ liệu hỏng | Cả công ty dùng chung một máy chủ. Một yêu cầu hỏng làm tắt máy chủ là mọi người mất web cùng lúc. | `1-khong-tat.gate.js` | Địa chỉ hỏng, mã phòng sai kiểu, ngày vượt năm 9999, JSON hỏng đều bị trả 400; rớt mạng giữa chừng không sao. Sau mỗi lần máy chủ vẫn sống và không có dòng hỏng nào được lưu. |
| 2 | Dữ liệu quá lớn bị từ chối | Một người gửi gói tin khổng lồ có thể làm đầy bộ nhớ hoặc ổ đĩa. | `2-qua-lon.gate.js` | Gói trên 64 KB bị trả 413 ở cả ba đường ghi, kể cả khi không khai báo độ dài. Gửi mãi thì bị cắt trước 30 MB. Tiêu đề trên 200 hoặc tên trên 100 ký tự bị trả 400; đúng bằng mức đó vẫn đặt được. |
| 3 | Kết quả không phụ thuộc múi giờ máy chủ | Máy chủ thuê thường chạy giờ UTC. Nếu đọc giờ máy, lịch chưa bắt đầu có thể không hủy được, và ngược lại. | `3-mui-gio.gate.js` | Đồng hồ đứng ở 01:30 ngày 07/05/2030 giờ Việt Nam. Máy chủ ở Việt Nam, UTC, Los Angeles và Kiritimati cho kết quả giống hệt nhau khi hủy, đổi giờ và đặt lặp tuần. |
| 4 | Hủy hoặc sửa không mất dữ liệu | Lịch sử đặt phòng là dữ liệu của người dùng. `AGENTS.md` mục 7 quy định hủy là đổi trạng thái, không xóa dòng. | `4-khong-mat-du-lieu.gate.js` | Hủy chỉ đổi ô trạng thái, đổi giờ chỉ đổi hai ô giờ, mọi dòng khác giữ nguyên. Tắt ngang máy chủ rồi bật lại vẫn còn. Thao tác bị từ chối không đổi gì. Tiếng Việt lưu đúng từng chữ. |
| 5 | Không đặt trùng phòng | Đây là lý do web tồn tại. | `5-khong-trung-phong.gate.js` | 20 người cùng đặt một phòng, một giờ: đúng 1 người được, 19 người nhận 409. |
| 6 | Web đóng gói và mở được | Máy chủ đúng mà trang trắng thì vẫn không dùng được. | `6-mo-duoc-web.gate.js` | Dựng bản đóng gói mới, trang chủ cùng tệp JS và CSS tải được. Không tải được mã nguồn hay cơ sở dữ liệu qua đường dẫn vòng. |
| 7 | Bộ test sẵn có vẫn xanh | Sửa để qua cổng không được làm hỏng chức năng cũ. | `npm test` | Mọi test trong `tests/` đạt. |
| 8 | Dữ liệu thật không bị đụng | Cổng phải chạy được bất cứ lúc nào mà không ai phải lo. | Có sẵn trong `npm run gate` | Dấu vân tay SHA-256 của `server/data.db` trước và sau giống nhau. |

## Vì sao cổng không đụng dữ liệu thật

Mỗi phép thử bật máy chủ thật nhưng trỏ `DB_PATH` vào một tệp mới trong thư mục tạm, ở một cổng mạng trống, rồi xóa thư mục đó. Phép kiểm 8 đối chiếu lại. Cổng chỉ ghi vào `dist/`, là thư mục dựng lại được. Nếu có người đang dùng web thật lúc cổng chạy, phép 8 có thể báo trượt oan; khi đó dừng web rồi chạy lại.
