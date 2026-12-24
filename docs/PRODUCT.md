# Pertune: sản phẩm

**Your personal agentic AI, tuned to you.**
Biến những gì đang xảy ra trong AI thành quyết định và hành động cho riêng người dùng, trong khoảng 5 phút mỗi ngày.

## Màn hình
1. **Hôm nay:** tối đa 25 tin rồi hết, 5 box lớn và 20 box nhỏ, việc trong tuần, đề xuất tự cải tiến nếu có.
2. **Lĩnh vực:** AI đang giải được bài toán nào trong một nghề, bằng cách nào, ai đã đo.
3. **Tin mới** và **Model mạnh:** mọi tin từ các nguồn, và bảng xếp hạng theo loại việc.
4. **Kho:** tin đã lưu, bài toán đã lưu, câu chuyện, ý tưởng, task.
5. **Settings:** nhà cung cấp AI, dùng trong khung chat AI, ngôn ngữ, sở thích, nguồn tin, pipeline, MCP, dữ liệu.

## Thẻ và câu chuyện
Box cho liếc là hiểu: ảnh, loại tin, tiêu đề ngắn, một dòng mô tả. Bấm vào thì đọc ngay trong app, không đẩy người đọc ra trang ngoài: điều đáng nhớ và vì sao đáng để ý ở trên cùng, rồi ý chính có tô từ khoá, thông tin nhanh, cuối cùng mới là link bài gốc.

Loại tin để nhìn: Model mới, Công cụ, Hướng dẫn, Nghiên cứu, Doanh nghiệp, An toàn, Chính sách, Góc nhìn. Mỗi loại một màu.

Chi tiết luôn nói vì sao tin hiện cho bạn. Hành động không bắt buộc: Bỏ qua, Theo dõi, Giao việc. Từ M6 có thêm Lưu thành task hoặc ý tưởng.

Xếp hạng theo **nhu cầu**, không theo chủ đề cố định, dựa trên User Needs Model 2.0 (smartocto và Dmitry Shishkin, CC BY-SA 4.0): Update me, Keep me engaged, Educate me, Give me perspective, Inspire me, Divert me, Help me, Connect me.

**Câu chuyện** gom nhiều bài cùng nói về một ý và tách rõ: ý kiến của ai, bằng chứng, ý kiến ngược lại, liên hệ với người dùng. Chủ đề tự hình thành từ bài viết. Nguồn gồm cả những người đáng theo dõi, không chỉ trang tin.

## Lĩnh vực
Dành cho câu hỏi "AI giúp được gì trong nghề của tôi". Có sẵn vài bộ làm ví dụ, và người dùng tự thêm lĩnh vực bất kỳ.

- Bài toán chia ba nhóm: **Làm được ngay**, **Thử trong phạm vi nhỏ**, **Chưa nên dựa vào**. Chỉ được vào nhóm đầu khi có người đo mà không bán công cụ đó.
- Mỗi bài toán có cách làm, các bước, công cụ, model đang mạnh nhất cho việc đó, và ai đã đo, kèm link và ngày.
- Thêm hoặc cập nhật thì app soạn cụm từ tìm, người dùng sửa, thấy rõ ai nhận gì rồi mới bấm gửi. Danh sách lĩnh vực là dữ liệu riêng tư.

## Song ngữ
Mặc định Việt và Anh, hiện cùng lúc, ngôn ngữ thứ hai nhỏ và nhạt hơn. Một công tắc ở đầu trang đổi cả nội dung, nút và menu. Chọn được cặp khác trong Settings; nút và menu hiện có tiếng Việt và tiếng Anh.

## Dùng trong khung chat AI
Ai có sẵn gói Claude, ChatGPT hoặc Gemini thì đưa cho AI đó skill `skills/pertune/`. AI tự tìm tin và dựng trang Pertune ngay tại đó, cùng giao diện với app. Hai cách tách rời nhau ([quyết định 0006](decisions/0006-hai-cach-dung-ai.md)); dữ liệu chỉ đi từ khung chat sang app khi người dùng tự nhập file.

