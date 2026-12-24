# Trạng thái

Cập nhật: 2026-12-24. Viết lại file này khi xong mỗi việc, tối đa 80 dòng.

## Đang ở đâu
- M0: xong, đã merge PR #1.
- M1 (Settings và cổng LLM): xong, đã merge PR #2, đã lưu trữ change. **Gemini và OpenRouter chưa thử bằng key thật.**
- Settings kiểu mở (change `flexible-ai-providers`): code xong trên nhánh cùng tên. Còn mục 5.1: **người dùng thử key thật**.

## Chạy được gì
- `make app`: mở http://127.0.0.1:4747 bằng link dùng một lần. Đổi cổng bằng `PERTUNE_PORT`, đổi nơi lưu bằng `PERTUNE_DATA_DIR`.
- Settings: 18 hãng trong danh mục và Hãng khác; bật tắt từng model; giá tham khảo sửa được; hạn mức tháng; công tắc tắt AI. Thêm hãng: một dòng trong `llm/providers.json`.
- `web/src/ai/ModelPicker.tsx`: bộ chọn dùng chung. Chỗ nào cần chọn model thì dùng nó. Luật "dùng được" nằm ở `api/models.py`.
- Trang Mức dùng AI: token và chi phí theo tháng, theo model, theo việc. Thêm việc dùng AI thì khai trong `Purpose` (`llm/gateway.py`).
- Cổng LLM (`backend/src/pertune/llm/gateway.py`): chặn PRIVATE và nội dung thiếu nhãn ở mọi hãng, giữ chỗ tiền trước khi gọi.
- `make check`: mọi kiểm tra. `make types`: sinh lại kiểu TypeScript sau khi đổi API.

Chưa thu thập tin, chưa có thẻ.

## Việc kế tiếp
1. Người dùng thử key thật và merge PR của `flexible-ai-providers`, rồi `/openspec-archive-change`.
2. Đề xuất M2: thu thập và pipeline, không dùng LLM.

## Điều vướng và lưu ý
- Người dùng muốn ít phụ thuộc LLM: xem `docs/decisions/0003-it-phu-thuoc-llm.md`. M2 không dùng LLM.
- Chưa chọn model chính thức. So sánh bằng bộ 20 bài đánh giá ở M4, không chọn theo cảm tính.
- Docker đã chạy (29.10.2, máy ảo khoảng 8 GB RAM). M2 cần để chạy Horizon.
- uv và npm tự chặn thư viện ra dưới 14 ngày (`backend/pyproject.toml`, `web/.npmrc`).
- TypeScript giữ ở 5.9 vì `openapi-typescript` chưa nhận bản mới hơn.
- Không dùng `TestClient` của FastAPI: nó cần `httpx2`, chưa được duyệt.
- Test ranh giới không thấy dữ liệu truyền qua `api`. Cổng LLM kiểm tra nhãn lúc chạy, nhưng tin vào nhãn do code gắn.
- Test dùng hãng giả và kho khoá giả: `backend/tests/demo_app.py`. Không bao giờ dùng key thật trong test.
- OpenSpec trong repo tạo bằng bản 2.3.0: `npx -y @fission-ai/openspec@2.3.0 <lệnh>`. Khi cài lại phải thêm `--scope project`, nếu không skill sẽ vào thư mục chung của máy.

## Đã kiểm chứng
- Giá thật từ models.dev tải được và đọc được; Ollama thật kết nối và liệt kê đủ model qua giao diện mới.
- Code thật nhận ra key sai ở 15 trên 16 hãng trên mạng. NVIDIA trả danh sách cho mọi key, app nói rõ là chưa xác nhận được. **Chưa hãng nào thử bằng key đúng. LM Studio chưa thử.**
- Ollama thật qua giao diện mới: 4 giây khi model đã nạp. Khi Docker cùng chạy, RAM trống khoảng 15%: lần đầu nạp model có lúc quá 50 giây, lần sau 23 giây. Đo lại ở M2.
- Ollama thật: danh sách model và Thử model chạy được. Chưa thử với model Ollama trên mây thật.
- Keychain thật: lưu, đọc, xoá được bằng key giả.
- Gemini và OpenRouter thật: báo key sai đúng loại. **Chưa thử với key đúng.**
- Ollama có model chạy trên mây dù gọi qua 127.0.0.1, nên địa chỉ trên máy không có nghĩa là dữ liệu ở lại máy.
- Bản clone mới chạy được bằng một lệnh `make app` trên macOS. `make check` đạt trên Linux qua CI; `make app` chưa thử tay trên Linux.
- `orca worktree create` có đủ `--repo`, `--name`, `--agent`, `--prompt` (đọc từ trợ giúp của Orca 1.4.318, chưa tạo thử).

## Chưa kiểm chứng
Xem cuối `docs/ARCHITECTURE.md`.
