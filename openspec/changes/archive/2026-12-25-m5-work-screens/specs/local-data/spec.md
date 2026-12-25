# local-data

## ADDED Requirements

### Requirement: Sao lưu hằng ngày
App MUST sao lưu CSDL một lần mỗi ngày khi mở, giữ 14 bản hằng ngày gần nhất, và MUST NOT tự xoá bản sao lưu trước khi nâng cấp. Settings MUST cho xem, khôi phục và xoá bản sao lưu.

#### Scenario: Mở app nhiều lần trong ngày
- **WHEN** người dùng mở app ba lần trong một ngày
- **THEN** chỉ có một bản sao lưu của ngày đó

#### Scenario: Xoá hẳn ghi chú
- **WHEN** người dùng xoá hẳn một ghi chú
- **THEN** app nói bản sao lưu cũ vẫn còn ghi chú đó và chỉ chỗ xoá

#### Scenario: Ổ đĩa đầy
- **WHEN** không sao lưu được
- **THEN** app vẫn mở và nói rõ là hôm nay chưa có bản sao lưu
