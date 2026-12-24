# Trạng thái

Cập nhật: 2026-12-24. Viết lại file này khi xong mỗi việc, tối đa 80 dòng.

## Đang ở đâu
- M0: xong, đã merge PR #1.
- M1 (Settings và cổng LLM): đã duyệt, chia ba phần. **Phần A (nơi lưu và phiên) đã xong trên máy**, chờ người dùng tự thử. Phần B và C chưa có code.

Change đang mở: `openspec/changes/m1-settings-llm-gateway/`. Nhánh `m1-settings-llm-gateway`, chưa commit, chưa có PR.

## Chạy được gì
- `make app`: mở http://127.0.0.1:4747 bằng link dùng một lần. Đổi cổng bằng `PERTUNE_PORT`, đổi nơi lưu bằng `PERTUNE_DATA_DIR`.
- Trang đầu và Settings. Settings mới cho biết nơi lưu dữ liệu và ổ đĩa đã mã hoá chưa.
- CSDL SQLite ngoài repo, chỉ chủ máy đọc được, tự sao lưu trước khi nâng cấp.
- Mọi API dưới `/api/` đòi token phiên, trừ danh sách `PUBLIC_API`.
- `make check`: mọi kiểm tra. `make types`: sinh lại kiểu TypeScript sau khi đổi API.

Chưa gọi AI, chưa thu thập tin.

## Việc kế tiếp
1. Người dùng tự thử phần A.
2. Khi người dùng yêu cầu: commit, push, mở PR cho phần A.
3. Phần B: cổng LLM với Ollama (mục 2 trong `tasks.md`).
4. Phần C: key, Gemini, OpenRouter, địa chỉ tuỳ chỉnh, hạn mức.

## Điều vướng và lưu ý
- Máy chưa có Docker. M1 không cần, M2 cần để chạy Horizon.
- uv và npm tự chặn thư viện ra dưới 14 ngày (`backend/pyproject.toml`, `web/.npmrc`).
- TypeScript giữ ở 5.9 vì `openapi-typescript` chưa nhận bản mới hơn.
- Không dùng `TestClient` của FastAPI: nó cần `httpx2`, chưa được duyệt.
- Test ranh giới không thấy dữ liệu truyền qua `api`. M1 phải kiểm tra nhãn dữ liệu lúc chạy.
- OpenSpec trong repo tạo bằng bản 2.3.0: `npx -y @fission-ai/openspec@2.3.0 <lệnh>`. Khi cài lại phải thêm `--scope project`, nếu không skill sẽ vào thư mục chung của máy.

## Đã kiểm chứng
- Ollama có model chạy trên mây dù gọi qua 127.0.0.1, nên địa chỉ trên máy không có nghĩa là dữ liệu ở lại máy.
- Bản clone mới chạy được bằng một lệnh `make app` trên macOS. `make check` đạt trên Linux qua CI; `make app` chưa thử tay trên Linux.
- `orca worktree create` có đủ `--repo`, `--name`, `--agent`, `--prompt` (đọc từ trợ giúp của Orca 1.4.318, chưa tạo thử).

## Chưa kiểm chứng
Xem cuối `docs/ARCHITECTURE.md`.
