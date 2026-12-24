# 0001. Module `labels` dùng chung

Ngày: 2026-12-24. Trạng thái: đã duyệt cùng đề xuất M1.

**Bối cảnh.** Nhãn PUBLIC, TOPIC, PRIVATE cần ở cả phần giữ dữ liệu riêng tư lẫn phần ra mạng. Hai phần này không được import nhau.

**Quyết định.** Thêm module `labels`, chỉ có kiểu dữ liệu, không import phần nào khác của Pertune.

**Hệ quả.** Mọi phần dùng chung một định nghĩa. Test ranh giới giữ cho module này không thành đường nối.
