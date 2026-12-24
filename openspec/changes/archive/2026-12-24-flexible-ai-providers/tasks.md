# Tasks

Duyệt một lần, làm liền tất cả trong một PR.

## 1. Danh mục và dữ liệu
- [x] 1.1 Viết `providers.json` và phần đọc nó; test mọi mục hợp lệ, địa chỉ HTTPS hoặc trên máy
- [x] 1.2 Nâng cấp CSDL; test từ CSDL của M1 còn đủ hãng, key và model mặc định
- [x] 1.3 Xử lý khác biệt của hãng (tên trường token, trang danh sách, không xác nhận được key); test bằng hãng giả

## 2. Giá tham khảo
- [x] 2.1 Tải, cắt gọn, lưu giá từ models.dev; test nguồn lỗi, giá 0, nhiều bậc giá, địa chỉ lạ, không gửi thông tin nào của người dùng
- [x] 2.2 Nối thứ tự giá vào cổng; test hạn mức với từng nguồn giá

## 3. Model đang dùng được
- [x] 3.1 Viết danh sách chung kèm lý do, nhớ và tải lại song song; test một hãng treo không chặn hãng khác
- [x] 3.2 Bật tắt model, cổng từ chối model bị tắt; test không có kết nối nào được mở

## 4. Giao diện
- [x] 4.1 Làm phần Đã kết nối, Thêm hãng, Hãng khác và trang của từng hãng
- [x] 4.2 Làm `ModelPicker`, dùng cho model mặc định và Thử model
- [x] 4.3 Playwright: kết nối hai hãng giả, tìm và chọn bằng bàn phím, tắt một model, thử model khác mặc định; soi ảnh chụp ở nền sáng, tối và màn hẹp

## 5. Hoàn tất
- [ ] 5.1 Chạy `make check`, thử với Ollama thật và models.dev thật, cập nhật README và `docs/STATE.md`; người dùng thử key thật của hãng mình có, ghi rõ hãng nào chưa thử (gồm Gemini và OpenRouter còn nợ từ M1)

## Workflow follow-up
- Người dùng merge PR, rồi chạy `/openspec-archive-change`.
