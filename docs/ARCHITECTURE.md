# Pertune: kiến trúc

Trạng thái: đã có M0 đến M4. Phần đã chạy được: xem `STATE.md`. Cập nhật cùng lúc với code.

## Lựa chọn chính
| Phần | Chọn | Vì sao |
|---|---|---|
| Backend | Python, FastAPI | Các engine muốn tận dụng phần lớn viết bằng Python |
| Giao diện | React, Vite, TypeScript, Tailwind, phông Be Vietnam Pro nằm sẵn trong app. Không dùng shadcn/ui, theo [quyết định 0002](decisions/0002-chua-dung-shadcn.md) | Build ra file tĩnh, backend phục vụ luôn. Người dùng chỉ bật một chương trình |
| Dữ liệu | SQLite | Một người dùng, một file, dễ sao lưu |
| Kiểu dữ liệu | Client TypeScript sinh từ OpenAPI | Hai đầu không lệch nhau |
| Lấy tin | `feedparser` trong tiến trình riêng, theo [quyết định 0004](decisions/0004-doc-rss-truc-tiep.md) | Không cần Docker, thấy lỗi từng nguồn |
| Trang trong khung chat | Chính `web/` đóng thành một file, theo [quyết định 0006](decisions/0006-hai-cach-dung-ai.md) | Cùng giao diện, AI chỉ điền dữ liệu |
| MCP server | SDK Python chính thức của MCP, STDIO | Dùng chung mã với backend. Chạy thành tiến trình riêng |
| Giao việc | Orca CLI | Tạo worktree và mở Claude Code trong repo đích, không tự viết phần điều phối |
| Tham khảo | fastapi/full-stack-fastapi-template (MIT) | Mượn cấu trúc. Không lấy Postgres, đăng nhập, email |

Mọi lựa chọn đều phải kiểm tra lại khi làm. Đổi thì ghi quyết định trong `docs/decisions/`.

## Module
```
web ---> api ---> collect ---> cards ---> store <--- learn, tasks
                     |           |          |            |
                    net         llm     public.db     handoff ---> Orca CLI ---> Claude Code ở repo khác
                     |           |          |
          nguồn tin, bảng model  |         mcp ---> Claude
                      net ---> hãng AI, Ollama
```

| Module | Việc | Mạng | Dữ liệu riêng tư |
|---|---|---|---|
| `web` | Giao diện | Chỉ API trên máy | Chỉ hiển thị |
| `api` | API, phiên, kiểm tra Host và Origin, lịch chạy pipeline | 127.0.0.1 | Có |
| `collect` | Đọc nguồn tin và bảng xếp hạng trong tiến trình riêng, chuẩn hoá thành `Item` | Chỉ qua `net` | Chỉ địa chỉ nguồn cần đọc |
| `net` | Luật kết nối: HTTPS, IP công khai, giới hạn thời gian và kích thước, kiểm tra từng lần chuyển hướng | Có | Không |
| `cards` | Gộp trùng, xếp hạng (`cards.rank`), viết thẻ và gom câu chuyện (`cards.write`) | Qua `llm` | Chỉ ở phần xếp hạng, tách khỏi phần gọi LLM |
| `fields` | Khuôn dữ liệu của lĩnh vực, ba bộ có sẵn, soạn cụm từ, viết từ các trang đã tải | Qua `llm` | Chỉ tên lĩnh vực và trang đã duyệt |
| `llm` | Cổng LLM duy nhất, giữ key | Hãng đã cấu hình, bảng giá công khai models.dev | Không |
| `learn` | Quan sát, phát hiện lệch, đề xuất | Không | Có |
| `tasks` | Task, ý tưởng, so khớp | Không | Có |
| `labels` | Nhãn PUBLIC, TOPIC, PRIVATE dùng chung ([quyết định 0001](decisions/0001-module-labels.md)) | Không | Không |
| `store` | SQLite, migration, sao lưu, xuất `public.db` | Không | Có |
| `mcp` | MCP server chỉ đọc, chỉ mở `public.db` | Trả dữ liệu cho Claude | Không, không có đường tới CSDL chính |
| `handoff` | Soạn bản giao việc. Gọi Orca CLI, theo dõi PR: M5 | Hiện không | Chỉ nội dung người dùng đã bấm gửi |
| `engines/*` | Repo ngoài, khoá commit SHA | Có | Không |

