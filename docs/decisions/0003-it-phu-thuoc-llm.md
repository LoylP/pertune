# 0003. Ít phụ thuộc LLM

Ngày: 2026-12-24. Trạng thái: người dùng yêu cầu.

**Bối cảnh.** Người dùng không muốn nhiều phần của Pertune phụ thuộc vào LLM, và muốn thấy rõ LLM đã tốn bao nhiêu.

**Quyết định.**
- Làm bằng quy tắc trước. Chỉ dùng LLM khi quy tắc không làm được, và đề xuất của mỗi mốc phải nói rõ vì sao.
- Thu thập, gộp trùng, xếp hạng và câu "vì sao hiện cho bạn" không dùng LLM.
- Tắt LLM thì app vẫn dùng được, chỉ thiếu phần do LLM viết.
- Mỗi lời gọi phải khai nó phục vụ việc gì. Trang **Mức dùng AI** cộng token và chi phí theo model và theo việc.

**Hệ quả.** Thêm một việc dùng LLM là một thay đổi nhìn thấy được, cả trong code lẫn trên trang theo dõi.
