# Proposal

## Why

Người dùng thấy giao diện xấu. Đúng vậy: mọi trang là một cột chữ hẹp trên nền kem, dùng phông mặc định của máy, năm thẻ trông y như nhau, và Settings là một trang dài hơn 3.800 điểm ảnh trên điện thoại.

## What Changes

- **Khung:** thanh điều hướng bên trái trên máy tính, ở đáy trên điện thoại. Mức dùng AI trên điện thoại mở từ Settings.
- **Hôm nay:** ngày là tiêu đề lớn. Thẻ đầu là khối màu lớn, bốn thẻ sau xếp hai cột. Mỗi loại nhu cầu có một màu riêng, luôn kèm tên.
- **Settings:** chia năm mục Sở thích, AI, Nguồn tin, Claude, Dữ liệu. Tên và giải thích bên trái, nút bên phải.
- **Kho, Tin mới, Model mạnh, Mức dùng AI, Làm quen:** theo cùng khuôn chữ, màu và khoảng cách.
- **Phông Be Vietnam Pro,** nằm sẵn trong app, không tải từ mạng.

Không làm: đổi cách chọn thẻ, đổi API hoặc dữ liệu, thêm chức năng, ảnh từ bài báo (máy chủ ảnh sẽ biết bạn đọc gì), thư viện giao diện.

## Capabilities

### New Capabilities
- `interface-design`: khung, màu, chữ và cách hiển thị chung.

### Modified Capabilities

Không có.

## Impact

Chỉ `web/`, cộng một thư viện phông (xem `design.md`). CSP giữ nguyên. Test hiện có được sửa chỗ tìm phần tử khi bố cục đổi, giữ nguyên điều chúng kiểm tra.
