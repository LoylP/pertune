# 0007. Từ app đọc tin sang app xử lý công việc

Ngày: 2026-12-25. Trạng thái: người dùng đã duyệt. Phần AI (dựa vào model trên máy) được thay bằng [quyết định 0008](0008-claude-code-lam-phan-ai.md). Bản tin được giữ lại theo [quyết định 0009](0009-giu-ban-tin-va-ghep-voi-viec.md).

**Bối cảnh.** M0 đến M4 làm ra bản tin AI hằng ngày. Người dùng muốn thứ khác: ghi điều đang vướng bằng lời thường ngày, rồi có việc, có giờ làm, có hướng giải quyết, theo đến khi xong.

**Quyết định.**
1. Bốn màn hình: Hôm nay, Việc, Lịch, Ghi chú, cộng Settings, và một ô nhập dùng chung. Tin tức chỉ còn là một nguồn để tìm hướng giải quyết.
2. Bỏ Tin mới, Lĩnh vực, Kho khỏi giao diện. Tắt lịch tự lấy tin, tự viết thẻ, tự cập nhật lĩnh vực. Bảng model chuyển vào bộ chọn model và vẫn tự cập nhật.
3. Dữ liệu cũ giữ nguyên từng dòng, xem ở Settings → Dữ liệu cũ. Chỉ thêm bảng mới, có sao lưu trước.
4. Đổi luật PRIVATE: model đã xác nhận chạy trên máy được đọc dữ liệu riêng. Gửi ra ngoài thì xem nội dung và bấm **từng lần**, kể cả khi không gian đã bật.
5. Hai bản: M5 không cần AI, M6 thêm AI. AI yếu không được kéo hỏng phần lõi.
6. Bản đầu tìm ở arXiv, GitHub, Hacker News và link người dùng dán. Tìm web tổng quát để sau 7 ngày dùng thử.
7. Chưa dùng Tiptap, gói AG-UI hay Pydantic AI. Lịch tuần tự viết, **không** dùng FullCalendar như dự định ban đầu: thư viện đó không dời khối bằng phím được (duyệt cùng đề xuất M5).
8. Skill dựng trang tin (`skills/pertune/`) ngừng dùng. Vòng tự cải tiến lùi về sau.

**Căn cứ.** Đo ngày 2026-12-25, máy 16 GB:
- `qwen3-vl:4b-instruct` có ví dụ mẫu viết lại tiêu đề trong 0,4 đến 1,4 giây nhưng rơi ý ở 2 trên 6 câu; phân loại câu họp đúng 4 trên 5. Mẫu thử nhỏ.
- `qwen3-vl:8b` trả lời rỗng cả 8 câu với cách gọi đã thử.
- Đóng kết nối thì Ollama dừng thật: lời gọi sau chờ 0,2 giây thay vì 13 giây.
- FullCalendar 7.1.5 chạy được với CSP hiện tại, thêm khoảng 80 KB nén. Tiptap 3.35.2 thêm khoảng 107 KB.

**Hệ quả.**
- Quyết định 0003 (ít phụ thuộc LLM) và 0002 (không dùng shadcn) vẫn còn. Phần skill trong 0006 hết hiệu lực.
- LM Studio và địa chỉ tuỳ chỉnh chưa xác nhận được là chạy trên máy, nên tính như model trên mạng.

**Khi nào xem lại.** Sau 7 ngày dùng thật bản M5 và M6.
