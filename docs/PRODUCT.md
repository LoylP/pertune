# Pertune: sản phẩm

**Ghi điều đang vướng bằng lời thường ngày. Pertune giúp biến nó thành việc, có giờ làm, có hướng giải quyết, và theo đến khi xong.**
Một người dùng, chạy trên máy của họ. Tắt hết AI vẫn dùng được.

## Màn hình
1. **Hôm nay:** việc đã chọn cho hôm nay cạnh trục giờ. Mở app là thấy.
2. **Việc:** mọi việc, một cấp việc con, lọc theo không gian, hạn, trạng thái.
3. **Lịch:** tuần dạng thời khoá biểu, gồm khối cố định và khối việc.
4. **Ghi chú:** ghi nhanh, ghi chú họp, rồi xử lý thành việc.
5. **Bản tin:** tin mới và cách làm có sẵn, và tin nào giúp được việc nào.
6. **Settings:** Claude Code và lịch sử gửi, AI và bảng model mạnh, mức dùng, giờ làm việc, không gian, ngôn ngữ, dữ liệu và sao lưu, dữ liệu cũ, Claude hỏi Pertune.

## Ô nhập
Có ở mọi màn hình, mở bằng Ctrl+K hoặc ⌘K, hoặc bằng nút.

- Chữ đang gõ được lưu nháp liên tục. Lời gốc được lưu nguyên văn.
- Dưới ô là bản hiểu được bằng quy tắc: tiêu đề, **ngày định làm**, **hạn**, thời lượng, **ưu tiên**, người. Mỗi mục bấm sửa được. Ngày luôn hiện đủ thứ và ngày tháng.
- **Enter** nhận bản hiểu được và tạo việc. **Esc** cất nguyên lời gốc vào Ghi chú, có nút hoàn tác. Ô trống thì Esc chỉ đóng.
- Ghi nhanh một ý không dùng AI. Ghi chú dài mới có nút **Tách thành việc**, kèm nơi nhận và số token ước tính.
- `/` mở lệnh, `@` nhắc tới người hoặc việc. Mọi lệnh đều có nút tương ứng.
- `/` chỉ mở bảng lệnh ở đầu ô hoặc sau dấu cách, và không mở trong ngày tháng hay link. `@` trong email không mở danh sách.
- Phím bấm khi bộ gõ đang ghép dấu không gửi và không chọn lệnh.

### Quy ước ngày giờ
| Lời | Hiểu là |
|---|---|
| mai, mốt | Ngày mai, ngày kia. Là ngày định làm |
| trước thứ 6 | Hạn là hết thứ 5. Hôm nay là thứ 6 thì hiểu là thứ 6 tuần sau |
| thứ 6 | Thứ 6 gần nhất sắp tới, không tính hôm nay |
| cuối tuần | Thứ 7, hiện dấu "tôi đoán" |
| 3h chiều, 15h | 15:00 |
| 30p, nửa tiếng, 1 tiếng rưỡi | 30, 30, 90 phút |
| gấp | Ưu tiên cao |

Quy tắc không chắc thì giữ chữ đó trong tiêu đề, không đoán lặng lẽ.

## Việc
- **Trạng thái:** Cần làm, Đang làm, Đang chờ người khác (chờ ai, hỏi lại ngày nào), Xong, Bỏ.
- **Không gian:** Công việc, Học, Cá nhân, tự thêm được. Dự án là một nhãn trong không gian.
- Có việc con thì thời lượng của việc cha là tổng các việc con.

## Ghi chú thành việc
- Bản gốc luôn giữ. Đề xuất nằm riêng, chia thành: vấn đề, việc cần làm, đã chốt, còn hỏi, cần theo dõi.
- Mỗi đề xuất trỏ về câu gốc, và nhận, sửa hoặc bỏ riêng được. Có hoàn tác.
- Câu nào không chắc thì để ở "Chưa phân loại", không nhét vào nhóm nào.
- Không có AI thì người dùng bấm vào từng câu để biến nó thành việc.
- Đề xuất có viền nét đứt dưới tiêu đề "Việc đề xuất" cho đến khi được nhận.
- Thiếu thông tin thì hỏi tối đa 2 câu.

## Tìm hướng giải quyết
- Tối đa 3 hướng. Mỗi hướng có bước đầu tiên làm được ngay và nguồn.
- Mọi hướng ghi rõ "theo hiểu biết của Claude, chưa có nguồn". Trang tìm được hiện riêng là chưa ai đọc, kèm nơi và tháng, hoặc "không rõ ngày". Không có thì nói thẳng.
- Muốn tìm trên web: người dùng thấy và sửa câu tìm, thấy nơi nhận, rồi mới bấm.

## Bản tin
- Tin tự lấy khi app đang mở, chọn tối đa 25 tin bằng quy tắc, không dùng AI. Tiêu đề giữ tiếng gốc cho tới khi bấm đọc giúp.
- **Đọc giúp tôi:** một lần gọi Claude cho cả tiêu đề tiếng Việt và phần ghép với việc. Người dùng thấy và bỏ chọn được từng việc trước khi gửi.
- Gợi ý hiện ngay dưới việc đó ở Hôm nay và Việc: giúp được gì, bước đầu tiên, nguồn, "chưa kiểm chứng". Chọn Thêm vào việc hoặc Không hợp.
- Phần lớn việc sẽ không có tin nào hợp, và app nói thẳng như vậy.
- Mỗi tin có nút **Thành việc**, kèm link bài.