Không phần nào có đủ ba khả năng: đọc dữ liệu riêng tư, đọc nội dung lạ, gửi ra Internet. Phải có test import giữ ranh giới này.

## Nhãn dữ liệu
| Nhãn | Ví dụ | LLM trên mạng | LLM trên máy |
|---|---|---|---|
| PUBLIC | Bài báo, repo, bảng xếp hạng | Được | Được |
| TOPIC | Nhãn chung người dùng đã duyệt | Chỉ hãng không lưu dữ liệu | Được |
| PRIVATE | Hành vi, mục tiêu, task, ý tưởng, sở thích | Không | Không, đến khi có quyết định mới |

- Cổng LLM từ chối trước khi mở kết nối nếu nhãn thiếu hoặc không hợp. Model dự phòng chịu cùng quy tắc.
- Mọi hãng trên mạng trừ OpenRouter chỉ nhận PUBLIC. Ngoại lệ duy nhất cho TOPIC: người dùng bấm gửi một lĩnh vực cho đúng hãng, địa chỉ và model đã thấy (`Approval` trong `llm/gateway.py`). Hãng đổi địa chỉ thì phải duyệt lại. Riêng Gemini miễn phí: Google có thể dùng dữ liệu gói này để cải thiện sản phẩm.
- Danh mục hãng nằm ở `llm/providers.json`. Giá tham khảo từ models.dev chỉ thành số, không bao giờ thành địa chỉ hay cấu hình.
- OpenRouter: gửi `provider.zdr: true` và `provider.data_collection: "deny"` khi có dữ liệu TOPIC.
- Câu "vì sao hiện cho bạn" tạo trên máy bằng quy tắc.
- Nguồn tin người dùng tự thêm là PRIVATE vì nói lên sở thích. Địa chỉ chỉ được gửi tới chính trang đó, không vào nhật ký, không được xuất ra `public.db`.
- Câu tìm kiếm phải ra Internet, nên app hiện nội dung và nơi nhận trước khi gửi.

## Nội dung và ảnh
- Pipeline `pages` tải trang và ảnh của **mọi** bài từ nguồn có sẵn, trước khi app chọn tin. Vì vậy trang báo không biết người dùng xem tin nào. Bài từ nguồn riêng không được tải.
- Trang đọc trong tiến trình `collect`, qua `net`, không chạy script. Ảnh chỉ nhận JPEG, PNG, WebP, GIF theo byte thật của file, tối đa 4 MB.
- Ảnh nằm trong `pictures/` của thư mục dữ liệu, xoá cùng tin. Thẻ `<img>` không gửi được token phiên, nên địa chỉ là 32 ký tự ngẫu nhiên chỉ API có phiên mới cho biết.
- Chữ và ảnh của bài không vào `public.db` và không vào repo.

## Thẻ
- AI viết trước, app chọn sau. Bài gửi cho AI (`cards.write.pool`) được chọn không dựa vào dữ liệu riêng tư, nên hãng AI không suy ra được sở thích. Bài được chọn mà chưa có bản tiếng Việt thì hiện chữ gốc, không gửi bù.
- Mỗi lần gọi AI chỉ mang một bài, nên lời dụ trong bài này không chạm được bài khác. Hãng trên mạng viết 4 bài cùng lúc, model trên máy viết lần lượt.
- Hôm nay chờ AI viết xong lượt đầu rồi mới chọn 25 tin, và nghiêng về tin đã viết. Người dùng xem ngay được bằng chữ gốc. Danh sách chỉ đổi trong ngày khi người dùng tự bấm đổi, tin đã xem được giữ.
- `api/writing.py` lo hai việc dùng AI và không import được hồ sơ, xếp hạng hay thẻ đã chọn; import-linter giữ luật này. `api/cards.py` lo phần riêng tư và không gọi AI.
- Phần nào AI viết có link, có số lạ, quá dài hoặc sai ngôn ngữ thì bỏ phần đó. Ngôn ngữ thứ hai hỏng thì chỉ bỏ ngôn ngữ thứ hai. Tiêu đề hoặc mô tả hỏng thì bỏ cả thẻ. Chữ `**` đánh dấu từ khoá được đổi thành phần tử, không phải HTML. Link trên thẻ luôn lấy từ CSDL.
- `store/cards.py` giữ hồ sơ, thẻ và thao tác. Xoá là xoá cả trong phần trống của file CSDL. Bản sao lưu cũ vẫn còn.
- Bộ chấm model: `cards/write/cases.json`, nội dung hư cấu.

