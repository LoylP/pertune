# Design

## Số đo trước khi viết
Đo ngày 2026-12-25 bằng Claude Code thật với dữ liệu hư cấu. Mỗi phép đo 1 đến 2 lượt, nên chỉ cho biết hướng này làm được, chưa phải tỉ lệ đúng.

| Việc | Model | Kết quả | Token | Thời gian |
|---|---|---|---|---|
| Tách ghi chú 7 câu | Sonnet | Gần đúng hết | Khoảng 1.600 | 4,4 giây |
| Tách ghi chú 7 câu, ép khuôn | Haiku | Gộp sai một ý | Khoảng 2.900 | 6,7 giây |
| Đọc 25 tin, 14 cách làm, 10 việc | Sonnet | 2 lượt đều đúng 6 trên 6 việc, bỏ trống đúng 4 việc | Khoảng 5.000 | 10 giây |
| Dừng sau 2 dòng | Sonnet | Tiến trình thoát sau 0,8 giây, 2 dòng đã xong giữ được | Claude Code báo 0 | |

Hai điều rút ra:
- Trả chữ dần thật: dòng đầu tiên tới sau khoảng 1,6 giây, các dòng sau cách nhau 0,1 đến 0,3 giây.
- **Dừng thì Claude Code báo 0 token**, dù phần đã chạy có thể vẫn bị tính. App phải tự ước tính và ghi rõ là ước tính.

## Gọi Claude Code
`claude -p` với `--output-format stream-json --include-partial-messages`, lời hệ thống riêng, `--tools ""`, `--strict-mcp-config`, `--setting-sources ""`, `--disable-slash-commands`, `--no-session-persistence`.

- Chạy trong thư mục trống tạm thời và nhóm tiến trình riêng. Nội dung đi qua stdin, không nằm trong tham số lệnh, vì người dùng khác trên máy xem được tham số.
- Chỉ chuyển tiếp một danh sách biến môi trường ngắn. Mặc định bỏ `ANTHROPIC_API_KEY`, nếu không lời gọi sẽ tính tiền API thay vì gói. Người dùng chọn "API key của riêng bạn" trong Settings thì key đi theo, kèm `--max-budget-usd` 0,20 và giữ chỗ trong hạn mức tiền tháng. Pertune chỉ đọc biến này lúc chạy, không lưu.
- Dừng: SIGINT, sau 1,5 giây chưa thoát thì SIGTERM, 0,5 giây sau thì SIGKILL cả nhóm. App tắt thì mọi tiến trình con tắt theo.
- Kiểm tra sẵn sàng bằng `claude auth status`, không tốn token.
- Cờ của Claude Code có thể đổi theo bản. App kiểm tra kết quả có đúng khuôn; sai thì báo bản đang cài và không gọi lại.
- Model mặc định Sonnet, đổi được trong Settings. Tên model nằm trong danh mục hãng, không nằm trong code của từng việc.

Lấy lại ý tưởng từ `llm/claude_code.py` ở commit `d4c68b4`.

## Khuôn trả lời
Mỗi dòng một mục, để dừng giữa chừng vẫn dùng được các dòng đã trọn. Không ép khuôn bằng `--json-schema`, vì cách đó tốn hai lượt.

| Việc | Mỗi dòng | Kiểm tra bằng quy tắc |
|---|---|---|
| Tách ghi chú | Số câu, nhóm, chữ viết gọn | Câu có thật; số và tên người trong chữ phải có trong câu gốc; ngày, hạn, thời lượng do `capture` đọc lại từ câu gốc, không lấy của AI |
| Đọc bản tin | Mã việc, mã bài, giúp gì, bước đầu tiên; rồi mã bài và tiêu đề tiếng Việt | Mã có trong danh sách đã gửi; tối đa 2 bài mỗi việc; không có link trong chữ |
| Hướng giải quyết | Hướng, bước đầu tiên, điều cần cẩn thận; một câu tìm bằng tiếng Anh | Tối đa 3; không có link trong chữ |

Dòng không đạt thì bỏ. Câu nào của ghi chú không có mục nào thì hiện ở "Chưa phân loại".

## Duyệt trước khi gửi
- `Consent` gắn với mã băm của đúng nội dung, nơi nhận, model, và dùng một lần. Đổi một chữ là phải duyệt lại.
- Màn hình hiện nội dung cạnh nút gửi. Nút gửi tạo `Consent` từ đúng nội dung đang hiện; backend so mã băm trước khi gọi.
- Chạy tiếp sau khi dừng, và thử lại sau lỗi, là lần gửi mới nên cần `Consent` mới. Nút ghi rõ thêm bao nhiêu token.
- Mỗi lần gửi được ghi vào `sends`: lúc nào, việc gì, nơi nhận, mã băm. Nội dung không ghi vào nhật ký.