## Khởi tạo, khoảng 2 phút
1. Chọn 3 nhu cầu quan trọng nhất và nhu cầu không cần.
2. Vai trò, mục tiêu, công cụ đang dùng. Có thể bỏ qua.
3. Chọn giữa các cặp thẻ thật, có trộn thẻ ít phổ biến.
4. App tóm tắt "Tôi hiểu bạn như sau". Người dùng sửa được.

## Vòng tự cải tiến
App tự nhận ra lúc cần đổi và hỏi xem nó hiểu đúng không. Người dùng không phải dạy app.

1. **Quan sát:** đọc hết, lướt qua, quay lại, tìm thêm, hoàn thành task.
2. **Phát hiện lệch:** phải rõ và lặp lại. Thời gian vắng mặt không tính.
3. **Loại ý dở** trên dữ liệu cũ. Dữ liệu ít nên bước này không đủ để kết luận là tốt.
4. **Đề xuất:** tôi thấy gì (có số liệu), tôi hiểu là gì, tôi muốn đổi gì. Trả lời: Đúng, đổi đi / Đúng nhưng tạm thời / Không phải vậy.
5. **Thử 7 ngày**, rồi hỏi giữ hay quay lại.

Quy tắc:
- Tối đa một đề xuất mỗi tuần. Mọi thay đổi có lịch sử và nút quay lại.
- Phân biệt "hay đọc" với "cần cho mục tiêu". Hai thứ lệch nhau thì nói ra.
- 1 trong 5 tin lớn luôn nằm ngoài sở thích đã biết. Vòng học không được xoá chỗ này.
- Quyền tự làm phải kiếm được: chỉ xin tự động một loại thay đổi sau nhiều lần đoán đúng. Đoán sai nhiều thì quay lại chế độ hỏi.
- Điều người dùng đặt trong Settings luôn thắng điều app học được.
- Chỉ học từ hành vi và xác nhận của người dùng.

## Ý tưởng tự thức dậy
Người dùng ghi ý tưởng kèm lý do chưa làm được. Khi có thứ mới gỡ đúng chỗ vướng, app nhắc lại và nói vì sao.

## Giao việc cho Orca
Từ đọc thành làm. Khi một thẻ hoặc ý tưởng đáng làm, người dùng giao nó cho Claude Code trong một repo khác của họ.

1. Bấm **Giao việc**. Pertune mở bản nháp: link, vì sao quan tâm, muốn có gì, repo đích, thế nào là xong.
2. Người dùng viết và sửa. App nhắc rằng nội dung này sẽ được gửi tới Claude.
3. Bấm gửi. Orca tạo worktree trong repo đích và mở Claude Code với yêu cầu đó.
4. Claude Code trình bày kế hoạch và chờ duyệt trong Orca. Kết thúc ở PR.
5. Trạng thái và link PR hiện lại trên thẻ.

Hai mức: **sao chép** bản giao việc để tự dán vào Orca (M4), rồi **gửi thẳng** qua Orca CLI (M7). Orca chưa mở hoặc lỗi thì luôn còn mức sao chép.

**Portfolio là việc thứ hai, không phải việc đầu.** Khi một việc đã có kết quả chạy thật, Pertune hỏi có muốn đưa vào portfolio không và tạo một bản giao việc riêng. Chủ đề mới đọc thì chưa.

## Pertune MCP server
Hỏi Pertune ngay từ Claude, ví dụ "Tuần này có gì mới về AI agent?".

- **Tools:** tìm tin, tra model mạnh theo từng loại việc. Sau M4 có thêm xem một câu chuyện.
- **Resource:** tin mới thu thập. **Prompt:** tóm tắt tuần.
- Chỉ đọc, chỉ dữ liệu công khai. Không trả bản tin hôm nay hoặc câu "vì sao hiện cho bạn", vì chính việc chọn thẻ đã để lộ sở thích.
- Bắt đầu bằng STDIO. Chỉ thêm Streamable HTTP khi có lý do, và chỉ mở ở 127.0.0.1.

## Pipeline
Settings liệt kê từng pipeline: làm gì, dùng tool hoặc model nào, lần chạy cuối, chi phí, lỗi. Bật, tắt và chạy lại được. Không có trình kéo thả.

