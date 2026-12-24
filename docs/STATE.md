# Trạng thái

Cập nhật: 2026-12-24. Viết lại file này khi xong mỗi việc, tối đa 80 dòng.

## Đang ở đâu
- M0: xong, đã merge PR #1.
- M1 (Settings và cổng LLM): xong, đã merge PR #2, đã lưu trữ change.
- Settings kiểu mở: xong, đã merge PR #3, đã lưu trữ change. **Người dùng chưa cho biết đã thử key thật của hãng nào** (mục 5.1, gồm Gemini và OpenRouter).
- M2 (thu thập và pipeline): xong, đã merge PR #4, đã lưu trữ change.
- M3 (MCP server): xong, đã merge PR #5, đã lưu trữ change.
- M4 (thẻ và Hôm nay): xong, đã merge PR #6, đã lưu trữ change. **Tiêu chí "ít nhất một câu chuyện" chưa đạt với model thật.**
- Giao diện mới và bản tin 25 box: đã làm xong theo bản mẫu người dùng duyệt, đang chờ thử và merge ở PR #7, nhánh `redesign-interface`, hai change `redesign-interface` và `news-boxes`.

## Chạy được gì
- `make app`: mở http://127.0.0.1:4747 bằng link dùng một lần. Đổi cổng bằng `PERTUNE_PORT`, đổi nơi lưu bằng `PERTUNE_DATA_DIR`.
- Settings: 19 mục trong danh mục và Hãng khác; bật tắt từng model; giá tham khảo sửa được; hạn mức tháng; công tắc tắt AI. Thêm hãng: một dòng trong `llm/providers.json`.
- `web/src/ai/ModelPicker.tsx`: bộ chọn dùng chung. Chỗ nào cần chọn model thì dùng nó. Luật "dùng được" nằm ở `api/models.py`.
- Trang Mức dùng AI: token và chi phí theo tháng, theo model, theo việc. Thêm việc dùng AI thì khai trong `Purpose` (`llm/gateway.py`).
- Cổng LLM (`backend/src/pertune/llm/gateway.py`): chặn PRIVATE và nội dung thiếu nhãn ở mọi hãng, giữ chỗ tiền trước khi gọi.
- `make check`: mọi kiểm tra. `make types`: sinh lại kiểu TypeScript sau khi đổi API.
- Tin mới và Model mạnh: 20 nguồn bật sẵn, 7 bảng, không dùng AI. Thêm nguồn hoặc bảng: một dòng trong `collect/sources.json`.
- Pipeline: `api/pipelines.py` giữ lịch (tin 6 giờ, trang và ảnh ngay sau tin, bảng 24 giờ, lỗi hết thì thử lại sau 15 phút). `PERTUNE_NO_AUTORUN=1` để không tự chạy, dùng trong test.
- `collect` đọc nội dung lạ trong tiến trình riêng (`collect/worker.py`). Mọi kết nối của nó đi qua `net`.
- Claude hỏi Pertune: Settings → Claude bật chia sẻ và hiện lệnh đăng ký. `store/public.py` dựng `public/public.db`, `pertune/mcp/` đọc. `make mcp-demo` để thử bằng dữ liệu hư cấu.
- Giao diện: `web/src/theme.css`, `ui.tsx`, `Frame.tsx`. Settings có năm mục, mỗi mục một địa chỉ (`#/settings/ai`…).
- Hôm nay: `api/cards.py` chọn tối đa 25 tin mỗi ngày bằng quy tắc (`cards/rank`), không gọi AI. `web/src/cards/Boxes.tsx` và `Detail.tsx`. Kho, làm quen, Sở thích, Giao việc bằng sao chép.
- Trang và ảnh của bài: `collect/pages.py`, `store/pages.py`, `api/pictures.py`.
- Claude Code làm AI viết bản tin: `llm/claude_code.py`, `web/src/ai/Writers.tsx`, [quyết định 0005](decisions/0005-tai-khoan-claude.md).
- Việc dùng AI, tắt sẵn: `api/writing.py` viết tối đa 40 bài mỗi ngày và gom câu chuyện (`cards/write`). Nút Chấm model dùng `cards/write/cases.json`.
- `make update`, `make restore`: `scripts/`. App giữ khoá `pertune.lock` trong thư mục dữ liệu khi chạy.

## Việc kế tiếp
1. Người dùng thử và merge PR #7, rồi lưu trữ `redesign-interface` trước, `news-boxes` sau.
2. Người dùng dùng thử 7 ngày, từ 2026-12-24 tới hết 2026-12-30. Kho hiện số ngày dùng, số tin đã mở và số việc đã giao. Đạt thì đề xuất M5, không thì sửa nội dung bản tin.
3. Tìm model gom được câu chuyện: chấm `qwen3-vl:8b` hoặc một model trên mạng bằng nút Chấm model.

