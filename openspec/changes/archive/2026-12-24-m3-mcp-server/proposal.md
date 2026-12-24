# Proposal

## Why

Pertune đã có tin và bảng model, nhưng phải mở app mới xem được. M3 cho Claude trên máy bạn hỏi thẳng Pertune, ví dụ "Tuần này có gì mới về AI agent?". Pertune chỉ đưa dữ liệu công khai, còn Claude là bên đọc và trả lời.

## What Changes

Bạn sẽ thấy:
- **Settings → Claude**: công tắc **Cho Claude hỏi Pertune**, mặc định tắt. Bật lên thì hiện một lệnh để sao chép và dán vào Terminal một lần.
- Trong Claude Code, hỏi bằng tiếng Việt. Claude có hai công cụ: **tìm tin** và **tra model mạnh** theo loại việc. Câu trả lời kèm link nguồn và ngày.
- Lời nhắc có sẵn **Tóm tắt tuần**, và mục **Tin mới nhất** để đính vào câu hỏi.
- Hỏi được cả khi app Pertune đang tắt. Khi đó Claude thấy tin của lần lấy gần nhất và biết tin mới đến ngày nào.
- **Bản demo** với dữ liệu hư cấu, để người khác clone repo về thử ngay.

Bên dưới:
- App chép riêng phần công khai ra file `public.db`. MCP server chỉ được đưa file này, không biết CSDL chính ở đâu.
- Tắt công tắc thì `public.db` bị xoá.

**Claude sẽ không thấy hai loại tin**, vì chúng để lộ sở thích của bạn:
- Tin chỉ có ở nguồn bạn tự thêm.
- Tin lấy khi nguồn đang dùng từ khoá do bạn đặt.

Không làm trong M3:
- Cho Claude đổi bất cứ thứ gì trong Pertune.
- Claude trên web hoặc điện thoại: cần mở Pertune ra mạng. Claude Desktop: lệnh chạy giống nhau, nhưng máy bạn chưa cài nên tôi không thử được.
- Xem câu chuyện (sau M4). Tự sửa cấu hình của Claude: bạn là người chạy lệnh.

## Capabilities

### New Capabilities
- `public-export`: cái gì được chép ra `public.db`, khi nào, và cái gì không bao giờ.
- `mcp-server`: công cụ, tài nguyên, lời nhắc và giới hạn khi Claude hỏi.

### Modified Capabilities
- `module-boundaries`: `mcp` không tự mở kết nối mạng.

## Impact

- Thư viện mới: `mcp` 2.3.0, SDK chính thức. Nó kéo theo 12 gói, trên macOS là 15. Xem `design.md`.
- Đổi cấu trúc CSDL một bước, có sao lưu. Lần lấy tin đầu tiên sau khi cập nhật sẽ tải lại mọi nguồn.
- Pertune không gọi AI. Hỏi qua Claude thì dùng gói Claude của bạn, và nội dung tin trả về được gửi tới Anthropic.
- Khi làm xong, tôi muốn hỏi thử một hai câu bằng Claude Code trên máy bạn với dữ liệu demo. Việc này dùng một ít hạn mức gói Claude của bạn.