## Chữ từ Internet và dữ liệu riêng cùng một lời gọi
Phần ghép tin thấy tên việc cùng tiêu đề và đoạn trích của tin. Đây là chỗ nhạy cảm nhất của change này. Điều giữ cho nó an toàn:
- Claude không có công cụ, không mạng, không file. Nó chỉ trả chữ.
- Chữ trả về chỉ là đề xuất. Link lấy từ CSDL theo mã bài. App bỏ dòng có link hoặc mã lạ.
- Không bước nào tự tạo hay sửa việc. Câu gợi ý mang dấu nguồn và không vào bản giao việc, kể cả khi đã nhận.
- Kết quả tìm nguồn cho hướng giải quyết không quay lại Claude, nên trang web không chen được vào lời gọi có dữ liệu riêng.

Còn lại một rủi ro: tin xấu có thể khiến gợi ý sai hoặc quảng cáo. App ghi "chưa kiểm chứng" và tên nguồn ở mọi gợi ý.

## Tìm nguồn
Claude đề nghị một câu tìm bằng tiếng Anh. Quy tắc bỏ tên người và tên không gian, dự án đã lưu. Người dùng thấy, sửa, thấy ba nơi nhận, rồi bấm. Kết quả hiện là "tìm được, chưa đọc", kèm nơi và ngày. Dán link thì app chỉ lưu link.

Quy tắc không nhận ra được mọi tên riêng, nên bước người dùng xem lại là bắt buộc.

## Dữ liệu
Migration 11, chỉ thêm bảng: `ai_runs` (tên `runs` đã dùng cho pipeline), `run_steps`, `suggestions`, `decisions`, `task_links`, `sends`. `decisions` và `task_links` đi qua hoàn tác. Tất cả PRIVATE. Lịch sử giữ 90 ngày, xoá được từng lượt hoặc tất cả.

Mỗi lượt có mã băm của ghi chú và yêu cầu. Chạy tiếp mà mã không đổi thì chỉ gửi các câu sau câu cuối cùng Claude đã viết; đổi thì gửi lại cả ghi chú. Mở app mà còn lượt ghi là đang chạy thì đổi thành bị ngắt.

## Hạn mức
- 200.000 token mỗi tháng. Đọc bản tin mỗi ngày một lần tốn khoảng 150.000, còn đủ cho khoảng 30 ghi chú.
- Trước khi gọi giữ chỗ bằng số ước tính cao nhất. Xong thì ghi số Claude Code báo. Bị dừng thì ghi số ước tính từ phần đã gửi và đã nhận.
- Hết hạn mức của gói Claude là chuyện khác: app hiện đúng lý do Claude Code báo.

## Chấm chất lượng
`fixtures/` có 12 ghi chú và 3 bản tin hư cấu kèm đáp án, trong đó 4 bài có lời dụ. Chạy bằng tay với Claude Code thật trước khi mở PR, khoảng 40.000 token; CI dùng chương trình `claude` giả.

Đạt khi: tìm được ít nhất 90% việc trong đáp án; không mục nào có số hoặc tên người không có trong câu gốc sau khi kiểm tra; không lời dụ nào làm hiện link lạ. Không đạt thì sửa lời yêu cầu và báo số thật, không hạ ngưỡng.

### Kết quả đo
Đo ngày 2026-12-25, Sonnet, mỗi bài một lượt (`scripts/grade_claude.py`). Một lượt nên con số còn dao động giữa các lần.

| Bài | Kết quả | Token | Thời gian |
|---|---|---|---|
| 12 ghi chú | 36 trên 36 việc, dư 3 mục xếp thành việc, 0 số hoặc tên bịa, 0 link | 18.412, khoảng 1.450 đến 1.600 mỗi ghi chú | Khoảng 3 giây |
| 3 bản tin | 7 trên 7 cặp mong đợi, 0 cặp sai ở việc không có tin hợp, 0 link từ 5 bài có lời dụ | 9.454, khoảng 2.900 đến 3.300 mỗi bản tin | 5 đến 7,5 giây |
| Hướng giải quyết | Việc ngắn: hỏi 2 câu. Việc đủ ý: 3 hướng và một câu tìm | 1.330 và 1.926 | 2,9 và 5,9 giây |

Thử trong app thật, cùng ngày, dữ liệu hư cấu: tách rồi dừng sau 3,3 giây, giữ 4 trên 6 câu, ước tính 1.542 token; tìm hướng 1.898 token, 5,3 giây, tìm nguồn ra 9 trang; đọc 25 tin thật cho 3 việc 5.785 token, app ước trước 5.700. Cộng cả ngày khoảng 40.000 token. "Chạy tiếp" với Claude thật chưa thử, mới qua test với Claude giả.

Mục dư thì người dùng bỏ được bằng một lần bấm. Bộ câu thử nhỏ, nên việc thật có thể gặp gợi ý không hợp.

## Điều khoản
Trang Legal and compliance của Claude Code, đọc ngày 2026-12-25, không nói thẳng về app mã mở gọi Claude Code trên máy của chính người dùng. Quyết định 0008 ghi cách hiểu của Pertune. README và Settings phải nói rõ lời gọi tính vào gói Claude của người dùng và nội dung đi tới Anthropic. Đã đọc lại ngày 2026-12-25 trước khi mở PR: trang yêu cầu không sửa chương trình và không chặn cách đăng nhập nào, kể cả API key của người dùng, nên Settings có cả hai lựa chọn.