## Xếp lịch
- Bằng quy tắc, không dùng AI. Cùng dữ liệu thì luôn ra cùng lịch.
- Đề xuất hiện mờ cho đến khi nhận. Khối đã nhận không bao giờ tự dời.
- Mỗi khối có câu "vì sao ở đây".
- Quá tải thì nói thiếu bao nhiêu giờ và gợi ý việc nên dời.
- Việc chưa có thời lượng thì tạm tính 30 phút và ghi rõ là tạm tính.
- Cuối giờ làm hoặc lần mở app kế tiếp, app hỏi từng việc chưa xong: dời, chia nhỏ hay bỏ.
- Kéo thả bằng chuột, và có form đổi giờ cho bàn phím và điện thoại.

## AI dùng ở đâu
- Chỉ ba chỗ, và chỉ khi bấm: tách ghi chú thành việc, đọc bản tin, tìm hướng giải quyết. Mỗi lần bấm là một lời gọi Claude Code. Mọi thứ khác dùng quy tắc.
- Lời gọi tính vào gói Claude của người dùng, hoặc API key của riêng họ nếu họ chọn. Có hạn mức token mỗi tháng, chạm thì dừng và nói rõ. Settings cho xem đã dùng bao nhiêu.
- Chưa cài hoặc chưa đăng nhập Claude Code thì app chỉ cách làm, và vẫn tách được bằng tay.

## AI đang làm gì
- Mỗi lượt hiện: các bước, bước nào dùng quy tắc, bước nào gọi Claude, thời gian, token.
- Lý do của bước do app viết sẵn. Phần tóm tắt suy luận chỉ hiện khi model thật sự trả về, mặc định thu gọn.
- **Dừng** đóng kết nối thật và giữ các bước đã xong. Với hãng trên mạng, app nói rõ là có thể vẫn bị tính tiền phần đã chạy.
- Chạy tiếp một ghi chú: yêu cầu không đổi thì chỉ gửi các câu còn lại, đổi thì gửi lại cả ghi chú.
- Đổi màn hình hay tải lại trang không mất tiến trình. Tắt hẳn app thì lượt đang chạy ghi là bị ngắt và chạy tiếp được.

## Riêng tư
- Việc, ghi chú, lịch, tên người là PRIVATE. Mặc định chỉ dùng quy tắc.
- Claude Code là nơi nhận trên mạng, tắt sẵn. Mỗi lần gửi hiện đúng nội dung, nơi nhận và số token ước tính, rồi người dùng bấm.
- Phần đọc web không thấy ghi chú gốc và không tạo hay sửa được việc.

## Giao cho Orca
Từ một việc, app soạn bản giao để người dùng sửa và sao chép. Bản này chỉ có chữ của người dùng và link. Chữ AI viết dựa trên trang web không được đưa vào, kể cả khi đã nhận.

## Ngôn ngữ và giao diện
- Nút và menu có tiếng Việt và tiếng Anh, mặc định một ngôn ngữ. Nội dung của người dùng giữ nguyên, không tự dịch.
- Đạt WCAG 2.2 AA và dùng được bằng bàn phím. Màu không bao giờ là dấu hiệu duy nhất.

## Không làm
- Nhiều người dùng, đồng bộ đám mây, truy cập từ mạng ngoài.
- Tự gửi tin nhắn, tự hẹn người khác, tự merge, tự đăng.
- AI chạy nền. Dựng Pertune trong khung chat AI.
- Nhắc giờ khi app đã tắt.

## Lộ trình
| Mốc | Kết quả | Xong khi |
|---|---|---|
| M5 | Năm màn hình, gồm bản tin chọn bằng quy tắc, ô nhập, xếp lịch, hoàn tác, sao lưu hằng ngày. Không cần AI | Tắt AI vẫn đi hết đường: ghi, thành việc, xếp giờ, xong. Dữ liệu cũ còn đủ từng dòng |
| M6 | Claude Code tách ghi chú, đọc bản tin và ghép với việc, gợi ý hướng. Xem tiến trình, dừng, chạy tiếp, lịch sử. Thấy nội dung gửi, có hạn mức token | Bộ câu thử tiếng Việt đạt ngưỡng. Dừng làm model ngừng thật |
| Dừng | Dùng thật 7 ngày | Ít nhất 5 ngày có ghi việc, và phần lớn khối đã nhận được làm hoặc dời có chủ ý |
| M7 | Tìm web tổng quát, giao thẳng cho Orca, `@repo` | Người dùng cần sau khi dùng thử |

**Để sau:** vòng tự cải tiến, ý tưởng tự thức dậy, Google Calendar, nhập và xuất ICS, lặp phức tạp, nhắc giờ khi app tắt, ghi âm họp.
