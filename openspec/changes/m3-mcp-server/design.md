# Design

## Context

`mcp` không được import module nào khác của Pertune. Đã thử ngày 2026-12-24 với một server tối giản, SDK 2.3.0:

| Điều | Kết quả |
|---|---|
| Bản SDK | 2.4.1 ra 2026-12-23 và 2.4.0 ra 2026-12-18, vướng luật 14 ngày. 2.3.0 ra 2026-10-02 |
| Kết nối qua STDIO | 0,3 giây, khoảng 70 MB RAM, không mở kết nối mạng nào |
| Phiên bản giao thức | Trả lời được cả 2026-07-28, 2025-11-25 và 2025-06-18 |
| Claude trên máy | Có Claude Code 2.1.358, có lệnh `claude mcp add`. Không thấy Claude Desktop |

Chưa thử: Claude Code thật kết nối tới server này.

## Goals / Non-Goals

**Goals:** lỗi trong code MCP cũng không lộ được dữ liệu riêng tư, vì file nó mở không chứa thứ đó.

**Non-Goals:** ngăn chương trình khác chạy bằng cùng tài khoản đọc CSDL chính. Giao thức HTTP. Đăng nhập.

## Decisions

### 1. Xuất theo danh sách được phép
`store` tạo `public.db` mới từ đầu với bảng riêng, chỉ chép từng cột được nêu tên. Không sao chép CSDL chính rồi xoá bớt, vì phần đã xoá có thể còn nằm trong file.

| Chép | Không chép |
|---|---|
| Tiêu đề, link, đoạn trích, ngày đăng của tin có nhãn đúng bằng PUBLIC | Tin có nhãn khác hoặc thiếu nhãn |
| Tên nguồn có sẵn | Nguồn tự thêm, từ khoá, nguồn nào đang bật |
| Bảng model, nguồn, giấy phép, ngày | Lần chạy, lỗi, cài đặt, mức dùng AI |

Tin không ghi ngày đăng thì để trống ngày: thời điểm app đọc được cho biết lúc bạn dùng máy.

### 2. Từ khoá cũng lộ sở thích
Nếu bạn đặt từ khoá "robot" cho một nguồn, mọi tin còn lại của nguồn đó đều nói về robot. Vì vậy mỗi lần ghi tin, app ghi thêm là lấy với từ khoá gốc hay từ khoá của bạn. Chỉ loại đầu được xuất. Tin đã có trước khi nâng cấp chưa có dấu này nên không được xuất, cho đến khi lấy lại; bước nâng cấp xoá `ETag` để lần sau tải lại hết.

Điều còn lộ: nếu một nguồn có sẵn vắng hẳn trong kết quả, Claude có thể đoán là bạn đã tắt nó. Tôi chấp nhận mức này.

### 3. Khi nào xuất
Khi bật công tắc, sau mỗi lần pipeline chạy xong, khi mở app, và khi xoá nguồn. Ghi ra file tạm quyền 0600 rồi đổi tên, nên Claude không bao giờ đọc phải file dở. File nằm trong thư mục riêng `public/`.

### 4. Tiến trình `mcp`
Lệnh đăng ký: `claude mcp add --scope user pertune -- <python của Pertune> -I -m pertune.mcp <đường dẫn public.db>`. App điền sẵn đường dẫn. Server mở file ở chế độ chỉ đọc cho từng câu hỏi rồi đóng, nên thấy ngay dữ liệu mới. Không có file thì trả lời "Pertune đang tắt chia sẻ", không tự tìm chỗ khác.

### 5. Công cụ
| Tên | Nhận | Trả |
|---|---|---|
| `search_news` | Các từ cần tìm, số ngày (1–90, mặc định 7), nguồn, số tin (tối đa 50) | Tin, link, nguồn, ngày, tin mới nhất đến ngày nào |
| `top_models` | Loại việc | 10 model, điểm, nguồn, giấy phép, ngày |

Tin khớp bất kỳ từ nào, khớp nhiều từ thì đứng trước. Phần lớn tin là tiếng Anh, nên mô tả công cụ dặn Claude tìm bằng cả từ tiếng Anh. Cả hai công cụ khai báo là chỉ đọc. Câu hỏi không được ghi lại.

### 6. Nội dung lạ
Mỗi kết quả ghi rõ đây là tài liệu từ nguồn ngoài, không phải chỉ dẫn, và mỗi tin là một trường riêng chứ không ghép vào câu văn. Việc này giảm chứ không loại được rủi ro: Claude Code có công cụ mạnh khác, nên hãy để nó hỏi trước khi sửa file hoặc chạy lệnh.

### 7. Demo
`python -m pertune.mcp --demo` dựng dữ liệu hư cấu trong bộ nhớ từ một file đi kèm. `make mcp-demo` in lệnh đăng ký với tên `pertune-demo`, nên không lẫn với bản thật.

### 8. Thư viện
| Thư viện | Bản | Ngày | Giấy phép | Để làm gì |
|---|---|---|---|---|
| mcp | 2.3.0 | 2026-10-02 | MIT | SDK chính thức, lo cả giao thức cũ và mới |

Kéo theo 12 gói mới: `mcp-types`, `jsonschema`, `jsonschema-specifications`, `referencing`, `rpds-py`, `attrs`, `pyjwt`, `truststore` (MIT); `httpx2`, `httpcore2`, `sse-starlette` (BSD-3-Clause); `python-multipart` (Apache-2.0). Trên macOS thêm `cryptography`, `cffi`, `pycparser`, vốn đã có trên Linux. SDK cần phần HTTP dù Pertune chỉ dùng STDIO. `httpx2` vào theo SDK; code của Pertune vẫn không dùng nó.

Đã cân nhắc tự viết STDIO: không thêm gói nào, nhưng giao thức vừa đổi lớn vào tháng 7, tự theo sẽ tốn công và dễ sai.

## Risks / Trade-offs

- [Người dùng hỏi về nguồn tự thêm mà Claude không thấy] → Settings nói rõ có bao nhiêu nguồn không được đưa cho Claude, và vì sao.
- [Chuyển thư mục repo thì lệnh đăng ký hỏng] → Settings luôn hiện lệnh đúng để chạy lại.
- [Dữ liệu cũ khi lâu không mở app] → Mỗi câu trả lời kèm ngày của tin mới nhất.

## Migration Plan

Thêm một cột đánh dấu, có sao lưu. Công tắc mặc định tắt nên không có gì được xuất trước khi bạn bật.