## Giao diện
- `web/src/theme.css` khai mọi màu, chữ và bo góc; `ui.tsx` có nút, ô nhập, công tắc và khuôn `Panel` của Settings; `Frame.tsx` là điều hướng. Trang mới dùng lại các phần này.
- Màu của tin lấy từ `data-kind`. `cards/Boxes.tsx` là box, `cards/Detail.tsx` là chi tiết, dùng chung cho Hôm nay, Tin mới và Kho; tin đang mở nằm trong địa chỉ (`#/?card=…`). `theme.test.tsx` kiểm tra tương phản ở nền sáng và tối.
- Trình duyệt không tải gì từ mạng. Ảnh của bài báo lấy từ 127.0.0.1.

## Song ngữ
- Chữ của giao diện viết bằng tiếng Việt trong `t("…")`, bản tiếng Anh nằm ở `web/src/words.ts`. `words.test.tsx` đọc mã nguồn và báo lỗi khi thiếu.
- Nội dung có dạng `{"vi": …, "en": …}` và hiện bằng `Say`. Thiếu một ngôn ngữ thì hiện ngôn ngữ còn lại.

## Lĩnh vực
- `collect/search.py` tìm ở arXiv, GitHub, Hacker News, chỉ gửi cụm từ đã duyệt. Trang tải trong tiến trình `collect`, tối đa 25 trang.
- `fields/write.py` hỏi AI danh sách bài toán, rồi từng bài một. Link lấy từ trang đã tải, số phải có trong đúng trang được dẫn, công cụ phải có tên trong trang. Không có số đo độc lập hoặc của một dự án thì không được xếp Làm được ngay.
- Tên model mạnh không lưu trong lĩnh vực, mà tra từ bảng khi hiện.
- `api/fields.py` nhận file từ khung chat như nội dung lạ: kiểm khuôn, độ dài và link, sai thì không nhập gì.

## Skill cho khung chat AI
- `web/src/host/` là chỗ duy nhất khác nhau: `app.ts` gọi backend, `chat.ts` trả lời từ dữ liệu nằm trong trang (`answers.ts`) và giữ địa chỉ trong bộ nhớ. `#host` chọn một trong hai lúc build.
- `make skill` build `web/` thành `skills/pertune/assets/page.html`. File này nằm trong repo để ai tải về cũng dùng được ngay. Trong file có mã băm của `web/`; sửa `web/` mà quên `make skill` thì `make check` báo lỗi.
- `e2e/chat.spec.ts` mở app và trang này với cùng dữ liệu, so từng điểm ảnh. Phần chỉ một bên có thì đánh dấu `data-only`.
- `scripts/build.py` chỉ dùng thư viện chuẩn, từ chối dữ liệu sai trước khi tạo trang, và thay mọi dấu `<` để chữ không thành mã.

## MCP server
- `store` xuất riêng một file `public.db` chỉ gồm bản ghi PUBLIC. Tiến trình `mcp` mở file này ở chế độ chỉ đọc. Nhờ vậy lỗi lọc trong code MCP cũng không làm lộ dữ liệu riêng tư.
- `public.db` được dựng mới từ danh sách cột được phép, không sao chép CSDL chính. Tắt mặc định; tắt đi thì file bị xoá.
- Tin chỉ được xuất khi lấy từ nguồn có sẵn với từ khoá gốc. Tin từ nguồn hoặc từ khoá của người dùng nói lên sở thích, dù bài viết là công khai.
- Điều còn lộ: một nguồn có sẵn vắng hẳn thì Claude có thể đoán là người dùng đã tắt nó.
- `mcp` không import thư viện mạng hay chạy chương trình khác, và không ghi lại câu hỏi. Bảng trong file khai ở `store/public.py`, `mcp/data.py` đọc theo; đổi thì đổi cả hai.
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
- SemVer. Tag trên `main` khi CI xanh thì tạo bản phát hành. Cập nhật trên máy: `scripts/update.py` sao lưu, lấy bản mới, mở thử trên bản sao dữ liệu, lỗi thì về commit cũ. App khoá `pertune.lock` khi chạy.

## Chưa kiểm chứng
- Máy 16 GB RAM chạy Docker cùng Ollama có đủ nhanh không.
- Orca CLI có gọi được từ tiến trình backend, và có báo khi agent làm xong không. Không thì theo dõi bằng PR trên GitHub.
