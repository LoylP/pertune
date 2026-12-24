# Design

Bản mẫu bấm được đã gửi trong chat, dùng tin thật ngày 2026-12-24.

## Vì sao không dùng MCP Sampling
Đặc tả MCP ghi Sampling đã deprecated từ bản `2026-07-28`, và phần triển khai mới không nên dùng. Sampling cũng chỉ chạy khi người dùng đang mở Claude, nên không viết sẵn bản tin buổi sáng được.

## Dùng tài khoản Claude
- `llm` gọi `claude -p` bằng mảng tham số, nội dung qua stdin: `--output-format json --tools "" --strict-mcp-config --setting-sources "" --no-session-persistence`, trong thư mục trống, có giới hạn thời gian. Nội dung lạ vì vậy không có công cụ nào để dùng.
- Vẫn đi qua cổng LLM: kiểm tra nhãn, công tắc tắt AI, nhật ký token. Chỉ nhận PUBLIC. Không tính vào hạn mức tiền, nhưng Mức dùng AI ghi token.
- Pertune không đọc, không lưu, không hỏi mã đăng nhập. Chưa cài hoặc chưa đăng nhập thì chỉ cách làm trong Claude Code.
- **Điểm chưa chắc:** trang Legal and compliance của Claude Code cấm ứng dụng bên thứ ba chuyển yêu cầu qua gói Free, Pro, Max, Ultra thay cho người dùng, nhưng cũng nói không cấm người dùng tự đăng nhập Claude Code nguyên bản. Không có câu nào nói thẳng về app mã nguồn mở gọi `claude -p` trên máy người dùng. Vì vậy phần này tắt sẵn, người dùng tự bật, nói rõ điều này, và luôn có Ollama hoặc API key thay thế.

## Số đo thử ngày 2026-12-24
- 132 tin trong 3 ngày, 56 tin trong 24 giờ qua, nên đủ cho 25 box.
- Tải 132 trang và lấy tin hết 19 giây. Đa số trang đọc được; Ars Technica trả 405, một số bài Hacker News không có trang ngoài. Khi đó dùng nội dung trong RSS.
- Claude Code với Sonnet viết thử 25 tin khi gộp nhiều bài một lượt: 25 giây, khoảng 47.000 token.
- Bản làm thật gọi mỗi bài một lượt để lời dụ trong một bài không chạm bài khác, 4 bài cùng lúc: 40 tin hết 86 giây, 113.000 token vào và 43.000 token ra.

## Nội dung và ảnh
- Trang bài đọc bằng `net` trong tiến trình `collect`, lấy đoạn chữ, tối đa 6.000 ký tự. Không chạy script. Không thêm thư viện.
- Ảnh `og:image` tối đa 4 MB, chỉ JPEG, PNG, WebP, GIF, lưu trên máy, xoá cùng tin. Tải cho mọi tin từ nguồn có sẵn nên trang báo không biết người dùng xem tin nào. Trình duyệt chỉ lấy ảnh từ 127.0.0.1. Không có ảnh thì box hiện con số đáng nhớ trên nền màu.
- Ảnh và bài chỉ để đọc riêng: không vào `public.db`, không vào repo.

## Khuôn AI trả về
`title` 45 ký tự, `line` 80, `short` 40, `hook` 14, `hook_note` 60, `value` 1 câu, `points` 3 ý, `facts` 3 tới 5 cặp, `keywords` 3 tới 5, `kind`. Kiểm tra như hiện nay: số phải có trong bài, không link, đủ tiếng Việt. Một ý sai thì bỏ ý đó; tiêu đề sai thì bỏ cả thẻ. Từ khoá tô sáng là dấu trong dữ liệu, giao diện không nhận HTML.

## Khi không có AI
Vẫn 25 box: tiêu đề và đoạn trích gốc, loại tin đoán bằng quy tắc, từ khoá là từ người dùng theo dõi. Chi tiết không có "vì sao đáng để ý".

## Bật AI giữa ngày
Danh sách đã chốt bằng chữ gốc thì AI viết xong cũng không khớp hết, vì AI không được biết người dùng xem tin nào. App mời người dùng đổi bản tin; tin đã xem được giữ.

## Cỡ màn hình
Từ 1200 điểm ảnh: 5 và 10 cột. Hẹp hơn: box lớn xếp 3 và 2, box nhỏ 5 cột. Điện thoại: 1 và 2 cột.
