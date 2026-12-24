# Trạng thái

Cập nhật: 2026-12-24. Viết lại file này khi xong mỗi việc, tối đa 80 dòng.

## Đang ở đâu
- M0: xong, đã merge PR #1.
- M1 (Settings và cổng LLM): xong, đã merge PR #2, đã lưu trữ change.
- Settings kiểu mở: xong, đã merge PR #3, đã lưu trữ change. **Người dùng chưa cho biết đã thử key thật của hãng nào** (mục 5.1, gồm Gemini và OpenRouter).
- M2 (thu thập và pipeline): xong, đã merge PR #4, đã lưu trữ change.
- M3 (MCP server): đã làm xong trên nhánh `m3-mcp-server`, chờ người dùng thử và merge PR.

## Chạy được gì
- `make app`: mở http://127.0.0.1:4747 bằng link dùng một lần. Đổi cổng bằng `PERTUNE_PORT`, đổi nơi lưu bằng `PERTUNE_DATA_DIR`.
- Settings: 18 hãng trong danh mục và Hãng khác; bật tắt từng model; giá tham khảo sửa được; hạn mức tháng; công tắc tắt AI. Thêm hãng: một dòng trong `llm/providers.json`.
- `web/src/ai/ModelPicker.tsx`: bộ chọn dùng chung. Chỗ nào cần chọn model thì dùng nó. Luật "dùng được" nằm ở `api/models.py`.
- Trang Mức dùng AI: token và chi phí theo tháng, theo model, theo việc. Thêm việc dùng AI thì khai trong `Purpose` (`llm/gateway.py`).
- Cổng LLM (`backend/src/pertune/llm/gateway.py`): chặn PRIVATE và nội dung thiếu nhãn ở mọi hãng, giữ chỗ tiền trước khi gọi.
- `make check`: mọi kiểm tra. `make types`: sinh lại kiểu TypeScript sau khi đổi API.
- Tin mới và Model mạnh: 20 nguồn bật sẵn, 7 bảng, không dùng AI. Thêm nguồn hoặc bảng: một dòng trong `collect/sources.json`.
- Pipeline: `api/pipelines.py` giữ lịch (tin 6 giờ, bảng 24 giờ, lỗi hết thì thử lại sau 15 phút). `PERTUNE_NO_AUTORUN=1` để không tự chạy, dùng trong test.
- `collect` đọc nội dung lạ trong tiến trình riêng (`collect/worker.py`). Mọi kết nối của nó đi qua `net`.
- Claude hỏi Pertune: Settings → Claude bật chia sẻ và hiện lệnh đăng ký. `store/public.py` dựng `public/public.db`, `pertune/mcp/` đọc. `make mcp-demo` để thử bằng dữ liệu hư cấu.

Chưa có thẻ.

## Việc kế tiếp
1. Người dùng tự kết nối Claude Code, hỏi thử, rồi merge PR của M3.
2. Lưu trữ change `m3-mcp-server`, viết đề xuất M4 (thẻ và trang Hôm nay).

## Điều vướng và lưu ý
- Người dùng muốn ít phụ thuộc LLM: xem `docs/decisions/0003-it-phu-thuoc-llm.md`. M2 không dùng LLM.
- Horizon đã hoãn: xem `docs/decisions/0004-doc-rss-truc-tiep.md`.
- Chưa chọn model chính thức. So sánh bằng bộ 20 bài đánh giá ở M4, không chọn theo cảm tính.
- Docker đã chạy (29.10.2, máy ảo khoảng 8 GB RAM). Hiện không phần nào cần.
- uv và npm tự chặn thư viện ra dưới 14 ngày (`backend/pyproject.toml`, `web/.npmrc`).
- TypeScript giữ ở 5.9 vì `openapi-typescript` chưa nhận bản mới hơn.
- Không dùng `TestClient` của FastAPI. `httpx2` có mặt chỉ vì SDK `mcp` kéo theo; code của Pertune không dùng nó.
- Test ranh giới không thấy dữ liệu truyền qua `api`. Cổng LLM kiểm tra nhãn lúc chạy, nhưng tin vào nhãn do code gắn.
- Test dùng hãng giả, trang tin giả và kho khoá giả: `backend/tests/demo_app.py`, dữ liệu hư cấu trong `fixtures/`. Không bao giờ dùng key thật trong test.
- OpenSpec trong repo tạo bằng bản 2.3.0: `npx -y @fission-ai/openspec@2.3.0 <lệnh>`. Khi cài lại phải thêm `--scope project`, nếu không skill sẽ vào thư mục chung của máy.

## Đã kiểm chứng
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