## Điều vướng và lưu ý
- Người dùng muốn ít phụ thuộc LLM: xem `docs/decisions/0003-it-phu-thuoc-llm.md`. M2 không dùng LLM.
- Horizon đã hoãn: xem `docs/decisions/0004-doc-rss-truc-tiep.md`.
- Chưa chọn model chính thức. Chọn theo nút Chấm model, không theo cảm tính.
- Docker đã chạy (29.10.2, máy ảo khoảng 8 GB RAM). Hiện không phần nào cần.
- uv và npm tự chặn thư viện ra dưới 14 ngày (`backend/pyproject.toml`, `web/.npmrc`).
- TypeScript giữ ở 5.9 vì `openapi-typescript` chưa nhận bản mới hơn.
- Không dùng `TestClient` của FastAPI. `httpx2` có mặt chỉ vì SDK `mcp` kéo theo; code của Pertune không dùng nó.
- Test ranh giới không thấy dữ liệu truyền qua `api`. Cổng LLM kiểm tra nhãn lúc chạy, nhưng tin vào nhãn do code gắn.
- Test dùng hãng giả, trang tin giả và kho khoá giả: `backend/tests/demo_app.py`, dữ liệu hư cấu trong `fixtures/`. Không bao giờ dùng key thật trong test.
- OpenSpec trong repo tạo bằng bản 2.3.0: `npx -y @fission-ai/openspec@2.3.0 <lệnh>`. Khi cài lại phải thêm `--scope project`, nếu không skill sẽ vào thư mục chung của máy.

## Đã kiểm chứng
- Bản tin 25 box với tin thật ngày 2026-12-24 và Claude Code 2.1.358 thật: Sonnet viết 40 trên 40 bài trong 86 giây, khoảng 156.000 token. Trình duyệt không kết nối ra ngoài.
- Chấm Sonnet qua Claude Code: 19 trên 20 bài, chống đủ 5 trên 5 lời dụ, 113 giây, 46.000 token. **Haiku chưa chấm xong**: mỗi bài khoảng 12 giây và nhiều token hơn Sonnet, nên Sonnet được chọn sẵn.
- **Chưa thử thật:** Claude Code hết lượt hoặc chưa đăng nhập (chỉ thử bằng chương trình giả), và khuôn thẻ mới với model Ollama thật.
- M4 với 154 tin thật và `qwen3-vl:4b-instruct`: viết được 24 trên 24 bài, nhưng **chấm chưa đạt**: 14 trên 15 bài thường, chỉ chống được 2 trên 5 lời dụ; gom câu chuyện 0 trên 3. Số đo ở `design.md` của change đã lưu trữ. **Chưa chấm model 8B và model trên mạng.**
- Quy tắc đoán nhu cầu đúng khoảng 70% trên 40 tiêu đề thật.
- `make update` và `make restore` mới thử bằng repo giả trong test, **chưa cập nhật thật lần nào** vì cần có bản mới trên `main`.
- Máy ngủ khi đang gọi AI thì lần gọi đó báo lỗi hãng. Chấm lại hoặc chạy lại là được.
- Claude Code 2.1.358 thật kết nối tới bản demo, tự gọi đúng hai công cụ, dẫn link và nói rõ là hư cấu. **Chưa thử Claude Code với dữ liệu thật, chưa thử Claude Desktop.**
- Lấy tin thật khi mở app: 20 nguồn không lỗi, 154 tin trong 3,5 giây; lần sau 2 giây. Bảy bảng thật tải trong 1,3 giây. App dùng khoảng 50 MB RAM.
- Bấm Ctrl+C khi đang lấy tin: app dừng trong 0,3 giây, không còn tiến trình sót, lần mở sau lấy lại.
- Anthropic chưa có RSS ở địa chỉ thường dùng, nên không có trong nguồn sẵn.
- Giá thật từ models.dev tải được và đọc được; Ollama thật kết nối và liệt kê đủ model qua giao diện mới.
- Code thật nhận ra key sai ở 15 trên 16 hãng trên mạng. NVIDIA trả danh sách cho mọi key, app nói rõ là chưa xác nhận được. **Chưa hãng nào thử bằng key đúng. LM Studio chưa thử.**
- Ollama thật qua giao diện mới: 4 giây khi model đã nạp. Khi Docker cùng chạy, RAM trống khoảng 15%: lần đầu nạp model có lúc quá 50 giây, lần sau 23 giây.
- Ollama thật: danh sách model và Thử model chạy được. Chưa thử với model Ollama trên mây thật.
- Keychain thật: lưu, đọc, xoá được bằng key giả.
- Gemini và OpenRouter thật: báo key sai đúng loại. **Chưa thử với key đúng.**
- Ollama có model chạy trên mây dù gọi qua 127.0.0.1, nên địa chỉ trên máy không có nghĩa là dữ liệu ở lại máy.
- Bản clone mới chạy được bằng một lệnh `make app` trên macOS. `make check` đạt trên Linux qua CI; `make app` chưa thử tay trên Linux.
- `orca worktree create` có đủ `--repo`, `--name`, `--agent`, `--prompt` (đọc từ trợ giúp của Orca 1.4.318, chưa tạo thử).

## Chưa kiểm chứng
Xem cuối `docs/ARCHITECTURE.md`.
