# onboarding

## MODIFIED Requirements

### Requirement: Người dùng thấy và sửa được điều app hiểu
Settings → Bản tin MUST cho xem, sửa và xoá nhu cầu, từ cần để ý và mục tiêu dùng để chọn tin.

#### Scenario: Sửa sau này
- **WHEN** người dùng đổi nhu cầu trong Settings
- **THEN** tin từ ngày hôm sau theo lựa chọn mới

#### Scenario: Xoá
- **WHEN** người dùng xoá hồ sơ
- **THEN** hồ sơ và mọi hành động đã ghi trên tin không còn trong CSDL, việc và ghi chú không đổi

## REMOVED Requirements

### Requirement: Làm quen ngắn và bỏ qua được
**Reason**: App mở ra là ghi được việc, không cần hỏi trước.
**Migration**: Hồ sơ đã khai vẫn dùng để chọn tin và sửa ở Settings → Bản tin.
