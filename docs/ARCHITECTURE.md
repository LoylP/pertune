# Pertune: kiến trúc

Trạng thái: **M6 đã có trong code.** Hướng đi theo quyết định [0007](decisions/0007-tu-doc-tin-sang-lam-viec.md), [0008](decisions/0008-claude-code-lam-phan-ai.md) và [0009](decisions/0009-giu-ban-tin-va-ghep-voi-viec.md). Phần đã chạy được: xem `STATE.md`.

## Lựa chọn chính
| Phần | Chọn | Vì sao |
|---|---|---|
| Backend, giao diện, dữ liệu | Như cũ: FastAPI, React, SQLite | Đang chạy tốt |
| Ô nhập và ghi chú | `textarea` và bảng gợi ý viết từ `ModelPicker` | Giữ đúng nguyên văn, hợp bộ gõ tiếng Việt, không thêm thư viện |
| Lịch tuần | Tự viết trong `web/src/calendar/` | Dời được bằng chuột, cảm ứng và phím mũi tên, không thêm thư viện |
| Đọc ngày giờ | Quy tắc tự viết trong `capture` | Quy ước tiếng Việt là của app, phải thử được từng câu |
| Xếp lịch | Hàm thuần trong `plan` | Lặp lại được và giải thích được |
| AI | Chương trình `claude` người dùng đã cài và đăng nhập, một lời gọi mỗi lần bấm | Không cần key, chất lượng tiếng Việt tốt, ít token |
| Tiến trình AI | Bước và kết quả ghi vào SQLite, trình duyệt hỏi lại mỗi nửa giây khi đang chạy | Tải lại trang vẫn đúng, không cần giữ kết nối dài |

## Module
```
web -> api -> capture, plan                     quy tắc, không mạng, không CSDL
          -> tasks -> store                     dữ liệu riêng tư, không mạng
          -> assist                             soạn chữ gửi đi, kiểm câu trả lời; không mạng
          -> runs                               bước, dừng, chạy tiếp; không mạng
          -> api/research -> collect            chỉ câu tìm đã duyệt
          -> llm -> claude                      PRIVATE, đã duyệt từng lần
          -> handoff
```

| Module | Việc | Mạng | Dữ liệu riêng tư | Nội dung lạ |
|---|---|---|---|---|
| `capture` | Đọc ngày giờ, thời lượng, ưu tiên, người. Trả về vị trí từng đoạn đã hiểu | Không | Chỉ câu đang gõ | Không |
| `plan` | Xếp khối, tính quá tải, lý do | Không | Có | Không |
| `tasks` | Việc, ghi chú, khối, đề xuất, hoàn tác | Không | Có | Không |
| `assist` | Tách ghi chú, ghép tin với việc, soạn hướng. Kiểm câu trả lời | Không, `api` đưa lời gọi vào | Có | Tiêu đề và đoạn trích của tin |
| `api/research.py` | Tìm trang theo câu đã duyệt, trả tên, link, nơi, tháng. Không đọc trang, không gọi AI | Không trực tiếp, `api` đưa vào | Không | Chỉ tên và link |
| `runs` | Chạy từng bước trong luồng riêng, dừng, báo bị ngắt | Không | Không, chỉ tên bước và thời gian | Không |
| `llm` | Cổng duy nhất, giữ key | Hãng đã cấu hình, hoặc qua tiến trình `claude` | Theo bảng nhãn dưới | Không lưu |
| `collect` | Tìm và tải trang, đọc bảng model, trong tiến trình riêng | Chỉ qua `net` | Chỉ câu tìm đã duyệt | Có |
| `net` | Luật kết nối: HTTPS, IP công khai, giới hạn thời gian và kích thước | Có | Không | Không đọc |
| `store` | SQLite, migration, sao lưu, xuất `public.db` | Không | Có | Chỉ giữ |
| `labels` | Nhãn PUBLIC, TOPIC, PRIVATE ([quyết định 0001](decisions/0001-module-labels.md)) | Không | Không | Không |
| `mcp` | MCP server chỉ đọc, chỉ mở `public.db` | Trả dữ liệu cho Claude | Không | Chỉ giữ |
| `handoff` | Soạn bản giao việc | Không | Chỉ chữ người dùng và link | Không |

