# 0002. M1 chưa dùng shadcn/ui

Ngày: 2026-12-24. Trạng thái: đã duyệt cùng đề xuất M1. Xem lại ở M4.

**Bối cảnh.** Kiến trúc ban đầu chọn shadcn/ui. Settings chỉ cần ô nhập, danh sách, nút và hộp xác nhận.

**Quyết định.** Dùng HTML có sẵn và Tailwind.

**Vì sao.** HTML có sẵn hỗ trợ bàn phím tốt và không thêm thư viện. Một số phần của Radix, nền của shadcn/ui, chèn style lúc chạy, có thể vướng CSP.

**Xem lại ở M4 (2026-12-24).** Vẫn giữ. Thẻ, làm quen và Kho chỉ cần nút, ô nhập và `details` có sẵn của HTML.
