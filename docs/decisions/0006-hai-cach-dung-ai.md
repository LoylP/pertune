# 0006. Trong app chỉ có API key hoặc model tự chạy; gói Claude, ChatGPT, Gemini dùng qua skill

Ngày: 2026-12-24. Trạng thái: người dùng đã duyệt cùng đề xuất `fields-and-bilingual`. Thay quyết định 0005. **Đã được thay bằng [quyết định 0008](0008-claude-code-lam-phan-ai.md).**

**Bối cảnh.** Quyết định 0005 cho Pertune gọi Claude Code đã đăng nhập để viết bản tin. Trang [Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance) cấm ứng dụng bên thứ ba chuyển yêu cầu qua gói Claude thay cho người dùng, và không có câu nào nói rõ app chạy trên máy của chính người dùng thì được. Người dùng không muốn đứng ở chỗ không chắc đó.

**Quyết định.** Tách thành hai cách, không cách nào mượn tài khoản của cách kia:

1. **App trên máy:** AI là model tự chạy (Ollama, LM Studio, máy chủ riêng) hoặc hãng dùng API key. Đã xoá `llm/claude_code.py`.
2. **Trong khung chat AI:** repo có một skill (`skills/pertune/`). Người dùng tự đưa nó cho Claude, ChatGPT, Gemini hoặc agent khác. AI đó tìm tin, điền dữ liệu và đăng trang bằng tài khoản của họ. Trang là chính `web/` đóng thành một file, AI không được vẽ lại.

Người dùng mở một AI rồi nhờ nó làm là cách dùng bình thường của AI đó, không có app nào đứng giữa. Đây là cách hiểu của Pertune, không phải lời xác nhận của hãng nào.

**Hệ quả.**
- Điều người dùng kể trong khung chat nằm ở hãng AI đó. Skill không đọc được dữ liệu của app; app chỉ nhận file khi người dùng tự nhập.
- Trang trong khung chat không tự cập nhật.
- MCP Sampling vẫn không dùng: đặc tả MCP bản `2026-07-28` ghi nó đã ngừng khuyến khích.

**Khi nào xem lại.** Khi một hãng công bố cách chính thức để app bên ngoài dùng gói của người dùng.
