# 0005. Dùng tài khoản Claude qua Claude Code, không dùng MCP Sampling

Ngày: 2026-12-24. Trạng thái: **đã bị thay** bởi [quyết định 0006](0006-hai-cach-dung-ai.md). Trước đó người dùng duyệt cùng đề xuất `news-boxes`.

**Bối cảnh.** Người dùng muốn AI viết bản tin bằng tài khoản Claude sẵn có, không cần API key. Ý tưởng ban đầu là MCP Sampling.

**Vì sao không dùng Sampling.** Đặc tả MCP bản `2026-07-28` ghi Sampling đã deprecated và phần triển khai mới không nên dùng. Nó cũng chỉ chạy khi người dùng đang mở Claude, nên không viết sẵn bản tin được.

**Quyết định.** Cổng LLM gọi chương trình `claude` mà người dùng đã cài và đã đăng nhập, ở chế độ không tương tác. Tắt sẵn. Chỉ gửi nội dung PUBLIC. Không công cụ, không MCP, không cài đặt riêng, chạy trong thư mục trống, không lưu phiên. Pertune không đọc, không lưu, không hỏi thông tin đăng nhập, và bỏ API key khỏi môi trường để không bị tính tiền nhầm chỗ.

**Rủi ro đã nói với người dùng.** Trang [Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance) cấm ứng dụng bên thứ ba chuyển yêu cầu qua gói Claude thay cho người dùng, và nói không cấm người dùng tự đăng nhập Claude Code nguyên bản. Không có câu nào nói thẳng về app mã nguồn mở gọi `claude` trên máy của chính người dùng. Settings ghi rõ điều này trước nút bật.

**Khi nào xem lại.** Khi Anthropic nói rõ cách dùng này có được phép hay không. Nếu không được thì xoá một dòng trong `llm/providers.json` và file `llm/claude_code.py`. Ollama, LM Studio và các hãng dùng API key làm được cùng việc.
