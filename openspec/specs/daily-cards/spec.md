# daily-cards Specification

## Purpose

Mỗi ngày chọn một số ít tin cho riêng người dùng bằng quy tắc trên máy, có lý do thật và có điểm kết thúc.

## Requirements

### Requirement: Tối đa 25 tin rồi hết
Bản tin MUST hiện tối đa 25 tin mỗi ngày, xếp tin hợp nhất lên trước, có điểm kết thúc, và giữ nguyên danh sách tới hết ngày.

#### Scenario: Có tin mới trong ngày
- **WHEN** pipeline lấy thêm tin sau khi danh sách đã chốt
- **THEN** danh sách hôm nay không đổi

#### Scenario: Bật AI sau khi đã có danh sách
- **WHEN** người dùng kết nối một hãng AI trong ngày
- **THEN** danh sách hôm nay không đổi

#### Scenario: Ít tin
- **WHEN** không đủ bài phù hợp
- **THEN** app hiện ít hơn 25 tin và không lấp bằng bài cũ

### Requirement: Chọn bằng quy tắc trên máy
Việc chọn và xếp hạng MUST NOT gọi AI. Tắt hết AI hoặc chưa khai sở thích thì Bản tin vẫn dùng được.

#### Scenario: AI tắt
- **WHEN** người dùng chưa kết nối hãng AI nào
- **THEN** Bản tin hiện tiêu đề và đoạn trích gốc

#### Scenario: Chưa khai sở thích
- **WHEN** người dùng chưa khai gì trong Settings → Bản tin
- **THEN** app chọn tin mới và nhiều nguồn cùng nói tới

### Requirement: Lý do thật
Mỗi thẻ MUST nêu vì sao được chọn, đúng với yếu tố góp điểm cao nhất.

#### Scenario: Khớp mục tiêu
- **WHEN** thẻ được chọn vì có từ trong mục tiêu của người dùng
- **THEN** lý do nêu từ đó

### Requirement: Có tin ngoài sở thích
Khi có bài phù hợp để làm việc đó, ít nhất 1 trong 5 tin đầu MUST nằm ngoài mọi sở thích đã khai và được ghi rõ.

#### Scenario: Đủ bài
- **WHEN** có bài không khớp sở thích nào và không thuộc loại người dùng không cần
- **THEN** một trong 5 tin đầu là bài như vậy và nói là ngoài sở thích

### Requirement: Thẻ không dồn về một chỗ
Khi còn bài phù hợp khác, 5 tin đầu MUST có tối đa 2 tin từ một nguồn, và cả 25 tin MUST có tối đa 5 tin từ một nguồn.

#### Scenario: Một nguồn đăng nhiều
- **WHEN** một nguồn có nhiều bài khớp nhất và nguồn khác cũng có bài phù hợp
- **THEN** nguồn đó có tối đa 2 trong 5 tin đầu và 5 tin tổng cộng

### Requirement: Hành động trên thẻ
Người dùng MUST biến được một tin thành việc kèm link bài, và bỏ qua được tin. Tiêu đề việc MUST sửa được.

#### Scenario: Thành việc
- **WHEN** người dùng bấm Thành việc ở một tin
- **THEN** có một việc mới kèm link bài

#### Scenario: Tin nguồn đã quá 90 ngày
- **WHEN** tin gốc bị xoá vì cũ
- **THEN** việc tạo từ tin đó vẫn còn nguyên kèm link

#### Scenario: Bỏ qua
- **WHEN** người dùng bỏ qua một tin
- **THEN** tin đó không được chọn lại vào ngày khác
