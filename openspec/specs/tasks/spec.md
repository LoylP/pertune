# tasks Specification

## Purpose

Giữ mọi việc của người dùng, cho biết hôm nay làm gì tiếp và theo đến khi xong.

## Requirements

### Requirement: Theo việc đến khi xong
Mỗi việc MUST có một trạng thái: Cần làm, Đang làm, Đang chờ người khác, Xong, Bỏ. Việc đang chờ MUST ghi chờ ai và ngày hỏi lại.

#### Scenario: Tới ngày hỏi lại
- **WHEN** hôm nay là ngày hỏi lại của một việc đang chờ
- **THEN** việc đó hiện ở Hôm nay kèm tên người cần hỏi

### Requirement: Hôm nay cho biết làm gì tiếp
Hôm nay MUST hiện việc kế tiếp nổi bật nhất, các việc còn lại theo buổi, việc chưa có giờ, và trục giờ bên cạnh.

#### Scenario: Xong việc kế tiếp
- **WHEN** người dùng đánh dấu xong việc kế tiếp
- **THEN** việc sau đó lên thay

#### Scenario: Chưa có việc nào
- **WHEN** hôm nay chưa có việc
- **THEN** app mời ghi điều đang vướng, không hiện ô số liệu trống

### Requirement: Tìm lại việc
Màn Việc MUST lọc được theo không gian và trạng thái, và tìm theo chữ không cần gõ dấu.

#### Scenario: Tìm không dấu
- **WHEN** người dùng tìm "kiem ke"
- **THEN** việc "Kiểm kê kệ B" hiện ra

### Requirement: Một cấp việc con
Việc MUST có được việc con, tối đa một cấp. Có việc con thì thời lượng của việc cha MUST là tổng các việc con.

#### Scenario: Thêm việc con
- **WHEN** một việc có hai việc con 30 phút
- **THEN** việc cha hiện 1 giờ

### Requirement: Hoàn tác
Mọi thay đổi về việc, ghi chú và khối lịch MUST hoàn tác được ngay sau khi làm.

#### Scenario: Nhận nhiều giờ một lúc
- **WHEN** người dùng nhận cả 3 giờ đề xuất rồi hoàn tác
- **THEN** cả 3 trở lại là đề xuất

#### Scenario: Mục đã bị sửa tiếp
- **WHEN** người dùng hoàn tác một thay đổi mà mục đó đã được sửa sau đó
- **THEN** app từ chối, nói vì sao và không ghi đè

### Requirement: Việc là riêng tư
Việc, ghi chú, lịch và tên người MUST NOT vào `public.db`, nhật ký hoặc bất kỳ yêu cầu mạng nào.

#### Scenario: Dùng hết mọi màn hình
- **WHEN** dữ liệu có một chuỗi riêng và mọi pipeline đã chạy
- **THEN** chuỗi đó không có trong `public.db`, phần in ra Terminal hay nội dung gửi đi
