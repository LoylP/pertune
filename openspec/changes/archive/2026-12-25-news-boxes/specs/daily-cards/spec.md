# daily-cards

## RENAMED Requirements
- FROM: `### Requirement: Tối đa 5 thẻ rồi hết`
- TO: `### Requirement: Tối đa 25 tin rồi hết`

## MODIFIED Requirements

### Requirement: Tối đa 25 tin rồi hết
Hôm nay MUST hiện tối đa 25 tin, 5 tin hợp nhất ở box lớn và phần còn lại ở box nhỏ, có điểm kết thúc, và giữ nguyên danh sách tới hết ngày trừ khi người dùng tự bấm đổi.

#### Scenario: Có tin mới trong ngày
- **WHEN** pipeline lấy thêm tin sau khi danh sách đã chốt
- **THEN** danh sách hôm nay không đổi

#### Scenario: Bật AI sau khi đã có danh sách
- **WHEN** AI viết xong nhiều tin khác với tin đang hiện và người dùng bấm đổi bản tin
- **THEN** danh sách nghiêng về tin đã viết và giữ mọi tin người dùng đã xem

#### Scenario: Ít tin
- **WHEN** không đủ bài phù hợp
- **THEN** app hiện ít hơn 25 tin và không lấp bằng bài cũ

### Requirement: Một thẻ ngoài sở thích
Khi có bài phù hợp để làm việc đó, 1 trong 5 box lớn MUST nằm ngoài mọi sở thích đã khai (nhu cầu, từ cần để ý, điều đang theo dõi) và được ghi rõ.

#### Scenario: Đủ bài
- **WHEN** có bài không khớp sở thích nào và không thuộc loại người dùng không cần
- **THEN** một box lớn là bài như vậy và nói là ngoài sở thích

### Requirement: Thẻ không dồn về một chỗ
Khi còn bài phù hợp khác, 5 box lớn MUST có tối đa 2 tin từ một nguồn và tối đa 2 tin cho một nhu cầu, và cả 25 tin MUST có tối đa 5 tin từ một nguồn.

#### Scenario: Một nguồn đăng nhiều
- **WHEN** một nguồn có nhiều bài khớp nhất và nguồn khác cũng có bài phù hợp
- **THEN** nguồn đó có tối đa 2 box lớn và 5 tin tổng cộng
