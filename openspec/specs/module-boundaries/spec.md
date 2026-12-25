# module-boundaries Specification

## Purpose

Giữ cho không phần nào vừa đọc dữ liệu riêng tư, vừa đọc nội dung lạ, vừa gửi được ra Internet.

## Requirements

### Requirement: Phần giữ dữ liệu riêng tư không ra mạng
`store`, `learn` và `tasks` MUST NOT import thư viện mạng, `collect`, `llm`, `mcp` hoặc `handoff`, dù trực tiếp hay qua module khác.

#### Scenario: Thêm thư viện mạng vào phần riêng tư
- **WHEN** code trong `learn` import một thư viện HTTP
- **THEN** kiểm tra ranh giới thất bại và nêu tên hai bên vi phạm

### Requirement: Phần ra mạng không đọc dữ liệu riêng tư
`collect`, `llm` và `handoff` MUST NOT import `store`, `learn` hoặc `tasks`, dù trực tiếp hay qua module khác.

#### Scenario: Đi vòng qua module trung gian
- **WHEN** `llm` import một module, và module đó import `store`
- **THEN** kiểm tra ranh giới thất bại và nêu cả đường đi

### Requirement: Xếp hạng tách khỏi phần gọi LLM
Trong `cards`, phần xếp hạng MUST NOT chạm tới `llm`.

#### Scenario: Phần xếp hạng gọi LLM
- **WHEN** phần xếp hạng import `llm`
- **THEN** kiểm tra ranh giới thất bại

### Requirement: MCP server đứng riêng
`mcp` MUST NOT import module nào khác của Pertune.

#### Scenario: MCP chạm tới CSDL chính
- **WHEN** `mcp` import `store`
- **THEN** kiểm tra ranh giới thất bại

### Requirement: Chỉ api được nối các phần
Không module nào MUST được import `api`, và `api` MUST NOT import trực tiếp thư viện gọi ra Internet.

#### Scenario: Module khác dùng ngược api
- **WHEN** `collect` import `api`
- **THEN** kiểm tra ranh giới thất bại

### Requirement: Module mới phải được khai báo
Kiểm tra MUST thất bại khi có module cấp một chưa được xếp vào luật ranh giới nào.

#### Scenario: Thêm module mà quên khai báo
- **WHEN** xuất hiện một module cấp một không có trong danh sách
- **THEN** kiểm tra thất bại và nêu tên module đó

### Requirement: Luật ranh giới được chứng minh là bắt được lỗi
Bộ test MUST cố ý tạo vi phạm trên bản sao tạm và xác nhận từng luật báo lỗi.

#### Scenario: Một luật bị gỡ hoặc viết sai
- **WHEN** một luật ranh giới không còn bắt được vi phạm mẫu của nó
- **THEN** bộ test thất bại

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

### Requirement: Luật kết nối nằm một chỗ
`net` MUST giữ luật kết nối ra Internet cho `llm` và `collect`, và MUST NOT import module nào khác của Pertune. Phần giữ dữ liệu riêng tư MUST NOT import `net`.

#### Scenario: Phần riêng tư dùng net
- **WHEN** `store` import `net`, dù trực tiếp hay qua module khác
- **THEN** kiểm tra ranh giới thất bại

#### Scenario: collect tự mở kết nối
- **WHEN** `collect` import thẳng một thư viện HTTP thay vì `net`
- **THEN** kiểm tra ranh giới thất bại

### Requirement: MCP server không tự ra mạng
Code của `mcp` MUST NOT import trực tiếp thư viện mạng hoặc thư viện chạy chương trình khác.

#### Scenario: Thêm lời gọi mạng vào mcp
- **WHEN** `mcp` import một thư viện HTTP
- **THEN** kiểm tra ranh giới thất bại

### Requirement: Quy tắc là hàm thuần
`capture` và `plan` MUST NOT import thư viện mạng, `store`, `llm`, `collect`, `net` hoặc thư viện chạy chương trình khác.

#### Scenario: Quy tắc đọc CSDL
- **WHEN** `plan` import `store`
- **THEN** kiểm tra ranh giới thất bại

### Requirement: Phần lấy tin không biết việc của người dùng
Phần nối pipeline và Bản tin MUST NOT import phần nối việc, ghi chú và lịch. Nút Thành việc MUST đi từ phía việc sang tin, không ngược lại.

#### Scenario: Pipeline đọc việc
- **WHEN** phần nối pipeline import phần nối việc
- **THEN** kiểm tra ranh giới thất bại
