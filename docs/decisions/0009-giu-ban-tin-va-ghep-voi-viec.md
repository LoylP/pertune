# 0009. Giữ bản tin, và ghép tin với việc

Ngày: 2026-12-25. Trạng thái: người dùng đã duyệt cùng bản mẫu 3. Thay mục 1 và 2 của quyết định 0007 ở phần tin tức.

**Bối cảnh.** Quyết định 0007 bỏ bản tin khỏi giao diện. Người dùng thấy phần cập nhật tin vẫn hữu ích, và muốn tin gợi ý được cách làm cho việc đang có.

**Quyết định.**
1. Thêm màn thứ năm, **Bản tin**, đứng cuối menu. App vẫn mở ở Hôm nay.
2. Tin vẫn tự lấy và chọn tối đa 25 tin bằng quy tắc, không dùng AI. Các bộ Lĩnh vực có sẵn chuyển vào mục **Cách làm** của màn này.
3. Nút **Đọc giúp tôi** gọi Claude Code một lần: viết tiêu đề tiếng Việt cho tin, và chỉ ra tin hoặc cách làm nào dùng được cho việc nào.
4. Trước khi gửi, người dùng thấy và bỏ chọn được từng việc. Chỉ gửi tên việc và việc con, không gửi ghi chú gốc.
5. Gợi ý hiện ở Bản tin và ngay dưới việc đó ở Hôm nay, Việc. Người dùng chọn Thêm vào việc hoặc Không hợp. Không có tin hợp thì nói thẳng.
6. Mỗi tin có nút **Thành việc**, kèm link bài.
7. Vẫn tắt: AI tự viết thẻ mỗi ngày, tự cập nhật lĩnh vực, màn Kho.

**Căn cứ.** Đo ngày 2026-12-25 với tin thật và 10 việc hư cấu, trong đó 4 việc không có tin nào giúp được:

| Cách | Kết quả |
|---|---|
| Quy tắc trùng từ | Bỏ lỡ cả 3 tin đúng vì tin tiếng Anh, việc tiếng Việt; ghép sai nhiều |
| Sonnet, 50 tin và 14 cách làm, 2 lượt | Đúng 6 trên 6 việc cả hai lượt, bỏ trống đúng 4 việc, khoảng 5.400 token, 5 giây |
| Haiku, cùng đầu vào, 1 lượt | Đúng 5 trên 6 việc, khoảng 6.100 token |
| Sonnet, 25 tin, gộp cả tiêu đề tiếng Việt, 2 lượt | Đúng 6 trên 6 việc cả hai lượt, khoảng 5.000 token, 10 giây |

Người viết phép đo tự đặt việc khi đã biết tin, nên số này cho biết Claude ghép được, **không** cho biết việc thật có tin hợp thường xuyên không.

**Hệ quả.**
- Bước ghép thấy cả tên việc và chữ từ Internet. Nó chỉ nhận tiêu đề và đoạn trích đã làm sạch, không công cụ, không mở trang. Kết quả là mã bài và một câu; mã lạ thì bỏ, link lấy từ CSDL. Nó không tạo hay sửa việc.
- Câu gợi ý mang dấu nguồn và không vào bản giao việc.
- Gợi ý chỉ dựa trên tiêu đề và đoạn trích, nên app ghi "chưa kiểm chứng".

**Khi nào xem lại.** Sau 7 ngày dùng thật: dưới 1 gợi ý được nhận mỗi tuần thì bỏ bước ghép, giữ bản tin.