Không phần nào có đủ ba khả năng: đọc dữ liệu riêng tư, đọc nội dung lạ, gửi ra Internet.

- `api/research.py` không import được `tasks`, `store` phần việc, hay `assist`. `assist` không import được `llm`, `net`, `collect`. import-linter giữ các luật này, mỗi luật có một test cố ý vi phạm. Các phần này được nối ở `api/assistant.py`, và phần nối cũng không import được thư viện chạy chương trình.
- Bước ghép tin thấy tên việc cùng tiêu đề và đoạn trích đã làm sạch. Nó cũng không có công cụ, chỉ trả mã bài và một câu; mã lạ bị bỏ. Nó không tạo hay sửa việc.
- `collect` tự lấy tin như bản cũ, trong tiến trình riêng, không thấy việc.
- Bước soạn hướng **không có công cụ, không tự mở mạng, và không thấy trang web nào**. Trang tìm được hiện riêng, không quay lại Claude. Kết quả chỉ là đề xuất bằng chữ. Link không bao giờ lấy từ chữ model viết.

## Nhãn dữ liệu
| Nhãn | Ví dụ | Model trên máy | Model trên mạng |
|---|---|---|---|
| PUBLIC | Trang web, bảng model | Được | Được |
| TOPIC | Câu tìm kiếm đã duyệt | Được | Hãng và model đã duyệt |
| PRIVATE | Việc, ghi chú, lịch, tên người | Chưa mở: chưa việc nào cần | Chỉ Claude Code, chỉ với `Consent` |

- **Trên máy** nghĩa là Ollama ở 127.0.0.1 và Ollama trả lời rằng model không chạy ở nơi khác. LM Studio và địa chỉ tuỳ chỉnh chưa xác nhận được, nên được coi là trên mạng.
- **`Consent`** gắn với mã băm của đúng nội dung, hãng, địa chỉ, model, và dùng một lần. Đổi một chữ là phải duyệt lại. Không có model dự phòng cho PRIVATE.
- Claude Code chạy trên máy nhưng gửi tới Anthropic, nên là **trên mạng** và cần `Consent`. Chạy tiếp sau khi dừng cần `Consent` mới.
- Mỗi lần gửi được ghi vào `sends`.

## Cổng LLM: phần thêm
- **Claude Code:** gọi `claude -p` với lời hệ thống riêng, không công cụ, không MCP, không đọc cấu hình, không lưu phiên, trong thư mục trống. Nội dung đưa qua stdin, không nằm trong tham số lệnh. API key trong môi trường chỉ được chuyển khi người dùng chọn trả bằng key. Không đọc file đăng nhập.
- Kết quả là mỗi dòng một mục, nên dừng giữa chừng vẫn giữ được mục đã xong. Dừng bằng SIGINT, không thoát thì SIGTERM rồi SIGKILL cả nhóm tiến trình.
- Không có model dự phòng và không tự gọi lại. Hạn mức tháng tính bằng token.
- Giữ chỗ token trước khi gọi. Bị dừng thì ghi số ước tính, vì Claude Code báo 0.
- Tiền: lời gọi bị dừng tính theo mức cao nhất đã giữ chỗ, trừ khi hãng báo số thật. Khi mở app, dọn các khoản giữ chỗ còn treo.

