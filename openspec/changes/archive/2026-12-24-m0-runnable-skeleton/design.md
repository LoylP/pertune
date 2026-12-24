# Design

## Context

Repo chỉ có tài liệu. Lý do làm: xem `proposal.md`. Ranh giới và lựa chọn chính: `docs/ARCHITECTURE.md`.

Máy hiện tại: macOS, chip Apple, 16 GB RAM, có uv, Node 26, Orca CLI, Ollama. Chưa có Docker; M0 không cần.

## Goals / Non-Goals

**Goals:**
- Ít mảnh ghép nhất mà vẫn đạt ba tiêu chí của M0.
- Ranh giới module có hiệu lực trước khi có dữ liệu thật.

**Non-Goals:**
- Chế độ dev tự tải lại, đóng gói thành app macOS, bản phát hành, cập nhật tự động.

## Decisions

### 1. Cấu trúc
```
Makefile              app, check, types
backend/              pyproject.toml, uv.lock, src/pertune/, tests/
  src/pertune/        api collect cards llm learn tasks store mcp handoff
web/                  package.json, package-lock.json, src/, e2e/
.github/workflows/    check.yml
```
`cards` có hai phần: `rank` (được đọc dữ liệu riêng tư) và `write` (được gọi LLM). `engines/` thêm ở M2. Module trống chỉ có một dòng mô tả.

### 2. `make` làm cửa vào
`make app` và `make check` gọi thẳng uv và npm. Đã cân nhắc `just` và script riêng: phải cài thêm hoặc tự viết. `make` thường có sẵn cùng git trên macOS và Linux.

### 3. Một tiến trình, một cổng cố định
FastAPI phục vụ API và file tĩnh ở `127.0.0.1:4747`. Đổi cổng bằng biến `PERTUNE_PORT`. Cổng cố định để bookmark được và để kiểm tra Host, Origin chính xác. Không tự nhảy sang cổng khác khi bận.

### 4. Bảo vệ ngay từ M0, token phiên để M1
Host, Origin và CSP rẻ và khó thêm muộn, nên làm ngay. Token phiên bảo vệ dữ liệu và thao tác ghi; M0 chỉ có một API đọc trạng thái, nên token đi cùng Settings ở M1. Tắt trang tài liệu API tự động của FastAPI vì nó tải script từ CDN.

### 5. import-linter cho ranh giới
Công cụ này bắt cả import đi vòng, và tính cả thư viện ngoài. Đã cân nhắc tự viết bằng `ast`: phải tự lần đường đi vòng. Phần riêng tư còn có danh sách thư viện ngoài được phép (hiện chỉ `pydantic`), nên thư viện mạng lạ cũng bị chặn. Một test nhỏ kiểm tra module nào chưa được khai báo. Test khác chép package ra thư mục tạm, chèn từng vi phạm rồi xác nhận công cụ báo lỗi.

`api` là nơi duy nhất nối các phần, nên nó gián tiếp chạm tới tất cả. Luật "dù qua module khác" không áp dụng cho `api`.

### 6. Kiểu dữ liệu từ OpenAPI
Backend xuất schema không cần chạy server, `openapi-typescript` sinh file kiểu, file này được commit. `make check` sinh lại vào chỗ tạm rồi so sánh.

### 7. Quy tắc 14 ngày do máy giữ
Dùng `exclude-newer` của uv và `min-release-age` của npm. Cài từ file khoá: `uv sync --locked`, `npm ci`. GitHub Actions khoá theo commit SHA.

### 8. Thư viện
Đã tra PyPI và npm ngày 2026-12-24. Khi cài, uv và npm chặn ba bản ra trong ngày 2026-12-10 vì còn thiếu vài giờ mới đủ 14 ngày, nên fastapi, ruff và @playwright/test lùi một bậc so với bảng lúc duyệt.

| Thư viện | Bản | Ngày | Giấy phép | Để làm gì |
|---|---|---|---|---|
| fastapi | 0.166.0 | 2026-12-09 | MIT | API |
| uvicorn | 0.56.0 | 2026-12-07 | BSD-3-Clause | Chạy API |
| pytest | 9.2.0 | 2026-10-27 | MIT | Test |
| httpx | 0.29.0 | 2026-11-26 | BSD-3-Clause | Chỉ dùng trong test ở M0 |
| ruff | 0.17.6 | 2026-11-19 | MIT | Định dạng, lỗi thường gặp |
| pyright | 1.1.414 | 2026-09-10 | MIT | Kiểm tra kiểu |
| import-linter | 2.17 | 2026-11-18 | BSD-2-Clause | Ranh giới module |
| react, react-dom | 19.3.1 | 2026-10-14 | MIT | Giao diện |
| vite | 8.4.2 | 2026-12-08 | MIT | Build |
| @vitejs/plugin-react | 6.3.1 | 2026-12-02 | MIT | Nối React với Vite |
| tailwindcss, @tailwindcss/vite | 4.3.5 | 2026-11-06 | MIT | Màu, chữ, khoảng cách khai báo một chỗ |
| typescript | 5.9.3 | 2025 | Apache-2.0 | Xem ghi chú |
| openapi-typescript | 7.13.0 | 2026-02-11 | MIT | Sinh kiểu |
| openapi-fetch | 0.17.0 | 2026-02-11 | MIT | Gọi API đúng kiểu |
| eslint | 10.16.0 | 2026-11-27 | MIT | Lỗi thường gặp |
| typescript-eslint | 8.75.0 | 2026-12-07 | MIT | ESLint đọc TypeScript |
| eslint-plugin-react-hooks | 7.1.1 | 2026-04-17 | MIT | Lỗi React hay gặp |
| vitest | 5.1.2 | 2026-11-25 | MIT | Test giao diện |
| @playwright/test | 1.65.2 | 2026-12-01 | Apache-2.0 | Mở app thật để thử |

Gói đi kèm, cùng quy tắc: `grimp` 3.20 (có sẵn trong import-linter, test ranh giới gọi trực tiếp), `@eslint/js` 10.0.1, `jsdom` 31.0.1, `@testing-library/react` 16.3.3, `@testing-library/dom` 10.4.2, `@types/node` 26.6.11, `@types/react` 19.3.3, `@types/react-dom` 19.3.0.

Không dùng `TestClient` của FastAPI: nó đang chuyển sang `httpx2`, thư viện chưa được duyệt. Test gọi app qua `httpx.ASGITransport`.

TypeScript giữ ở 5.9 vì `openapi-typescript` 7.13.0 chỉ nhận bản 5, và `typescript-eslint` 8.75.0 chưa nhận bản 7.

Python 3.13, do uv tự tải nếu máy chưa có. Phông chữ dùng phông hệ thống; chọn phông riêng khi thiết kế thẻ ở M4.

## Risks / Trade-offs

- [Test import không thấy dữ liệu được truyền qua `api`] → `api` giữ mỏng. Từ M1, cổng LLM kiểm tra nhãn dữ liệu lúc chạy. Test import là một lớp, không phải bằng chứng đầy đủ.
- [Import động, hoặc gọi chương trình ngoài bằng `subprocess`, lọt qua kiểm tra] → Cấm `subprocess` và `importlib` trong `store`, `learn`, `tasks`.
- [Playwright phải tải trình duyệt, lần kiểm tra đầu chậm] → Chỉ tải bản Chromium không giao diện, khoảng 100 MB, một lần trên mỗi máy.
- [CI chỉ chạy Linux trong khi bạn dùng macOS] → `make check` chạy trên máy bạn trước mỗi PR.
