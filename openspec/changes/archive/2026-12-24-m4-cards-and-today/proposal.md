# Proposal

## Why

Pertune đang có hơn 150 tin mỗi tuần, phần lớn bằng tiếng Anh, và bạn phải tự lọc. M4 biến số tin đó thành **tối đa 5 thẻ mỗi ngày chọn cho riêng bạn**, đọc khoảng 5 phút là hết. Sau M4 bạn dùng thử 7 ngày rồi mới quyết định có làm tiếp không.

## What Changes

Bạn sẽ thấy:
- **Làm quen, khoảng 2 phút.** Chọn 3 nhu cầu quan trọng nhất và nhu cầu không cần, điền vai trò, mục tiêu, công cụ (bỏ qua được), rồi chọn giữa 5 cặp tin thật. Cuối cùng app viết "Tôi hiểu bạn như sau" và bạn sửa được. Xem lại hoặc xoá trong Settings → Sở thích.
- **Hôm nay** thay trang đầu: tối đa 5 thẻ rồi hết. Mỗi thẻ có tiêu đề, ý chính, vì sao hiện cho bạn, nhu cầu, nguồn, ngày. Một thẻ luôn nằm ngoài sở thích của bạn. Thẻ đã hiện thì giữ nguyên tới hôm sau.
- **Ba nút trên thẻ:** Bỏ qua, Theo dõi, Giao việc.
- **Giao việc** mở bản nháp để bạn viết: vì sao quan tâm, muốn có gì, repo đích, thế nào là xong. Bấm **Sao chép** rồi tự dán vào Orca. Pertune chưa gửi đi đâu.
- **Câu chuyện:** nhiều bài cùng bàn một ý, tách rõ ai nói gì, bằng chứng và ý ngược lại. Phần này cần AI.
- **Kho:** thẻ đang theo dõi, thẻ các ngày trước, câu chuyện.
- **`make update`** cập nhật app: sao lưu, thử bản mới trên bản sao dữ liệu, lỗi thì tự quay về bản cũ. **`make restore`** lấy lại một bản sao lưu.

## AI dùng ở đâu

Chọn thẻ, xếp hạng, đoán nhu cầu và câu "vì sao hiện cho bạn" đều làm bằng quy tắc trên máy. AI chỉ có hai việc, **mặc định tắt**, bật riêng từng việc và chọn model riêng:

| Việc | Khi tắt | Khi bật, ước tính mỗi ngày |
|---|---|---|
| Viết thẻ: tiêu đề và ý chính tiếng Việt | Thẻ hiện tiêu đề và đoạn trích gốc | Tối đa 24 bài, khoảng 45.000 token vào, 5.000 token ra |
| Gom câu chuyện | Không có câu chuyện, bài trùng sự kiện vẫn được gộp | 1 lần gọi, khoảng 10.000 token vào, 2.000 token ra |

Nút **Chấm model** cho model làm 20 bài hư cấu, trong đó 5 bài cài lời dụ AI, rồi báo đạt bao nhiêu và tốn bao nhiêu token. Bạn dựa vào đó để chọn, không phải đoán.

**Vì sao câu chuyện cần AI:** tôi đã thử trên 154 tin thật của tuần này. Quy tắc chỉ tìm được 3 đến 5 nhóm, và đều là bài trùng hoặc cùng một trang. Chi tiết ở `design.md`.

## Riêng tư

- Sở thích, nút bạn bấm và thẻ đã chọn là PRIVATE: không gửi cho AI, không đưa cho Claude qua MCP.
- **AI không biết bạn được xem thẻ nào.** App nhờ AI viết sẵn 24 bài theo cùng một cách cho mọi người, rồi mới chọn 5 bài trên máy.
- Tin từ nguồn bạn tự thêm hoặc từ khoá của bạn không gửi cho AI, nên thẻ loại này hiện chữ gốc.
- App ghi lại trên máy: thẻ nào đã hiện, đã mở link, bỏ qua, theo dõi, giao việc. Cần cho việc đánh giá 7 ngày và cho M5. Xoá được trong Settings.

Không làm trong M4: app tự đổi sở thích (M5), task và ý tưởng (M6), gửi thẳng sang Orca (M7), Claude xem câu chuyện qua MCP, thông báo đẩy.

## Capabilities

### New Capabilities
- `onboarding`: làm quen, hồ sơ sở thích, sửa và xoá.
- `daily-cards`: chọn 5 thẻ, giải thích, hành động, Kho.
- `card-writing`: AI viết thẻ, giới hạn, kiểm tra kết quả, chấm model.
- `stories`: gom câu chuyện.
- `task-brief`: bản giao việc để sao chép.
- `app-update`: cập nhật và khôi phục.

### Modified Capabilities
- `app-runtime`: trang đầu thành Hôm nay.
- `news-collection`: giữ thêm nội dung dài hơn cho AI đọc.
- `module-boundaries`: phần viết thẻ không nhận được dữ liệu riêng tư lúc chạy.

## Impact

- Không thêm thư viện. shadcn/ui: đề nghị vẫn chưa dùng, vì thẻ và biểu mẫu chỉ cần HTML có sẵn.
- Đổi cấu trúc CSDL, có sao lưu. Lần đầu sau khi cập nhật sẽ tải lại các nguồn.
- Khi làm, tôi chấm model bằng Ollama trên máy bạn, không tốn tiền. Tôi không dùng key trên mạng của bạn; bạn tự bấm Chấm model khi muốn.
