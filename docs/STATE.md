# Trạng thái

Cập nhật: 2026-12-25. Viết lại file này khi xong mỗi việc, tối đa 80 dòng.

## Đang ở đâu
- M0 đến M4 và ba change của PR #7 (bản đọc tin): xong, đã merge, đã lưu trữ.
- **Đổi hướng** sang xử lý công việc: quyết định [0007](decisions/0007-tu-doc-tin-sang-lam-viec.md), [0008](decisions/0008-claude-code-lam-phan-ai.md), [0009](decisions/0009-giu-ban-tin-va-ghep-voi-viec.md).
- M5 (`m5-work-screens`): xong, đã merge PR #8, đã lưu trữ change. Người dùng chưa cho biết đã thử bằng bộ gõ thật.
- **M6 (`m6-claude-code`): xong code trên nhánh `claude-code`, PR đang mở.** Chờ người dùng thử và merge.

## Chạy được gì
- `make app`: mở http://127.0.0.1:4747 bằng link dùng một lần. Đổi cổng bằng `PERTUNE_PORT`, đổi nơi lưu bằng `PERTUNE_DATA_DIR`.
- **Ghi nhanh** (⌘K): quy tắc ở module `capture`, màn ở `web/src/work/Capture.tsx`. Nháp lưu ở `/api/draft`.
- **Hôm nay, Việc, Lịch, Ghi chú:** `web/src/work/`, `web/src/calendar/`. Mọi thay đổi đi qua `act()` trong `work/state.tsx`, nên cái nào cũng hoàn tác được.
- **Xếp giờ:** module `plan`, hàm thuần. Việc, ghi chú, hoàn tác: module `tasks`, lưu ở `store/tasks.py`. API: `api/tasks.py`, `api/notes.py`, `api/schedule.py`.
- **Bản tin:** Tin mới (`web/src/news/NewsPage.tsx`, chọn bằng `cards/rank`) và Cách làm (`web/src/fields/`). Nút Thành việc ở cả hai.
- **Settings:** 11 mục, mỗi mục một địa chỉ. Địa chỉ của bản cũ được dẫn sang chỗ mới trong `web/src/route.ts`.
- **Sao lưu:** mỗi ngày một bản, giữ 14 (`api/backups.py`). `make update`, `make restore` như cũ.
- **Claude Code (tắt sẵn, Settings → Claude Code):** tách ghi chú, Đọc giúp tôi, Tìm hướng giải quyết. Mỗi lần bấm một lời gọi, xem trước đúng phần gửi, dừng thật, chạy tiếp, lịch sử 90 ngày, hạn mức 200.000 token mỗi tháng. Tính vào gói Claude, hoặc API key nếu người dùng chọn.
  - Màn: `web/src/claude/`, `web/src/settings/AssistSection.tsx`. API: `api/assist.py`, nối các phần ở `api/assistant.py`. Soạn và kiểm chữ: `assist/`. Chạy từng bước: `runs/`. Chạy chương trình: `llm/claude_code.py`.
- **AI khác:** chỉ dùng khi thêm lĩnh vực sau khi duyệt, và Thử model. Cổng LLM (`llm/gateway.py`) chặn mọi dữ liệu PRIVATE không có `Consent`.
- Claude hỏi Pertune (MCP): như cũ, chỉ tin công khai. `make mcp-demo` để thử.
- Pipeline: tin mỗi 6 giờ, bảng model mỗi 24 giờ. `PERTUNE_NO_AUTORUN=1` để không tự chạy.
- `make check`: mọi kiểm tra. `make types`: sinh lại kiểu TypeScript sau khi đổi API.
- Chữ giao diện qua `t()`, tiếng Anh ở `web/src/words.ts`. Màu, chữ: `theme.css`; phần của bản mẫu 3: `work.css`.

## Việc kế tiếp
1. Người dùng thử và merge PR M6. Đọc lại điều khoản Claude Code nếu tới lúc merge đã qua vài ngày.
2. Lưu trữ change M6, rồi dùng thật 7 ngày trước khi nghĩ tới M7.

