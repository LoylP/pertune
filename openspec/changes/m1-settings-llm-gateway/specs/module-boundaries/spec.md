# Spec Delta

## ADDED Requirements

### Requirement: Chỉ cổng LLM chạm kho khoá
Ngoài `llm`, không module nào MUST được import thư viện kho khoá.

#### Scenario: Module khác đọc key
- **WHEN** `collect` hoặc `api` import thư viện kho khoá
- **THEN** kiểm tra ranh giới thất bại

### Requirement: Nhãn dữ liệu là phần trung lập
Module nhãn MUST NOT import module nào khác của Pertune hoặc thư viện mạng, để mọi phần dùng chung được mà không nối chúng với nhau.

#### Scenario: Module nhãn import phần khác
- **WHEN** module nhãn import `store`
- **THEN** kiểm tra ranh giới thất bại
