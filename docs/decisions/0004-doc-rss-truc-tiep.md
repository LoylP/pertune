# 0004. Đọc RSS trực tiếp, hoãn Horizon

Ngày: 2026-12-24. Trạng thái: người dùng đã duyệt cùng đề xuất M2.

**Bối cảnh.** Kiến trúc ban đầu lấy tin bằng Horizon trong container. M2 chỉ cần RSS, Hacker News và bản phát hành GitHub. Horizon đọc RSS cũng bằng thư viện `feedparser`.

**Đã thử.** Horizon 1.0.0 lấy tin được mà không cần key AI, nhưng khi nguồn lỗi thì trả về rỗng và không báo cho chương trình gọi. Bản 2.0.0 ra đúng ngày thử nên vướng luật 14 ngày.

**Quyết định.** Dùng thẳng `feedparser`, trong một tiến trình riêng chỉ nhận danh sách địa chỉ và bị dừng khi quá giờ. Mọi kết nối đi qua module `net`.

**Vì sao.** Không cần Docker nên đỡ RAM, người mới clone về dùng được ngay, và thấy lỗi của từng nguồn.

**Cái mất.** Chưa có Reddit, Telegram. Tiến trình riêng vẫn chạy bằng tài khoản của người dùng, nên ngăn cách yếu hơn container.

**Khi nào xem lại.** Khi cần Reddit hoặc Telegram. Luật cứng số 4 vẫn giữ: engine bên thứ ba phải chạy trong container.
