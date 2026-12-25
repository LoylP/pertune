# Trạng thái

Cập nhật: 2026-12-25. Viết lại file này khi xong mỗi việc, tối đa 80 dòng.

## Đang ở đâu
- M0 đến M4 và ba change của PR #7 (bản đọc tin): xong, đã merge, đã lưu trữ.
- **Đổi hướng** sang xử lý công việc: quyết định [0007](decisions/0007-tu-doc-tin-sang-lam-viec.md), [0008](decisions/0008-claude-code-lam-phan-ai.md), [0009](decisions/0009-giu-ban-tin-va-ghep-voi-viec.md).
- **M5 (`m5-work-screens`): đã làm xong trên nhánh `work-assistant`, chờ người dùng thử và merge.** Còn mục 5.5 (bộ gõ tiếng Việt thật).
- M6 (`m6-claude-code`): đề xuất đã duyệt, chưa có code.

## Chạy được gì
- `make app`: mở http://127.0.0.1:4747 bằng link dùng một lần. Đổi cổng bằng `PERTUNE_PORT`, đổi nơi lưu bằng `PERTUNE_DATA_DIR`.
- **Ghi nhanh** (⌘K): quy tắc ở module `capture`, màn ở `web/src/work/Capture.tsx`. Nháp lưu ở `/api/draft`.
- **Hôm nay, Việc, Lịch, Ghi chú:** `web/src/work/`, `web/src/calendar/`. Mọi thay đổi đi qua `act()` trong `work/state.tsx`, nên cái nào cũng hoàn tác được.
- **Xếp giờ:** module `plan`, hàm thuần. Việc, ghi chú, hoàn tác: module `tasks`, lưu ở `store/tasks.py`. API: `api/tasks.py`, `api/notes.py`, `api/schedule.py`.
- **Bản tin:** Tin mới (`web/src/news/NewsPage.tsx`, chọn bằng `cards/rank`) và Cách làm (`web/src/fields/`). Nút Thành việc ở cả hai.
- **Settings:** 10 mục, mỗi mục một địa chỉ. Địa chỉ của bản cũ được dẫn sang chỗ mới trong `web/src/route.ts`.
- **Sao lưu:** mỗi ngày một bản, giữ 14 (`api/backups.py`). `make update`, `make restore` như cũ.
- **AI:** không lời gọi nào tự chạy. Chỉ còn hai chỗ dùng: thêm hoặc cập nhật một lĩnh vực sau khi duyệt, và Thử model. Cổng LLM (`llm/gateway.py`) vẫn chặn mọi dữ liệu PRIVATE.
- Claude hỏi Pertune (MCP): như cũ, chỉ tin công khai. `make mcp-demo` để thử.
- Pipeline: tin mỗi 6 giờ, bảng model mỗi 24 giờ. `PERTUNE_NO_AUTORUN=1` để không tự chạy.
- `make check`: mọi kiểm tra. `make types`: sinh lại kiểu TypeScript sau khi đổi API.
- Chữ giao diện qua `t()`, tiếng Anh ở `web/src/words.ts`. Màu, chữ: `theme.css`; phần của bản mẫu 3: `work.css`.

## Việc kế tiếp
1. Người dùng thử M5 với bộ gõ thật rồi merge PR.
2. Lưu trữ `m5-work-screens`, xoá ba thư mục spec `card-writing`, `stories`, `chat-skill`.
3. M6: đọc lại điều khoản Claude Code, đưa người dùng xem bản mẫu màn "Tìm hướng giải quyết" trước khi nối thật.

## Điều vướng và lưu ý
- M5 bỏ phần AI viết thẻ, câu chuyện, chấm model, skill và ảnh của tin. Bảng và ảnh cũ vẫn được giữ, xem ở Settings → Dữ liệu cũ.
- Thử màn có ngày giờ: đặt `PERTUNE_DEMO_NOW` cho `backend/tests/demo_app.py`, và `test.use({ now })` trong `e2e`. Tin giả mang ngày thật nên bài thử Bản tin dùng giờ thật.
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
- Claude Code gọi bằng `claude -p`, đo một lần với Sonnet: 4,4 giây, khoảng 1.600 token cho ghi chú 7 câu. Cần bộ câu thử trước khi chốt ở M6.
- Lấy tin thật: 20 nguồn, 154 tin trong 3,5 giây. Bảy bảng model trong 1,3 giây.
- Claude Code thật hỏi bản demo qua MCP: gọi đúng hai công cụ, dẫn link.
- Ollama, Keychain thật: chạy được. Code nhận ra key sai ở 15 trên 16 hãng.

## Chưa kiểm chứng
- Bộ gõ tiếng Việt thật (EVKey, OpenKey, Unikey) và điện thoại thật.
- Key đúng của hãng trên mạng, LM Studio, Claude Desktop.
- `make update` thật từ một bản đã phát hành. `make app` trên Linux.
- Thêm cuối `docs/ARCHITECTURE.md`.
