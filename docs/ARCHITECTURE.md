# Pertune: kiến trúc

Trạng thái: đang làm M1. Phần đã chạy được: xem `STATE.md`. Cập nhật cùng lúc với code.

## Lựa chọn chính
| Phần | Chọn | Vì sao |
|---|---|---|
| Backend | Python, FastAPI | Các engine muốn tận dụng phần lớn viết bằng Python |
| Giao diện | React, Vite, TypeScript, Tailwind. shadcn/ui: xem lại ở M4, theo [quyết định 0002](decisions/0002-chua-dung-shadcn.md) | Build ra file tĩnh, backend phục vụ luôn. Người dùng chỉ bật một chương trình |
| Dữ liệu | SQLite | Một người dùng, một file, dễ sao lưu |
| Kiểu dữ liệu | Client TypeScript sinh từ OpenAPI | Hai đầu không lệch nhau |
| Lấy tin | Horizon (MIT) trong container, chỉ bước lấy tin | Không tự viết lại bộ thu thập |
| MCP server | SDK Python chính thức của MCP, STDIO | Dùng chung mã với backend. Chạy thành tiến trình riêng |
| Giao việc | Orca CLI | Tạo worktree và mở Claude Code trong repo đích, không tự viết phần điều phối |
| Tham khảo | fastapi/full-stack-fastapi-template (MIT) | Mượn cấu trúc. Không lấy Postgres, đăng nhập, email |

Mọi lựa chọn đều phải kiểm tra lại khi làm. Đổi thì ghi quyết định trong `docs/decisions/`.

## Module
```
web ---> api ---> collect ---> cards ---> store <--- learn, tasks
                     |           |          |            |
                  engines       llm     public.db     handoff ---> Orca CLI ---> Claude Code ở repo khác
                                 |          |
                         hãng AI, Ollama   mcp ---> Claude
```

| Module | Việc | Mạng | Dữ liệu riêng tư |
|---|---|---|---|
| `web` | Giao diện | Chỉ API trên máy | Chỉ hiển thị |
| `api` | API, phiên, kiểm tra Host và Origin | 127.0.0.1 | Có |
| `collect` | Chạy engine, gọi API xếp hạng, chuẩn hoá thành `Item` | Có | Không |
| `cards` | Gộp trùng, gom câu chuyện, xếp hạng, tạo thẻ | Qua `llm` | Chỉ ở phần xếp hạng, tách khỏi phần gọi LLM |
| `llm` | Cổng LLM duy nhất, giữ key | Hãng đã cấu hình, và bảng giá công khai models.dev | Không |
| `learn` | Quan sát, phát hiện lệch, đề xuất | Không | Có |
| `tasks` | Task, ý tưởng, so khớp | Không | Có |
| `labels` | Nhãn PUBLIC, TOPIC, PRIVATE dùng chung ([quyết định 0001](decisions/0001-module-labels.md)) | Không | Không |
| `store` | SQLite, migration, sao lưu, xuất `public.db` | Không | Có |
| `mcp` | MCP server chỉ đọc, chỉ mở `public.db` | Trả dữ liệu cho Claude | Không, không có đường tới CSDL chính |
| `handoff` | Soạn bản giao việc, gọi Orca CLI, theo dõi PR | Qua Orca và GitHub CLI | Chỉ nội dung người dùng đã bấm gửi |
| `engines/*` | Repo ngoài, khoá commit SHA | Có | Không |

Không phần nào có đủ ba khả năng: đọc dữ liệu riêng tư, đọc nội dung lạ, gửi ra Internet. Phải có test import giữ ranh giới này.

## Nhãn dữ liệu
| Nhãn | Ví dụ | LLM trên mạng | LLM trên máy |
|---|---|---|---|
| PUBLIC | Bài báo, repo, bảng xếp hạng | Được | Được |
| TOPIC | Nhãn chung người dùng đã duyệt | Chỉ hãng không lưu dữ liệu | Được |
| PRIVATE | Hành vi, mục tiêu, task, ý tưởng, sở thích | Không | Không, đến khi có quyết định mới |

- Cổng LLM từ chối trước khi mở kết nối nếu nhãn thiếu hoặc không hợp. Model dự phòng chịu cùng quy tắc.
- Mọi hãng trên mạng trừ OpenRouter chỉ nhận PUBLIC. Riêng Gemini miễn phí: Google có thể dùng dữ liệu gói này để cải thiện sản phẩm.
- Danh mục hãng nằm ở `llm/providers.json`. Giá tham khảo từ models.dev chỉ thành số, không bao giờ thành địa chỉ hay cấu hình.
- OpenRouter: gửi `provider.zdr: true` và `provider.data_collection: "deny"` khi có dữ liệu TOPIC.
- Câu "vì sao hiện cho bạn" tạo trên máy bằng quy tắc.
- Câu tìm kiếm phải ra Internet, nên app hiện nội dung trước khi gửi.

## MCP server
- `store` xuất riêng một file `public.db` chỉ gồm bản ghi PUBLIC. Tiến trình `mcp` mở file này ở chế độ chỉ đọc. Nhờ vậy lỗi lọc trong code MCP cũng không làm lộ dữ liệu riêng tư.
- Không xuất điểm xếp hạng, thứ tự thẻ, thẻ đã chọn, lịch sử đọc.
- Nội dung tin trả về được ghi rõ là tài liệu từ nguồn ngoài, kèm link và ngày.

## Giao việc cho Orca
- Bản giao việc chỉ gồm link và lời người dùng viết. Không chép tiêu đề, tóm tắt hoặc nội dung bài, vì agent nhận việc có quyền sửa repo.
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
- SemVer. Tag trên `main` khi CI xanh thì tạo bản phát hành. Cập nhật trên máy: sao lưu, lấy bản mới, migration, kiểm tra, lỗi thì khôi phục.

## Chưa kiểm chứng
- Horizon có chạy riêng bước lấy tin mà không cần key LLM không.
- Máy 16 GB RAM chạy Docker cùng Ollama có đủ nhanh không.
- Orca CLI có gọi được từ tiến trình backend, và có báo khi agent làm xong không. Không thì theo dõi bằng PR trên GitHub.
