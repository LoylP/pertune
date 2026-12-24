# Tasks

Duyệt một lần, làm liền tất cả trong một PR.

## 1. Nền
- [x] 1.1 Chuyển phần kết nối sang `net`, thêm luật ranh giới; test cổng LLM đạt nguyên vẹn, test vi phạm mẫu cho luật mới
- [x] 1.2 Thêm `feedparser`, khoá phiên bản; viết quyết định 0004
- [x] 1.3 Nâng cấp CSDL cho nguồn, tin, bảng model, lần chạy; test nâng cấp từ CSDL hiện tại

## 2. Lấy tin
- [x] 2.1 Đọc RSS, Atom, Hacker News, GitHub; test bằng file hư cấu trong `fixtures/`, gồm file hỏng, HTML độc, giờ sai
- [x] 2.2 Tiến trình riêng, thời hạn, chuyển hướng an toàn; test nguồn treo, nguồn quá lớn, chuyển hướng vào mạng nội bộ
- [x] 2.3 Gộp trùng, từ khoá, giữ 90 ngày
- [x] 2.4 Tìm RSS từ địa chỉ trang web, xem trước

## 3. Bảng model
- [x] 3.1 Đọc Arena và Epoch; test sai định dạng, thiếu cột, bảng cũ

## 4. Pipeline
- [x] 4.1 Chạy, chống chạy trùng, lịch, nhật ký, khôi phục sau khi bị ngắt

## 5. Giao diện
- [x] 5.1 Trang Tin mới và Model mạnh
- [x] 5.2 Settings: Nguồn tin và Pipeline; cập nhật trang đầu
- [x] 5.3 Playwright với nguồn giả: lấy tin có một nguồn lỗi, thêm nguồn, tắt, chạy lại, dùng bàn phím; soi ảnh nền sáng, tối và màn hẹp

## 6. Hoàn tất
- [x] 6.1 `make check`, chạy thử với mọi nguồn thật và hai bảng thật khi Docker tắt, cập nhật README, `docs/ARCHITECTURE.md`, `docs/PRODUCT.md`, `docs/STATE.md`

## Workflow follow-up
- Người dùng thử và merge PR, rồi chạy `/openspec-archive-change`.