## Lượt chạy
- Một lượt là danh sách bước cố định do code khai báo. Model không tự chọn công cụ.
- Mỗi lượt có mã băm của ghi chú và yêu cầu. Mã không đổi thì chạy tiếp từ câu chưa xong, đổi thì gửi lại từ đầu.
- Câu trả lời được đọc và kiểm từng dòng ngay khi tới. Dòng không đạt thì bỏ và đếm.
- Trạng thái: đang chạy, đã dừng, lỗi, xong, bị ngắt.
- Người dùng nhận hay bỏ một đề xuất là một hành động hoàn tác được, lưu ở bảng `decisions`.
- Lịch sử nằm trong CSDL riêng tư, không có key, xoá được. Nhật ký chung không chứa nội dung.

## Ô nhập
- Lời gốc lưu nguyên văn. `@` lưu mã của mục được nhắc và vị trí. Sửa chữ trong tên thì liên kết được gỡ.
- Thứ tự đọc: che link và email, ngày và giờ, thời lượng, ưu tiên, người, phần còn lại là tiêu đề.
- Mọi phím điều khiển bỏ qua khi `isComposing` hoặc mã phím 229.
- `App.tsx` không được gỡ trang khi mất kết nối trong chốc lát, vì sẽ mất chữ đang gõ.

## Xếp lịch
1. Lấy giờ làm việc, trừ khối cố định, khối đã nhận và khoảng nghỉ.
2. Xếp thứ tự việc: việc có giờ người dùng đã nói, rồi việc gấp, rồi hạn hoặc ngày định làm gần nhất, rồi việc cũ hơn.
3. Đặt vào chỗ trống sớm nhất đủ dài, theo bước 15 phút. Việc dài hơn 90 phút được chia, mỗi phần ít nhất 30 phút.
4. Việc không vừa thì thử việc nhỏ hơn kế tiếp, rồi báo việc còn thiếu chỗ.
5. Giữ trống 20% mỗi ngày cho việc phát sinh.

Lý do lưu dạng mã và số liệu, không lưu câu chữ. Giờ cố định lưu theo giờ địa phương.

## Hoàn tác và sao lưu
- Mỗi hành động ghi giá trị trước và sau trong cùng giao dịch với thay đổi. Hoàn tác từ chối nếu mục đó đã bị sửa tiếp.
- Mỗi ngày mở app sao lưu một lần, giữ 14 bản hằng ngày. Bản sao lưu trước khi nâng cấp không tự xoá.
- Xoá hẳn một ghi chú không xoá nó khỏi bản sao lưu cũ. App nói rõ và có nút xoá bản sao lưu.

## Giao diện và ngôn ngữ
- `web/src/theme.css` khai mọi màu, chữ và bo góc; `ui.tsx` có các phần dùng chung. `theme.test.tsx` kiểm tra tương phản ở nền sáng và tối.
- Chữ giao diện viết trong `t("…")`, bản tiếng Anh ở `web/src/words.ts`. Nội dung người dùng không qua `t()` và không tự dịch.
- Trình duyệt không tải gì từ mạng.

## MCP server
- `store` xuất riêng một file `public.db` chỉ gồm bản ghi PUBLIC. Tiến trình `mcp` mở file này ở chế độ chỉ đọc. Nhờ vậy lỗi lọc trong code MCP cũng không làm lộ dữ liệu riêng tư.
- `public.db` được dựng mới từ danh sách cột được phép, không sao chép CSDL chính. Tắt mặc định; tắt đi thì file bị xoá.
- Tin chỉ được xuất khi lấy từ nguồn có sẵn với từ khoá gốc. Tin từ nguồn hoặc từ khoá của người dùng nói lên sở thích, dù bài viết là công khai.
- Điều còn lộ: một nguồn có sẵn vắng hẳn thì Claude có thể đoán là người dùng đã tắt nó.
- `mcp` không import thư viện mạng hay chạy chương trình khác, và không ghi lại câu hỏi. Bảng trong file khai ở `store/public.py`, `mcp/data.py` đọc theo; đổi thì đổi cả hai.
- Không xuất điểm xếp hạng, thứ tự thẻ, thẻ đã chọn, lịch sử đọc.
- Nội dung tin trả về được ghi rõ là tài liệu từ nguồn ngoài, kèm link và ngày.
- Hai công cụ giữ nguyên: tìm tin và tra model mạnh. Gợi ý ghép với việc không bao giờ xuất ra đây.

