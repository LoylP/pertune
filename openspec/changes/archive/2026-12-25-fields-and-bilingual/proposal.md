# Proposal

## Why

Anthropic không cho ứng dụng bên thứ ba dùng gói Claude thay người dùng, nên cách gọi tài khoản Claude từ app không vững. Người dùng đề nghị tách hai cách dùng. Ngoài ra các trang ngoài bản tin chưa được thiết kế thật, và tin tức chưa trả lời câu quan trọng hơn: trong nghề của tôi, AI giải được bài toán nào, bằng cách nào.

## What Changes

- **Cách 1, app trên máy:** AI chỉ gồm API key và model tự chạy. **BREAKING:** gỡ phần gọi tài khoản Claude đã làm trong PR #7, chưa phát hành.
- **Cách 2, skill cho khung chat AI:** một gói gồm hướng dẫn, khuôn dữ liệu, bộ kiểm tra và trang đã thiết kế sẵn. Claude, ChatGPT hoặc Gemini đọc gói, tự tìm tin, điền dữ liệu và đăng trang ngay tại đó, bằng tài khoản của người dùng.
- **Lĩnh vực:** mỗi lĩnh vực gồm bài toán, cách làm, công cụ, model đang mạnh, và ai đã đo. Có sẵn Xây dựng, Văn phòng, Kiếm tiền với AI. Thêm được lĩnh vực bất kỳ. Hai cách dùng chung một khuôn, nên lĩnh vực làm trong Claude nhập được vào app.
- **Song ngữ:** Việt và Anh cùng lúc, hoặc một thứ tiếng. Chọn cặp khác trong Settings.
- **Thiết kế lại** Tin mới, Model mạnh, Kho, Mức dùng AI, Settings.
- **BREAKING:** câu tìm và trang về lĩnh vực được gửi tới hãng AI mà người dùng đã thấy tên và bấm đồng ý. Trước đây chỉ OpenRouter hoặc model trên máy.

Không làm: đăng nhập Claude trong app, app tự gửi dữ liệu sang khung chat, dịch nút và menu ngoài Việt và Anh, chia sẻ lĩnh vực qua MCP.

## Capabilities

### New Capabilities
- `chat-skill`: gói skill dựng Pertune trong khung chat AI.
- `fields`: bài toán, cách làm, công cụ, model và bằng chứng theo lĩnh vực.
- `bilingual`: nội dung hai ngôn ngữ và ngôn ngữ giao diện.
- `app-pages`: Tin mới, Model mạnh, Kho, Mức dùng AI.

### Modified Capabilities
- `llm-gateway`: ngoại lệ cho lĩnh vực đã duyệt.
- `interface-design`: Settings chia mục mới.

`claude-account` của `news-boxes` chưa lưu trữ, nên bỏ thẳng trong change đó.

## Impact

`llm`, `net`, `store` (một migration), `api`, `web`, module mới `fields`, thư mục mới `skills/pertune`. Không thêm thư viện. Làm tiếp trên nhánh của PR #7.
