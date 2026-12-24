# Proposal

## Why

Pertune mới có tài liệu, chưa có code. M0 dựng khung chạy được, để từ M1 trở đi mỗi tính năng có sẵn chỗ đặt, có kiểm tra tự động, và không phá được ranh giới dữ liệu riêng tư mà không ai hay.

## What Changes

Bạn sẽ thấy:
- Một lệnh `make app` mở Pertune trong trình duyệt. Trang đầu ghi app đang chạy, phiên bản nào, và nói thẳng là chưa có tính năng.
- Một lệnh `make check` chạy toàn bộ kiểm tra. GitHub chạy đúng lệnh đó và hiện dấu xanh hoặc đỏ.

Bên dưới:
- Backend FastAPI phục vụ luôn giao diện React đã build. Chỉ nghe ở 127.0.0.1, kiểm tra Host và Origin, có CSP.
- Đủ các module Python trong `docs/ARCHITECTURE.md`, phần lớn còn trống.
- Test ranh giới: module nào import sai chỗ thì `make check` đỏ.
- Kiểu dữ liệu TypeScript sinh từ OpenAPI. Hai đầu lệch nhau thì `make check` đỏ.

Không làm trong M0:
- Settings, key, gọi LLM, token phiên, CSDL và thư mục dữ liệu (M1).
- Docker, Horizon, thu thập tin (M2). MCP server (M3). Thẻ (M4).
- shadcn/ui: thêm ở M1, khi có form đầu tiên.

## Capabilities

### New Capabilities
- `app-runtime`: mở app bằng một lệnh, trang trạng thái, và lớp bảo vệ khi chạy trên máy.
- `module-boundaries`: module nào được nối với module nào, và cách phát hiện vi phạm.
- `quality-gate`: một lệnh kiểm tra chung cho máy của bạn và CI.

### Modified Capabilities

Không có.

## Impact

- Thư mục mới: `backend/`, `web/`, `.github/workflows/`. File mới: `Makefile`, `README.md`, `LICENSE` (MIT).
- Thư viện mới: xem bảng trong `design.md`. Duyệt đề xuất này là duyệt cả bảng đó.
- Cần có sẵn trên máy: `uv`, Node 26, `make`.
- CI cần một repo GitHub. Tạo repo, push và mở PR chỉ làm khi bạn yêu cầu.
