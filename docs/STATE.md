# Trạng thái

Cập nhật: 2026-12-24. Viết lại file này khi xong mỗi việc, tối đa 80 dòng.

## Đang ở đâu
Mốc M0 (khung chạy được), nhánh `m0-runnable-skeleton`. Code đã xong và đạt kiểm tra trên máy. PR #1 đã mở, CI xanh. Chờ người dùng tự thử và merge.

Change đang mở: `openspec/changes/m0-runnable-skeleton/`, đã xong mọi mục, chưa archive.

## Chạy được gì
- `make app`: mở trang trạng thái ở http://127.0.0.1:4747. Đổi cổng bằng `PERTUNE_PORT`.
- `make check`: định dạng, kiểu, test, ranh giới module, khớp API, mở thử app bằng Chromium.
- `make types`: sinh lại kiểu TypeScript sau khi đổi API.

Chưa có tính năng nào. Các module ngoài `api` còn trống.

## Việc kế tiếp
1. Người dùng tự thử rồi merge PR #1.
2. `/openspec-archive-change`.
3. Đề xuất M1: Settings và cổng LLM, gồm token phiên, CSDL, kho khoá.

## Điều vướng và lưu ý
- Máy chưa có Docker. M1 không cần, M2 cần để chạy Horizon.
- uv và npm tự chặn thư viện ra dưới 14 ngày (`backend/pyproject.toml`, `web/.npmrc`).
- TypeScript giữ ở 5.9 vì `openapi-typescript` chưa nhận bản mới hơn.
- Không dùng `TestClient` của FastAPI: nó cần `httpx2`, chưa được duyệt.
- Test ranh giới không thấy dữ liệu truyền qua `api`. M1 phải kiểm tra nhãn dữ liệu lúc chạy.
- OpenSpec trong repo tạo bằng bản 2.3.0: `npx -y @fission-ai/openspec@2.3.0 <lệnh>`. Khi cài lại phải thêm `--scope project`, nếu không skill sẽ vào thư mục chung của máy.

## Đã kiểm chứng
- Bản clone mới chạy được bằng một lệnh `make app` trên macOS. `make check` đạt trên Linux qua CI; `make app` chưa thử tay trên Linux.
- `orca worktree create` có đủ `--repo`, `--name`, `--agent`, `--prompt` (đọc từ trợ giúp của Orca 1.4.318, chưa tạo thử).

## Chưa kiểm chứng
Xem cuối `docs/ARCHITECTURE.md`.
