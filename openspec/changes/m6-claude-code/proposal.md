# Proposal

## Why

M5 cho ghi, xếp giờ và theo việc bằng quy tắc. Ba việc quy tắc làm không tốt: tách một ghi chú họp lộn xộn, đọc tin tiếng Anh rồi ghép với việc tiếng Việt, và gợi ý hướng giải quyết. Người dùng muốn dùng Claude Code cho ba việc đó và gọi càng ít càng tốt.

Làm sau khi M5 đã merge.

## What Changes

- **Claude Code là phần AI cho việc của người dùng.** App gọi chương trình `claude` họ đã cài và đăng nhập. Tắt sẵn. Pertune không có nút đăng nhập và không đọc thông tin đăng nhập. Mặc định lời gọi tính vào gói Claude đang đăng nhập; ai muốn dùng API key của riêng mình thì chọn trong Settings.
- **Tách ghi chú thành việc:** một lần gọi. Mỗi mục trỏ về câu gốc, nhận, sửa hoặc bỏ riêng được.
- **Đọc giúp tôi:** một lần gọi cho cả tiêu đề tiếng Việt của bản tin và phần chỉ ra tin nào giúp được việc nào.
- **Tìm hướng giải quyết:** một lần gọi cho tối đa 3 hướng. Muốn có nguồn thì người dùng duyệt câu tìm, app tìm ở arXiv, GitHub, Hacker News mà không gọi AI thêm.
- **Xem đang chạy:** từng bước, thời gian, token; Dừng thật; sửa yêu cầu rồi chạy tiếp; lịch sử.
- **Xem trước khi gửi:** đúng nội dung, nơi nhận, token ước tính, ở mỗi lần bấm.
- **Hạn mức token mỗi tháng,** ban đầu 200.000, chạm thì dừng.
- **BREAKING:** cổng LLM thôi từ chối PRIVATE ở mọi hãng. PRIVATE đi được khi, và chỉ khi, người dùng vừa duyệt đúng nội dung đó cho đúng nơi nhận đó.

Không làm trong change này: AI chạy nền hoặc tự gọi lại; AI sửa tiêu đề khi ghi nhanh; dùng Ollama hay hãng khác cho ba việc trên (các cách đó vẫn dùng để thêm lĩnh vực); tìm web tổng quát; giao thẳng cho Orca; để Claude dùng công cụ.

## Capabilities

### New Capabilities
- `claude-code`: gọi Claude Code đã cài trên máy, không công cụ, dừng được.
- `ai-runs`: xem từng bước, dừng, chạy tiếp, lịch sử, duyệt trước khi gửi.
- `note-splitting`: tách ghi chú thành đề xuất.
- `news-matching`: đọc bản tin và ghép với việc.
- `solutions`: hướng giải quyết và tìm nguồn.

### Modified Capabilities
- `llm-gateway`: PRIVATE cần duyệt từng lần.
- `spending-limit`: thêm hạn mức token.
- `module-boundaries`: luật cho `assist` và `runs`.

## Impact

Module mới `assist` và `runs`, một migration chỉ thêm bảng, `llm` thêm một loại hãng chạy bằng tiến trình con, `api` và `web` thêm phần xem tiến trình. Không thêm thư viện.
