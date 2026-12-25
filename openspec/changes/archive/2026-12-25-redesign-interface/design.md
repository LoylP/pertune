# Design

## Context

Đã mở và chụp trang thật ngày 2026-12-24.

| Nơi | Lấy | Không lấy |
|---|---|---|
| Kagi News: mỗi ngày một lần, từ RSS, mã nguồn mở | Danh sách có điểm kết thúc, màu theo chủ đề | Mọi tin trông như nhau |
| Particle | Khối màu, tiêu đề lớn, thứ bậc rõ | Ảnh từ mạng, nền chuyển màu |
| Reeder | Điều hướng bên trái, tách phần đọc khỏi phần cài đặt | Ba cột |

## Decisions

1. **Màu có nghĩa.** Tám màu cho tám nhu cầu, còn lại là trung tính. Màu không bao giờ là dấu hiệu duy nhất: tên nhu cầu luôn có mặt. Chữ đạt ít nhất 4,5:1 ở cả hai nền (đã tính).
2. **Phông.** `@fontsource/be-vietnam-pro` 5.3.1, phát hành 2026-12-06, giấy phép OFL-1.1. Vẽ cho tiếng Việt, đủ dấu. Chỉ lấy năm độ đậm 400, 500, 600, 700, 800, khoảng 45 KB mỗi độ đậm. Phục vụ từ máy nên `font-src 'self'` giữ nguyên.
3. **Không thêm thư viện giao diện.** Biểu tượng là sáu hình SVG tự vẽ. Quyết định 0002 giữ nguyên.
4. **Một chỗ khai báo.** Màu, chữ, bo góc nằm trong `theme.css`; nút, ô nhập, công tắc trong `ui.tsx`.

## Risks / Trade-offs

- [`docs/PRODUCT.md` ghi "ít màu"] → Sửa thành "màu chỉ để phân biệt loại nhu cầu".
- [Tiêu đề thật dài hơn mẫu] → Thử với tin thật trước khi mở PR.