## Settings cho AI
Chọn hãng hoặc Tuỳ chỉnh, nhập URL và key, kiểm tra kết nối, tải danh sách model, gán model cho từng việc, đặt hạn mức tháng. Hai cách: model chạy trên máy, hoặc API key. Tắt hết LLM thì vẫn đủ 25 tin bằng chữ gốc.

## Tuỳ biến
1. Trong Settings: model, nguồn, nhu cầu, sáng hoặc tối.
2. Bằng file cấu hình: pipeline, bộ nguồn theo ngành.
3. Bằng plugin: engine mới theo một khuôn chung, không đụng lõi.

## Giao diện
- Cảm giác một tờ báo sáng của riêng bạn, không phải dashboard. Dễ đọc, có điểm kết thúc, không biểu đồ trang trí. Màu chỉ để phân biệt loại tin, luôn kèm tên.
- Tiện hơn là trống: lọc, tìm, đếm tin đã xem và chuyển tin bằng phím mũi tên nằm ngay trên trang.
- Thiết kế phải tránh kiểu giao diện AI rập khuôn. Màu, chữ, khoảng cách khai báo một chỗ.
- Phông chữ hiển thị đủ dấu tiếng Việt. Đạt WCAG 2.2 mức AA, dùng được bằng bàn phím.
- Câu chữ nói rõ app biết gì, đoán gì.

## Không làm
- Nhiều người dùng, đồng bộ đám mây, truy cập từ mạng ngoài.
- Tự đăng bài, nhắn tin, merge PR, hoặc cập nhật portfolio mà không hỏi. Nhận mật khẩu, cookie mạng xã hội, hoặc cào dữ liệu tài khoản.
- Kết nối Facebook, Instagram.
- n8n hoặc trình kéo thả workflow.

## Lộ trình
Chỉ chuyển mốc khi tiêu chí đã đạt và người dùng đã tự thử.

| Mốc | Kết quả | Xong khi |
|---|---|---|
| M0 | Khung chạy được | Một lệnh mở được app, CI xanh, có test ranh giới module |
| M1 | Settings và cổng LLM | Dùng được Gemini, OpenRouter, Ollama, URL tuỳ chỉnh. Key không lộ ở CSDL, log, API. Dữ liệu PRIVATE bị từ chối |
| M2 | Thu thập và pipeline | Lấy tin từ nhiều nguồn mà không cần LLM. Có bảng model mạnh theo loại việc, kèm nguồn và ngày. Xem, bật, tắt, chạy lại pipeline. Một nguồn lỗi không làm dừng nguồn khác |
| M3 | Pertune MCP server | Claude kết nối và hỏi được. Có test chứng minh dữ liệu TOPIC, PRIVATE, thiếu nhãn không lọt ra. Người khác clone về chạy được ngay với dữ liệu demo |
| M4 | Thẻ và Hôm nay | Khởi tạo, thẻ mỗi ngày, ít nhất một câu chuyện, Giao việc bằng nút sao chép. Bộ 20 bài đánh giá, 5 bài có prompt injection. Cập nhật app có sao lưu và khôi phục |
| Dừng | Dùng thử 7 ngày | Người dùng muốn mở lại mỗi ngày, và đã giao ít nhất một việc thật. Không thì sửa nội dung thẻ, chưa làm M5 |
| M5 | Vòng tự cải tiến | Chỉ một loại đề xuất: tỉ lệ các nhu cầu. Đạt test với người dùng giả lập |
| M6 | Task, ý tưởng, lịch tuần | Tối đa 3 việc chính mỗi tuần, đặt được vào ngày. Ý tưởng tự thức dậy |
| M7 | Giao việc thẳng cho Orca | Gửi từ thẻ, task hoặc ý tưởng. Chỉ repo đã cho phép. Trạng thái và PR quay về. Gợi ý portfolio khi có kết quả |

**Để sau, chưa cam kết:** đọc GitHub công khai của người dùng, nhập dữ liệu LinkedIn, đọc Google Calendar, dùng MCP server bên ngoài làm nguồn, bài test model riêng, "Có đáng đổi không?", nhìn lại sau 30 ngày, nghiên cứu sâu, tự đề xuất sửa prompt, model hoặc pipeline.
