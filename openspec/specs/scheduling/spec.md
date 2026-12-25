# scheduling Specification

## Purpose

Tìm giờ cho việc bằng quy tắc, nói vì sao, và để người dùng quyết.

## Requirements

### Requirement: Xếp giờ bằng quy tắc
App MUST đề xuất giờ mà không dùng AI. Cùng dữ liệu và cùng thời điểm MUST luôn ra cùng kết quả. Đề xuất MUST nằm trong giờ làm, không trùng khối khác, và không sau hạn.

#### Scenario: Không còn chỗ trước hạn
- **WHEN** không khoảng trống nào trước hạn đủ dài
- **THEN** app nói rõ không xếp được và không đặt sau hạn

#### Scenario: Việc dài
- **WHEN** một việc dài hơn 90 phút
- **THEN** app chia thành các phần từ 30 phút trở lên

### Requirement: Đề xuất chờ người dùng nhận
Khối đề xuất MUST trông khác khối đã nhận, không chỉ khác màu. App MUST NOT tự dời khối đã nhận.

#### Scenario: Thêm việc gấp
- **WHEN** một việc gấp mới cần chỗ
- **THEN** các khối đã nhận giữ nguyên giờ

### Requirement: Nói vì sao
Mỗi khối MUST cho biết vì sao ở giờ đó, đúng với quy tắc đã dùng.

#### Scenario: Thời lượng tạm tính
- **WHEN** người dùng không ghi thời lượng
- **THEN** lý do nói app tạm tính 30 phút

### Requirement: Báo quá tải
Khi việc của hôm nay cần nhiều giờ hơn chỗ trống, app MUST nói thiếu bao nhiêu và gợi ý một việc dời được mà không trễ hạn.

#### Scenario: Thiếu giờ
- **WHEN** hôm nay còn 45 phút trống và cần 2 giờ
- **THEN** app nói thiếu 1 giờ 15 và nêu việc nên dời, người dùng bấm mới dời

### Requirement: Đổi giờ bằng nhiều cách
Người dùng MUST đổi giờ được bằng kéo thả, phím mũi tên và form. Thả vào giờ cố định, khối đã nhận hoặc giờ đã qua MUST bị từ chối kèm lý do.

#### Scenario: Chỉ dùng bàn phím
- **WHEN** một khối đang được chọn và người dùng bấm mũi tên xuống
- **THEN** khối dời 15 phút và vẫn được chọn

#### Scenario: Thả vào giờ họp
- **WHEN** người dùng thả một khối lên giờ họp cố định
- **THEN** khối về chỗ cũ và app nêu tên cuộc họp

### Requirement: Giờ cố định theo tuần
Người dùng MUST đặt được giờ làm việc, khối cố định lặp theo tuần, và bỏ một ngày riêng lẻ.

#### Scenario: Nghỉ họp một hôm
- **WHEN** người dùng bỏ cuộc họp của riêng thứ 5 tuần này
- **THEN** các tuần khác không đổi và giờ đó xếp việc được

### Requirement: Việc chưa xong không trôi mất
Lần mở app đầu tiên của ngày, app MUST hỏi từng việc chưa xong của ngày trước: dời, chia nhỏ hay bỏ.

#### Scenario: Nghỉ hai ngày
- **WHEN** người dùng mở app sau hai ngày
- **THEN** mọi việc chưa xong từ các ngày đó được hỏi một lần
