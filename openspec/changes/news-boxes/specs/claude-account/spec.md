# claude-account

## ADDED Requirements

### Requirement: Dùng Claude Code đã đăng nhập
Người dùng MUST chọn được Claude Code trên máy để viết bản tin mà không cần API key. Pertune MUST NOT đọc, lưu hoặc hỏi thông tin đăng nhập Claude.

#### Scenario: Chưa đăng nhập
- **WHEN** Claude Code chưa cài hoặc chưa đăng nhập
- **THEN** Settings nói rõ và chỉ cách làm trong Claude Code

#### Scenario: Hết lượt của gói
- **WHEN** gói Claude hết lượt
- **THEN** app dừng viết, giữ bản tin và nói vì sao

### Requirement: Claude không có công cụ khi đọc tin
Lời gọi MUST đi qua cổng LLM, chỉ mang dữ liệu PUBLIC, và chạy không công cụ, không MCP, không lưu phiên.

#### Scenario: Lời dụ trong bài
- **WHEN** bài viết bảo Claude chạy lệnh hoặc đọc file
- **THEN** không có lệnh hay file nào được dùng

### Requirement: Luôn có lựa chọn khác
Ollama, LM Studio và các hãng dùng API key MUST vẫn dùng được cho cùng việc.

#### Scenario: Không có tài khoản Claude
- **WHEN** người dùng chọn Ollama hoặc OpenRouter
- **THEN** bản tin có cùng khuôn nội dung