## Giao việc cho Orca
- M5 có mức sao chép. Phần gọi Orca CLI dưới đây là M7.
- Bản giao việc chỉ gồm link và lời người dùng viết. Chữ AI viết dựa trên trang web không vào đây, kể cả khi đã nhận. Không chép tiêu đề, tóm tắt hoặc nội dung bài, vì agent nhận việc có quyền sửa repo.
- Gọi `orca repo list` và `orca worktree create` với `--repo`, `--name`, `--agent claude`, `--prompt`. Truyền tham số dạng mảng, không ghép chuỗi shell. Tên worktree chỉ gồm chữ, số, gạch ngang.
- Danh sách repo được phép nằm trong Settings, mặc định trống. Kiểm tra ở backend, không chỉ ở giao diện.
- Khoá mẫu yêu cầu: đọc trước, trình kế hoạch, chờ duyệt, mở PR, không merge.
- Mỗi lần bấm gửi tạo đúng một worktree, bấm hai lần không tạo hai.
- Rủi ro còn lại: agent ở repo đích vẫn tự đọc link lạ. Vì vậy Orca phải để quyền Manual, và người dùng duyệt kế hoạch trước.

## Nơi lưu
- Dữ liệu nằm ngoài repo: `~/Library/Application Support/pertune/` trên macOS, `~/.local/share/pertune/` trên Linux. Quyền 0700, file 0600.
- CSDL chưa mã hoá riêng, dựa vào mã hoá ổ đĩa. App nhắc nếu chưa bật FileVault.
- Key: Keychain hoặc kho khoá tương đương.

## Harness của pipeline
Mỗi pipeline khai báo: đầu vào, nhãn, tool, thời gian, số bước, hạn mức tiền, schema đầu ra.
Thứ tự: kiểm tra đầu vào, kiểm tra nhãn, chạy trong giới hạn, kiểm tra schema và link, ghi nhật ký.
- LLM đọc bài viết thì không có tool. Link trong kết quả phải có trong nguồn đã thu thập.
- Nhật ký không chứa prompt, key hoặc dữ liệu PRIVATE.
- Đối chiếu rủi ro với OWASP Top 10 for Agentic Applications khi thêm agent hoặc tool.

## Bảo mật app
127.0.0.1, kiểm tra Host và Origin, token phiên, CSP chặt, làm sạch HTML và Markdown, không tự tải ảnh ngoài. URL tuỳ chỉnh: HTTPS trừ 127.0.0.1, không theo chuyển hướng sang máy khác, chặn IP nội bộ.

## Chất lượng và phát hành
- Python: Ruff, Pyright, Pytest. Web: ESLint, TypeScript, Vitest, Playwright.
- Một lệnh kiểm tra chung, CI chạy đúng lệnh đó.
- SemVer. Tag trên `main` khi CI xanh thì tạo bản phát hành. Cập nhật trên máy: `scripts/update.py` sao lưu, lấy bản mới, mở thử trên bản sao dữ liệu, lỗi thì về commit cũ. App khoá `pertune.lock` khi chạy.

## Chưa kiểm chứng
- Máy 16 GB RAM chạy Docker cùng Ollama có đủ nhanh không.
- Orca CLI có gọi được từ tiến trình backend, và có báo khi agent làm xong không. Không thì theo dõi bằng PR trên GitHub.
- Bộ gõ tiếng Việt thật (EVKey, OpenKey, Unikey) với ô nhập. Mới thử bằng giả lập.
- Model trên máy nào viết lại tiếng Việt mà không rơi ý.
- Lời gọi `claude -p` bị dừng giữa chừng có bị tính vào hạn mức gói không. Claude Code báo 0 token, nên app ghi số ước tính.
