# daily-cards Specification

## Purpose

Mỗi ngày chọn một số ít tin cho riêng người dùng bằng quy tắc trên máy, có lý do thật và có điểm kết thúc.

## Requirements

### Requirement: Tối đa 5 thẻ rồi hết
Hôm nay MUST hiện tối đa 5 thẻ, có điểm kết thúc, và giữ nguyên danh sách tới hết ngày.

#### Scenario: Có tin mới trong ngày
- **WHEN** pipeline lấy thêm tin sau khi danh sách đã chốt
- **THEN** danh sách hôm nay không đổi

#### Scenario: Ít tin
- **WHEN** không đủ bài phù hợp
- **THEN** app hiện ít hơn 5 thẻ và không lấp bằng bài cũ

### Requirement: Chọn bằng quy tắc trên máy
Việc chọn và xếp hạng MUST NOT gọi AI. Tắt hết AI thì Hôm nay vẫn dùng được.

#### Scenario: AI tắt
- **WHEN** người dùng chưa kết nối hãng AI nào
- **THEN** Hôm nay hiện thẻ với tiêu đề và đoạn trích gốc

### Requirement: Lý do thật
Mỗi thẻ MUST nêu vì sao được chọn, đúng với yếu tố góp điểm cao nhất.

#### Scenario: Khớp mục tiêu
- **WHEN** thẻ được chọn vì có từ trong mục tiêu của người dùng
- **THEN** lý do nêu từ đó

### Requirement: Một thẻ ngoài sở thích
Khi có bài phù hợp để làm việc đó, 1 trong 5 thẻ MUST nằm ngoài mọi sở thích đã khai (nhu cầu, từ cần để ý, điều đang theo dõi) và được ghi rõ.

#### Scenario: Đủ bài
- **WHEN** có bài không khớp sở thích nào và không thuộc loại người dùng không cần
- **THEN** một thẻ là bài như vậy và nói là ngoài sở thích

### Requirement: Thẻ không dồn về một chỗ
Khi còn bài phù hợp khác, danh sách MUST có tối đa 2 thẻ từ một nguồn và tối đa 2 thẻ cho một nhu cầu.

#### Scenario: Một nguồn đăng nhiều
- **WHEN** một nguồn có nhiều bài khớp nhất và nguồn khác cũng có bài phù hợp
- **THEN** nguồn đó có tối đa 2 thẻ

### Requirement: Hành động trên thẻ
Người dùng MUST bỏ qua và theo dõi được thẻ. Kho MUST giữ thẻ đang theo dõi và thẻ các ngày trước.

#### Scenario: Bỏ qua
- **WHEN** người dùng bỏ qua một thẻ
- **THEN** thẻ đó không được chọn lại vào ngày khác

#### Scenario: Tin nguồn đã quá 90 ngày
- **WHEN** tin gốc bị xoá vì cũ
- **THEN** thẻ đang theo dõi vẫn còn trong Kho kèm link
