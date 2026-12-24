# Tasks

Duyệt một lần, làm liền tất cả trong một PR.

## 1. Xuất dữ liệu
- [x] 1.1 Đánh dấu tin lấy với từ khoá gốc; test nâng cấp từ CSDL hiện tại
- [x] 1.2 Tạo `public.db` theo danh sách được phép; test bằng chuỗi riêng cho từng nhãn, đọc cả nội dung thô của file
- [x] 1.3 Xuất đúng lúc, thay file trong một bước, tắt thì xoá

## 2. MCP server
- [x] 2.1 Thêm `mcp` 2.3.0, luật ranh giới mới kèm vi phạm mẫu
- [x] 2.2 `search_news`, `top_models`, tin mới nhất, tóm tắt tuần; test qua client thật với giao thức mới và cũ
- [x] 2.3 Test không lộ: gọi mọi thứ với đầu vào lạ, soi mọi câu trả lời
- [x] 2.4 Chế độ demo và `make mcp-demo`

## 3. Giao diện
- [x] 3.1 Settings → Claude: công tắc, lệnh, nút sao chép, Claude thấy gì
- [x] 3.2 Playwright: bật, chạy đúng lệnh hiện trên trang rồi hỏi thử, tắt; soi ảnh nền sáng, tối và màn hẹp

## 4. Hoàn tất
- [x] 4.1 `make check`; hỏi thử bằng Claude Code thật với dữ liệu demo, không ghi vào cấu hình Claude của người dùng
- [x] 4.2 Cập nhật README, `docs/ARCHITECTURE.md`, `docs/STATE.md`
- [ ] 4.3 Người dùng tự kết nối Claude Code và hỏi thử với dữ liệu thật

## Workflow follow-up
- Người dùng thử và merge PR, rồi chạy `/openspec-archive-change`.
