# Tasks

## 1. Khung và công cụ

- [x] 1.1 Tạo nhánh `m0-runnable-skeleton`, `.gitignore` và cấu trúc thư mục; `git status` không hiện file sinh ra khi build
- [x] 1.2 Tạo `backend/` với phiên bản trong design.md và `exclude-newer`; `uv sync --locked` chạy sạch và file khoá không có bản dưới 14 ngày
- [x] 1.3 Tạo `web/` với phiên bản trong design.md và `min-release-age`; `npm ci` chạy sạch, không có xung đột peer dependency

## 2. Ranh giới module

- [x] 2.1 Tạo các module trống, gồm `cards.rank` và `cards.write`; test import được tất cả
- [x] 2.2 Viết luật import-linter cho mọi yêu cầu trong `module-boundaries`; `lint-imports` đạt trên code hiện tại
- [x] 2.3 Viết test chèn vi phạm mẫu trên bản sao tạm, gồm một trường hợp đi vòng; mỗi luật báo lỗi đúng chỗ
- [x] 2.4 Viết test bắt module chưa khai báo; test đỏ khi thêm thử một module lạ

## 3. Backend

- [x] 3.1 Viết API trạng thái trả tên và phiên bản, tắt trang tài liệu tự động; test API đạt
- [x] 3.2 Thêm kiểm tra Host, Origin và CSP cho mọi phản hồi, kể cả phản hồi lỗi; test Host lạ, Origin lạ và sai cổng đều bị từ chối
- [x] 3.3 Viết lệnh khởi động ở 127.0.0.1, báo cổng bận, mở trình duyệt, dừng bằng Ctrl+C; test cổng bận và test không nghe ở địa chỉ mạng đều đạt

## 4. Giao diện

- [x] 4.1 Sinh kiểu từ OpenAPI bằng `make types`; test sửa thử API làm bước so sánh báo lỗi và nêu lệnh cần chạy
- [x] 4.2 Làm trang trạng thái với màu, chữ, khoảng cách khai báo một chỗ; Vitest đạt cho hai trường hợp đang chạy và mất kết nối
- [x] 4.3 Cho backend phục vụ giao diện đã build; Playwright mở trang, thấy phiên bản, không có yêu cầu ra ngoài và không vi phạm CSP

## 5. Hai lệnh chung và CI

- [x] 5.1 Viết `make app`; chạy được trên một bản clone mới trong thư mục tạm
- [x] 5.2 Viết `make check` gom mọi kiểm tra, chạy song song phần không phụ thuộc nhau; đạt trên code sạch, và cố ý làm hỏng từng phần thì lệnh đỏ
- [x] 5.3 Viết `README.md` ngắn: cần cài gì, hai lệnh, trạng thái dự án; làm theo đúng README trên bản clone mới
- [x] 5.4 Thêm `LICENSE` MIT; giấy phép trong hai file khai báo thư viện khớp với file này
- [x] 5.5 Viết workflow CI chạy `make check`, quyền chỉ đọc, action khoá theo SHA; kiểm tra cú pháp file workflow đạt

## 6. Kiểm tra cuối

- [x] 6.1 Chạy `make check`, dán kết quả thật; mở app và thử tay trang trạng thái, tắt backend, cổng bận
- [x] 6.2 Viết lại `docs/STATE.md` và đưa người dùng tối đa 5 bước tự kiểm tra
- [ ] 6.3 Khi người dùng yêu cầu push và mở PR: xác nhận CI xanh trên GitHub

## Workflow follow-up

- Người dùng tự thử và đồng ý M0 đã đạt.
- Merge do người dùng làm, rồi chạy `/openspec-archive-change`.