## Điều vướng và lưu ý
- M5 bỏ phần AI viết thẻ, câu chuyện, chấm model, skill và ảnh của tin. Bảng và ảnh cũ vẫn được giữ, xem ở Settings → Dữ liệu cũ.
- Thử màn có ngày giờ: đặt `PERTUNE_DEMO_NOW` cho `backend/tests/demo_app.py`, và `test.use({ now })` trong `e2e`. Tin giả mang ngày thật nên bài thử Bản tin dùng giờ thật.
- Claude giả cho test: `backend/tests/fake_claude.py`, cách cư xử theo file `claude-mode` trong thư mục dữ liệu. Chấm với Claude thật: `scripts/grade_claude.py`, tốn khoảng 28.000 token của người chạy.
- Điều khoản Claude Code không nói thẳng về app mã mở chạy trên máy của chính người dùng, xem quyết định 0008.
- Test dùng hãng giả, trang tin giả, kho khoá giả và dữ liệu hư cấu trong `fixtures/`. Không bao giờ dùng key thật hoặc thư mục dữ liệu thật.
- Kiểm trợ năng bằng axe chạy ngoài repo. Muốn đưa vào `make check` phải thêm thư viện `axe-core`, cần người dùng duyệt.
- uv và npm tự chặn thư viện ra dưới 14 ngày (`backend/pyproject.toml`, `web/.npmrc`).
- TypeScript giữ ở 5.9 vì `openapi-typescript` chưa nhận bản mới hơn.
- Không dùng `TestClient` của FastAPI. `httpx2` có mặt chỉ vì SDK `mcp` kéo theo.
- Test ranh giới không thấy dữ liệu truyền qua `api`. Cổng LLM kiểm nhãn lúc chạy, nhưng tin vào nhãn do code gắn.
- Ollama có model chạy trên mây dù gọi qua 127.0.0.1, nên địa chỉ trên máy không có nghĩa là dữ liệu ở lại máy.
- OpenSpec: `npx -y @fission-ai/openspec@2.3.0 <lệnh>`. Cài lại phải thêm `--scope project`.

## Đã kiểm chứng
- Trọn luồng khi AI chưa kết nối: ghi, đề xuất giờ, nhận, dời bằng chuột và phím, xong, hoàn tác, ghi chú thành việc (`e2e/work.spec.ts`).
- 21 trang ở 1280, 390 và 320 điểm, sáng và tối, kèm quá tải, việc còn lại và mất kết nối: không tràn ngang, không lỗi trong trình duyệt, axe không báo lỗi WCAG 2.2 AA.
- Nâng cấp thư mục dữ liệu hư cấu do bản PR #7 tạo ra: đủ từng dòng ở mọi bảng, có bản sao lưu trước khi đổi.
- Enter khi bộ gõ đang ghép chữ không tạo việc: mới thử bằng giả lập.
- Claude Code thật, Sonnet, một lượt mỗi bài, 2026-12-25: 12 ghi chú tìm được 36 trên 36 việc, 0 số hoặc tên bịa; 3 bản tin đúng 7 trên 7 cặp, 0 link từ 5 bài có lời dụ. Chi tiết ở `design.md` của M6.
- Trong app với Claude Code thật: tách, dừng, tìm hướng, tìm nguồn, đọc 25 tin thật.
- Các màn của M6 với Claude giả ở 1280 sáng và 390 tối: không tràn ngang, axe không báo lỗi.
- Lấy tin thật: 20 nguồn, 154 tin trong 3,5 giây. Bảy bảng model trong 1,3 giây.
- Claude Code thật hỏi bản demo qua MCP: gọi đúng hai công cụ, dẫn link.
- Ollama, Keychain thật: chạy được. Code nhận ra key sai ở 15 trên 16 hãng.

## Chưa kiểm chứng
- "Chạy tiếp" với Claude Code thật, và trả bằng API key thật.
- Bộ gõ tiếng Việt thật (EVKey, OpenKey, Unikey) và điện thoại thật.
- Key đúng của hãng trên mạng, LM Studio, Claude Desktop.
- `make update` thật từ một bản đã phát hành. `make app` trên Linux.
- Thêm cuối `docs/ARCHITECTURE.md`.
