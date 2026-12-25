# 0008. Phần AI dùng Claude Code của người dùng, gọi càng ít càng tốt

Ngày: 2026-12-25. Trạng thái: người dùng đã chọn hướng này. Thay phần AI của quyết định 0006 và 0007.

**Bối cảnh.** Người dùng muốn tập trung vào app chạy trên máy, bỏ hướng dựng Pertune ngay trong khung chat AI, ưu tiên Claude Code cho phần AI, và hạn chế AI để đỡ tốn token.

**Quyết định.**
1. App gọi chương trình `claude` mà người dùng đã tự cài và tự đăng nhập. Pertune không có nút đăng nhập Claude, không đọc và không lưu thông tin đăng nhập.
2. AI chỉ chạy khi người dùng bấm, ở ba chỗ: tách ghi chú, đọc bản tin ([quyết định 0009](0009-giu-ban-tin-va-ghep-voi-viec.md)), tìm hướng giải quyết. Mỗi lần bấm là một lời gọi. Không chạy nền, không tự gọi lại, không tự viết lại tiêu đề.
3. Đọc ngày giờ, tạo việc, đối chiếu câu gốc, xếp lịch, báo quá tải: chỉ dùng quy tắc.
4. Claude Code là nơi nhận **trên mạng**, nên ghi chú là PRIVATE theo luật 1: màn hình hiện đúng nội dung, nơi nhận và số token ước tính ngay cạnh nút bấm. Dừng rồi chạy tiếp là một lần gửi mới, cũng phải bấm.
5. Có hạn mức token mỗi tháng. Chạm hạn mức thì dừng và nói rõ.
6. Gọi không công cụ, không MCP, không cấu hình riêng, không lưu phiên, trong thư mục trống, bỏ API key khỏi môi trường.
7. Bản đầu, ba việc trên chỉ chạy bằng Claude Code. Model trên máy và API key chỉ dùng để thêm lĩnh vực (duyệt cùng đề xuất M6).
8. Bỏ hẳn skill và trang dựng trong khung chat.
9. Màn Hôm nay dùng bố cục A: danh sách cạnh trục giờ.

**Căn cứ.** Đo ngày 2026-12-25 với một ghi chú hư cấu 7 câu, mỗi model một lần:
- Sonnet: 4,4 giây, khoảng 1.600 token, một lượt, tách gần đúng hết.
- Haiku: 6,7 đến 7,2 giây, 2.500 đến 2.900 token, bản ép khuôn gộp sai một ý.

**Điều chưa chắc.** Trang [Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance), đọc ngày 2026-12-25, nói không ngăn người dùng cuối đăng nhập vào bản Claude Code nguyên gốc bằng gói của họ, nhưng vẫn cấm bên thứ ba chuyển yêu cầu qua gói Claude thay cho người dùng. Trang không nói thẳng về app mã mở chạy trên máy của chính người dùng. Pertune hiểu là được; đây không phải lời xác nhận của Anthropic.

**Hệ quả.**
- Lời gọi tính vào hạn mức gói Claude của người dùng. Lời gọi bị dừng vẫn có thể bị tính.
- Lấy lại ý tưởng của `llm/claude_code.py` (commit `d4c68b4`), thêm trả chữ dần và dừng thật.

**Khi nào xem lại.** Khi Anthropic đổi điều khoản, hoặc sau 7 ngày dùng thật.
