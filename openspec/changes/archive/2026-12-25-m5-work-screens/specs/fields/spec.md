# fields

## MODIFIED Requirements

### Requirement: Thêm lĩnh vực bất kỳ
Mục Cách làm của Bản tin MUST hiện các lĩnh vực có sẵn và lĩnh vực người dùng đã có. Người dùng MUST thêm, cập nhật và xoá được lĩnh vực bất kỳ. App MUST hiện đúng các câu sẽ gửi và nơi nhận, cho sửa, và chỉ gửi khi người dùng bấm. App MUST NOT tự cập nhật lĩnh vực.

#### Scenario: Thêm lĩnh vực
- **WHEN** người dùng nhập tên và duyệt các câu tìm
- **THEN** app tìm nguồn, đọc, viết và hiện lĩnh vực cùng khuôn với lĩnh vực có sẵn

#### Scenario: Chưa bấm gửi
- **WHEN** người dùng đóng màn duyệt câu tìm
- **THEN** không có gì rời máy

#### Scenario: Đã bật tự cập nhật ở bản trước
- **WHEN** app mở sau khi nâng cấp
- **THEN** không lĩnh vực nào tự cập nhật và nội dung cũ còn nguyên

## REMOVED Requirements

### Requirement: Nhập lĩnh vực làm ở nơi khác
**Reason**: Skill tạo ra file đó không còn.
**Migration**: Lĩnh vực đã nhập vẫn còn và xem được.
