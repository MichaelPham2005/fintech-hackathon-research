# Kiểm Chi — Trợ lý xử lý công nợ nhà cung cấp cho chuỗi cửa hàng

**Bản mở rộng tiếng Việt · 26/11/2026.** Giữ nguyên [proposal trước](08_supplier_payment_matching_proposal_vi.md). Đây là đề xuất phạm vi và mô hình kinh doanh, chưa phải tuyên bố nhu cầu/lợi thế đã được xác thực.

## 1. Thay đổi đề xuất: bán kết quả công việc, không bán một phép đối chiếu

Nhận xét của bạn chỉ ra điểm yếu thực sự: **đối chiếu đơn đặt, phiếu nhận và hóa đơn là tính năng đã có trên thị trường**. Microsoft và Odoo có tài liệu nghiệp vụ; BILL và Tipalti còn công bố AI đọc hóa đơn, ghép đơn, chuyển duyệt và hỗ trợ xử lý ngoại lệ. Thêm AI đọc ảnh cùng nút duyệt chưa đủ lý do mua app mới. [S4–S7](#nguon)

**Hướng đáng thử hơn: Kiểm Chi giúp kế toán xử lý các khoản phải trả nhà cung cấp đang vướng, rồi chuẩn bị một đợt thanh toán có căn cứ cho chủ chuỗi duyệt.** Đối chiếu ba chứng từ là một bước trong công việc đó.

Thuộc nhóm **AI Assistant**, kết hợp **Anti-Scam/Fraud Prevention** ở kiểm chỉ dẫn nhận tiền. AI hỗ trợ nghiệp vụ và tạo việc; quyết định tài chính vẫn do người có quyền xác nhận.

Sản phẩm phải trả lời được sáu câu hỏi nối tiếp:

1. Nhà cung cấp đang yêu cầu bao nhiêu, cho những lần giao nào?
2. Hàng, giá và chứng từ đã đủ căn cứ chưa?
3. Đã ứng trước, đã trả, trả hàng hoặc được giảm trừ bao nhiêu?
4. Khoản nào còn vướng, cần ai cung cấp điều gì để giải quyết?
5. Đợt này đề nghị trả khoản nào, vào tài khoản nào, theo điều khoản nào?
6. Sau khi duyệt, tiền đã thực sự đi chưa và hai bên còn lệch công nợ không?

**Khách hàng mua việc giảm công xử lý và giảm khoản chi sai/chi trùng**, nếu sản phẩm chứng minh được kết quả. Số use case, agent hay tên mô hình không tự chứng minh giá trị. Phạm vi rộng hơn cũng chưa tạo lợi thế: đối thủ đang làm nhiều phần tương tự.

### Kết luận kinh doanh sơ bộ

- Thử dưới dạng **lớp hỗ trợ kế toán đang dùng phần mềm có sẵn**, tập trung hồ sơ/trao đổi còn nằm ngoài phần mềm.
- Mua thêm công cụ chỉ hợp lý khi lợi ích tăng thêm vượt phí mua, công thiết lập, công kiểm AI và công chuyển dữ liệu.
- Nếu MISA, FinanOne hoặc hệ thống hiện tại xử lý cùng hồ sơ tốt hơn với tổng chi phí thấp hơn, nên dùng/tích hợp hệ thống đó.
- Nếu giá trị chỉ còn ở đọc ảnh và báo sai số, nên thu lại thành module hoặc dịch vụ cho nền tảng khác.

Đây là quyết định đề xuất, chưa phải kết luận thị trường. Không dùng ước tính quy mô merchant trong bản tổng hợp cũ làm TAM cho sản phẩm. [Bản merchant, S5/O2](06_merchant_market_research_summary.md)

## 2. Persona cụ thể và lý do chọn lại nhóm khách hàng

### Linh, kế toán thanh toán chuỗi tám quán cà phê tại TP.HCM

Linh phụ trách mua nguyên liệu và bao bì. Quản lý tám quán xác nhận hàng nhận; thu mua thống nhất giá; Huy, chủ chuỗi, duyệt chi. Linh đã dùng phần mềm kế toán nhưng vẫn nhận ảnh phiếu, hóa đơn, bảng công nợ và trao đổi điều chỉnh qua email/Zalo.

**Người, số quán và khối lượng dưới đây là giả định để tuyển mẫu**, không phải số liệu khảo sát:

| Đặc điểm khách hàng thử | Lý do liên quan đến giá trị |
|---|---|
| Tám quán trong ví dụ; ưu tiên tuyển chuỗi 5–15 điểm nhận | Người nhận hàng khác người lập hồ sơ và người duyệt |
| Khoảng 300–1.000 hồ sơ phải trả/tháng để sàng lọc ban đầu | Có thể đủ công việc lặp để bù phí; chưa phải ngưỡng được xác thực |
| Đã có phần mềm kế toán/POS | Có sổ công nợ, mã nhà cung cấp và lịch sử để đối chiếu |
| Vẫn gom phiếu/thỏa thuận/phản hồi ngoài phần mềm | AI có thể giúp hiểu ngữ cảnh và giảm nhập lại |
| Có giao nhiều đợt, hóa đơn gộp, ứng trước hoặc trả hàng | Giá trị vượt việc đọc một hóa đơn đơn giản |
| Có người xác nhận hàng và người duyệt riêng | Có thể giải quyết ngoại lệ và kiểm soát quyền thực sự |

**Huy là người mua; Linh là người dùng thường xuyên; quản lý quán/thu mua là người xác nhận.** Dùng khi nhận hồ sơ, trước đợt chi và đối chiếu cuối kỳ. Không tạo thêm thao tác mỗi ngày nếu không có việc cần xử lý.

Ba quán ở bản cũ vẫn là ví dụ giải thích nghiệp vụ. Bản mới thử nhóm có nhiều hồ sơ hơn vì lý do kinh tế. Nhiều quán không tự chứng minh nhu cầu; cần đo khối lượng và phần việc còn thủ công.

Một quán ít hóa đơn, chủ tự mua/trả ngay; doanh nghiệp không có xác nhận nhận hàng; hoặc chuỗi đã xử lý tốt bằng ERP không phải nhóm bán trước. Sửa quy trình hoặc dùng phần mềm hiện tại có thể tốt hơn. AI không xác nhận được hàng chưa ai kiểm, không tạo chứng từ hợp lệ thay chứng từ chưa tồn tại.

### Problem statement mới

> Kế toán thanh toán chuỗi nhiều điểm nhận hàng mất công xử lý công nợ nhà cung cấp vì đơn mua, hàng nhận, hóa đơn, tiền đã trả và trao đổi điều chỉnh nằm ở nhiều nơi. Khi hồ sơ lệch, họ phải tìm căn cứ, hỏi đúng người, tính lại khoản còn trả và giải trình cho người duyệt. Cơ hội cho Kiểm Chi chỉ tồn tại ở phần việc còn chưa được phần mềm hiện tại xử lý hiệu quả.

Đây là giả thuyết phù hợp quy trình S5; tần suất, chi phí và khoảng trống cần kiểm bằng hồ sơ thật. [S0](#nguon)

## 3. Tám use case liên quan, dùng chung một hồ sơ công nợ

Tất cả phục vụ **khoản phải trả nhà cung cấp**. Dùng chung mã nhà cung cấp, đơn mua, lần giao, hóa đơn, điều chỉnh, ứng trước, thanh toán và lịch sử xác nhận.

| Use case | Việc người dùng muốn hoàn tất | Đầu ra có ích |
|---|---|---|
| UC1. Gom/hiểu hồ sơ nhiều kênh | Bớt nhập lại từng ảnh/PDF và tìm tài liệu thuộc đơn nào | Hồ sơ có trường, nguồn, phiên bản và phần thiếu |
| UC2. Đối chiếu giao nhiều đợt/hóa đơn gộp | Biết lượng/giá nào đủ căn cứ, lượng nào thiếu xác nhận | Phân bổ dòng hóa đơn vào đúng đơn và lần nhận |
| UC3. Ứng trước/trả hàng/giảm trừ | Không trả lại khoản đã trả hoặc quên giảm trừ | Công nợ còn phải trả có căn cứ |
| UC4. Đối chiếu bảng công nợ nhà cung cấp | Biết vì sao số bên bán báo khác sổ mình | Lệch từng hóa đơn/khoản trả, có nguồn hai phía |
| UC5. Theo đuổi việc đang vướng | Không phải tự nhớ ai chưa trả lời và hỏi gì | Việc rõ người, câu hỏi, phản hồi và trạng thái |
| UC6. Xác minh thông tin nhận tiền | Không chuyển theo tin nhắn đổi tài khoản chưa kiểm | Căn cứ xác minh và hồ sơ thụ hưởng được duyệt |
| UC7. Chuẩn bị đợt thanh toán | Biết khoản nào trả, khoản nào chờ và lý do | Đề nghị theo hạn/điều khoản, trong ngân sách nhập |
| UC8. Xác nhận sau chi/đóng công nợ | Không coi đã duyệt hoặc xuất file là đã trả | Giao dịch được phân bổ, khoản chưa rõ, sổ cập nhật |

### UC1 — Đọc hồ sơ và xác định đúng ngữ cảnh

**Ví dụ:** hóa đơn ghi “CF A 1kg”, phiếu ghi “cà phê Blend A”, đơn ghi mã BEAN-A. AI đề xuất cùng mặt hàng và hiển thị nguồn. Linh kiểm lần đầu; hệ thống lưu cách gọi theo nhà cung cấp/doanh nghiệp để dùng lại.

AI đọc ảnh/văn bản và đề xuất liên kết. Chương trình kiểm cấu trúc, file trùng và truy xuất đơn được phép đọc. Người dùng kiểm dữ liệu chưa rõ/cách ghép mới. **Không quy đổi “thùng” sang kg nếu thiếu quy cách đã xác nhận.** Đo công nhập/tìm giảm sau khi tính công kiểm lại.

### UC2 — Giao nhiều đợt, hóa đơn gộp, thay đổi thỏa thuận

**Ví dụ:** hóa đơn tính hàng giao ba quán trong bốn ngày. AI ghép dòng khác cách viết và chỉ ra tin nhắn có thể liên quan đổi giá. Chương trình cộng lượng nhận, so giá, theo dõi lượng đã dùng cho hóa đơn khác.

Thu mua xác nhận giá mới có hiệu lực và tài liệu căn cứ. Quản lý xác nhận hàng thực nhận. Phiếu do nhà cung cấp gửi chưa đủ để coi hàng được bên mua chấp nhận. **Vượt lượng có phiếu không đồng nghĩa gian lận:** có thể thiếu phiếu hoặc có ứng trước hợp lệ.

Luồng không PO phải được nhận diện và chuyển kiểm căn cứ mua/điều khoản đã duyệt; không để AI tự tạo PO hay ép thành hồ sơ ba chứng từ hợp lệ. MVP chỉ hỗ trợ nhánh có PO, nhánh khác giao xử lý thủ công.

### UC3 — Ứng trước, tiền đã trả, điều chỉnh hàng trả

**Ví dụ:** chứng từ hiện hành ghi 16 triệu tiền hàng; đã ứng 4 triệu cho đúng đơn. Nếu điều khoản cho phép và khoản ứng đã được xác nhận/phân bổ, số còn đề nghị trả là 12 triệu.

Trong ca khác, quán trả hàng lỗi, nhà cung cấp nói giảm 600.000 đồng. AI nhận diện đề nghị giảm trừ và tài liệu liên quan. Linh kiểm phạm vi, số tiền, chứng từ và hiệu lực. **Chương trình tính tiền; AI không trừ chỉ vì đọc lời hứa trong chat.**

Công thức cho nghĩa vụ đã xác nhận: **còn phải trả = giá trị chứng từ hiện hành − điều chỉnh có hiệu lực − khoản trả/ứng đã phân bổ**. Điều chỉnh đã nằm trong giá trị chứng từ không trừ lại. Hạn/phần được phép trả phụ thuộc điều khoản. Khoản chưa phân bổ hoặc tranh chấp hiển thị riêng; không bù trừ khác nhà cung cấp/pháp nhân chỉ vì tên giống nhau.

### UC4 — Giải thích chênh lệch công nợ hai bên

**Ví dụ:** bảng công nợ nhà cung cấp vẫn ghi 20 triệu. Sổ hiện tại cùng đơn ghi chứng từ đã điều chỉnh 16 triệu, ứng trước 4 triệu, còn 12 triệu. Chênh 8 triệu gồm 4 triệu chứng từ cũ và 4 triệu ứng chưa ghi phía nhà cung cấp.

AI đọc PDF và ghép từng dòng vào hồ sơ. Chương trình so mã, tiền, điều chỉnh và khoản trả đã xác nhận. Linh gửi đối chiếu để hai bên làm rõ. **Đối chiếu không tự làm hai bên đồng ý**, không chứng minh bên nào sai khi dữ liệu thiếu. Đây là use case tuần/tháng có thể tạo giá trị lặp, cần đo trên việc thật.

### UC5 — Xử lý ngoại lệ đến khi giải quyết

**Ví dụ:** thay vì chỉ báo “thiếu 20 kg”, có việc cho quản lý C: “PO-1048 đang có xác nhận 20 kg tại C. Quán có nhận thêm 20 kg không? Nếu có, bổ sung phiếu lần giao đó.”

AI soạn câu hỏi từ kết quả đã tính, đọc phản hồi và đề xuất cập nhật. Hệ thống chọn người theo quy tắc trách nhiệm, lưu hạn/nhắc theo lịch. Người phụ trách xác nhận phản hồi đủ và có hiệu lực; cập nhật ảnh hưởng tiền phải kiểm lại.

AI không biết ai thực sự nhận hàng. Giao việc dựa cấu hình, không suy đoán tên. Gửi ra ngoài cần người duyệt nội dung/người nhận hoặc chính sách đã ủy quyền; demo chỉ tạo bản nháp/phản hồi giả lập.

### UC6 — Đổi tài khoản và yêu cầu chi gấp

**Ví dụ:** tin nhắn yêu cầu chuyển sang đuôi 9002, hồ sơ đã xác minh là 1001. AI nhận diện yêu cầu/thúc ép; chương trình so tài khoản chính xác, mở việc xác minh và không đưa tài khoản mới chưa duyệt vào bản nháp.

Người xác minh dùng kênh đã thiết lập trước, lưu căn cứ; người khác có quyền duyệt cập nhật. Nếu liên hệ cũ không đáng tin, cần thiết lập/xác minh nhà cung cấp trước. Gọi số mới trong cùng tin nhắn không phải xác minh độc lập.

**Không kết luận lừa đảo chỉ vì đổi tài khoản hoặc giọng văn gấp.** MVP chưa có API chứng minh quyền sở hữu tài khoản. “Đã xác minh” phản ánh quy trình/bằng chứng lưu, không bảo đảm tuyệt đối. Trustmi đã công bố bảo vệ xuyên email, nhà cung cấp và thanh toán; không thể nhận phần này là phát minh mới. [S8](#nguon)

### UC7 — Danh sách thanh toán cho người duyệt

**Ví dụ:** cuối tuần 12 hồ sơ; Linh cần biết khoản đủ căn cứ/đến hạn trong ngân sách Huy nhập, khoản chờ tài khoản, khoản chờ chứng từ điều chỉnh.

Chương trình lọc điều kiện, kiểm hạn, phân bổ theo chính sách người dùng chọn và tính tổng. AI giải thích lý do/tóm tắt việc mở. Huy quyết định danh sách, ngày, mức trả. **Không tự chậm trả vì AI muốn giữ tiền**, không tự hứa trả với nhà cung cấp.

MVP dùng ngân sách/số dư người nhập và công nợ đã kiểm. Chưa nối ngân hàng thì không gọi là số dư thời gian thực; thiếu dữ liệu thu/chi tương lai thì không gọi là dự báo dòng tiền toàn doanh nghiệp.

### UC8 — Kiểm sau thanh toán và cập nhật sổ

**Ví dụ:** Huy duyệt/xuất danh sách nhưng chưa có giao dịch trong sao kê. Hồ sơ giữ “chưa xác nhận thanh toán”. Khi nhập sao kê, hệ thống tìm giao dịch; khoản trả gộp được phân bổ cụ thể trước cập nhật công nợ.

AI đề xuất ghép nội dung chuyển khoản tự do. Chương trình kiểm tiền, tài khoản, tham chiếu, lịch sử; Linh kiểm ghép chưa chắc. Khoản thiếu căn cứ tra soát. Ảnh bill/tin nhắn “đã chuyển” không tự làm hồ sơ thành đã trả.

CSV pilot là nguồn người dùng xác nhận, không tự chứng thực ngân hàng phát hành. Xuất dữ liệu chưa phải đã hạch toán. BILL/Tipalti đã công bố sync kế toán/ERP, nên đây là năng lực nền cần so sánh, không phải lợi thế đã chứng minh. [S6–S7](#nguon)

## 4. Một ca xuyên suốt: giá trị chung của các use case

**Dữ liệu hoàn toàn giả lập**, không thuế/phí. Giữ đơn cà phê bản cũ và thêm ứng trước, bảng công nợ, đợt chi, kiểm sau chi. Thực tế phải tính thuế/phí từ chứng từ/policy đã xác nhận.

| Bước | Tình huống | Kết quả và người quyết |
|---|---|---|
| 1 | PO: 100 kg × 200.000; nhận 30 + 30 + 20 = 80 kg; hóa đơn 20 triệu | Thiếu căn cứ 20 kg/4 triệu; Linh kiểm trường, quản lý kiểm lượng |
| 2 | Lịch sử có ứng 4 triệu cho đúng PO | Kiểm chưa dùng nơi khác; Linh xác nhận phân bổ theo thỏa thuận |
| 3 | Công nợ vẫn 20 triệu; tài khoản 1001 → 9002 | Tách việc công nợ/tài khoản; không trình trả vào tài khoản mới chưa kiểm |
| 4 | Quản lý xác nhận 80 kg, nhà cung cấp gửi chứng từ điều chỉnh 16 triệu | Lưu/đọc phiên bản, Linh kiểm hiệu lực và chạy lại |
| 5 | Xác minh qua liên hệ cũ: vẫn 1001 | Lưu căn cứ/người kiểm; người có quyền duyệt hồ sơ thụ hưởng |
| 6 | Công nợ NCC 20 triệu, sổ còn 12 triệu | Giải thích 8 triệu lệch: 4 triệu chứng từ cũ + 4 triệu ứng; hai bên làm rõ |
| 7 | Điều khoản/ngân sách cho phép trả 12 triệu | Huy duyệt đúng 12 triệu, 1001 và phiên bản hồ sơ |
| 8 | Thanh toán và giao dịch CSV demo 12 triệu | Kiểm/phân bổ không trùng, Linh xác nhận; sổ demo nghĩa vụ này còn 0 |

**Giữ ba con số khác nhau:** 16 triệu là giá trị chứng từ hiện hành; 4 triệu là ứng đã phân bổ; 12 triệu là khoản còn đề nghị trả nếu điều khoản cho phép. Chênh 8 triệu không phải tiền “AI đã cứu” hoặc thiệt hại gian lận đã chứng minh.

Đóng khoản phải trả cho 80 kg không có nghĩa PO 100 kg đã giao đủ. Nếu thỏa thuận tiếp tục mua, 20 kg còn lại vẫn được theo dõi như phần chưa giao, chưa dùng để kết luận toàn bộ đơn đã hoàn tất.

Hàng trả là ca kiểm thử khác, tránh cộng điều chỉnh không có căn cứ vào ví dụ cà phê. Phải xử lý đúng cả hồ sơ sạch và đổi tài khoản hợp lệ.

## 5. User journey: từ hồ sơ rời rạc đến đóng công nợ

~~~mermaid
flowchart LR
    A["Linh nhận chứng từ và bảng công nợ"] -->|Tải file hoặc CSV| B["AI đề xuất dữ liệu/liên kết có nguồn"]
    B -->|Linh kiểm phần cần xác nhận| C["Hệ thống tính và kiểm công nợ"]
    C -->|Có chỗ chưa khớp| D["Việc rõ người, câu hỏi và căn cứ cần bổ sung"]
    D -->|Phản hồi được người có trách nhiệm xác nhận| C
    C -->|Đủ điều kiện theo chính sách| E["Linh lập danh sách đề nghị thanh toán"]
    E -->|Huy xem và duyệt| F["Bản nháp gắn tiền, tài khoản, phiên bản"]
    F -->|Xuất danh sách hoặc thanh toán mô phỏng| G["Chờ xác nhận tiền đã đi"]
    G -->|Nhập nguồn giao dịch, kiểm và phân bổ| H["Đóng hồ sơ, cập nhật công nợ, xuất dữ liệu"]
~~~

Trạng thái: **mới nhận → cần kiểm dữ liệu → đang xử lý vướng → đủ điều kiện trình → đã duyệt → chờ xác nhận thanh toán → đã đối chiếu giao dịch → đã đóng**.

- Có thể giữ/từ chối/mở lại khi có thông tin mới.
- “Đã duyệt” khác “đã trả”; “xuất CSV” khác “đã ghi vào phần mềm kế toán”.
- Sửa tiền, tài khoản, phân bổ ứng/điều chỉnh hoặc chứng từ sau duyệt làm bản duyệt hết hiệu lực cho bản mới.
- Có thể tách trả phần không tranh chấp khi có căn cứ và được người có quyền duyệt; không tự tách.

## 6. AI làm gì và đi qua những bước nào?

**AI có giá trị ở hiểu tài liệu/trao đổi không theo một mẫu.** Phép tính, lịch nhắc, so tài khoản và trạng thái dùng chương trình thường. Nếu dữ liệu đã đầy đủ/đồng nhất, workflow không LLM có thể tốt hơn.

| Thành phần | Đầu vào → đầu ra | Giá trị AI và giới hạn |
|---|---|---|
| Đọc hồ sơ | Ảnh/PDF/tin nhắn → trường, nguồn, phần chưa rõ | Giảm nhập lại; không xác nhận tính thật/hợp lệ pháp lý chỉ từ ảnh |
| Đề xuất ghép | Dòng hàng/ứng viên truy xuất → liên kết | Hiểu khác cách viết; không tự bù trừ khác NCC hoặc ghép khác quy cách |
| Hiểu phản hồi | Phản hồi → đề xuất cập nhật, việc thiếu | Phân biệt nhận hàng/hứa giao/giảm trừ/đổi thông tin; không biến lời hứa thành sự kiện |
| Giải thích/soạn câu hỏi | Kết quả tính đã kiểm → giải thích/câu hỏi có nguồn | Giảm giải trình; không thêm tiền/căn cứ ngoài kết quả |

AI chỉ nhận hồ sơ/ứng viên máy chủ truy xuất theo quyền. Không cần đội agent tự do đọc mọi dữ liệu hay tự viết truy vấn. MVP dùng vài lời gọi AI trong quy trình điều khiển bằng chương trình.

~~~mermaid
flowchart TD
    A["Tài liệu được phép xử lý + mã hồ sơ"] -->|Kiểm file, quyền, phiên bản| B["Máy chủ chuẩn bị đầu vào"]
    B -->|Gọi AI lần 1| C["Đọc trường và nguồn từng trường"]
    C -->|Kiểm cấu trúc| D["Truy xuất ứng viên đúng doanh nghiệp/NCC"]
    D -->|Gọi AI ghép khi cần| E["Đề xuất liên kết và điều chưa rõ"]
    E -->|Người có trách nhiệm kiểm khi cần| F["Dữ liệu/liên kết được chấp nhận theo policy"]
    F -->|Chương trình tính/kiểm| G["Hàng, ứng, điều chỉnh, tài khoản, hạn trả"]
    G -->|Gọi AI giải thích| H["Giải thích/câu hỏi bám kết quả có nguồn"]
    H -->|Kiểm tiền, nguồn và quyền| I["Bản nháp việc hoặc hồ sơ trình"]
    I -->|Có phản hồi/chứng từ mới| J["AI đề xuất cập nhật, con người xác nhận"]
    J -->|Tăng phiên bản, kiểm lại| F
~~~

### HITL theo rủi ro, không bắt kiểm mọi ô

HITL là điểm người xác nhận dữ liệu/ra quyết định. Dữ liệu rõ, cách ghép đã kiểm có thể tự đi đến **chờ người duyệt**, theo policy. Ghép/quy đổi mới, trường quan trọng mờ, phản hồi đổi nghĩa vụ và tài khoản mới cần người xác nhận.

Ngưỡng tự xử lý phải kiểm bằng dữ liệu có đáp án; không lấy mức tự tin LLM tự nói làm bằng chứng. Công kiểm AI ngang công làm thủ công nghĩa là chưa đạt giá trị. Người dùng luôn xem được nguồn và sửa có lưu vết.

### Sequence diagram: có phản hồi, ứng trước và kiểm sau chi

~~~mermaid
sequenceDiagram
    actor Linh as Linh - kế toán
    participant App as Kiểm Chi
    participant AI as AI đọc và giải thích
    participant Rules as Tính toán và chính sách
    actor Branch as Quản lý quán
    actor Verify as Người xác minh NCC
    actor Huy as Huy - người duyệt
    participant Pay as Thanh toán và sao kê demo
    Linh->>App: Nhập PO, phiếu, hóa đơn, công nợ, lịch sử ứng
    App->>App: Kiểm quyền, nguồn, phiên bản, mã hồ sơ
    App->>AI: Đọc và ghép với ứng viên được phép
    AI-->>App: Trường, nguồn, cách ghép, phần chưa rõ
    App-->>Linh: Yêu cầu kiểm phần cần xác nhận
    Linh->>App: HITL - xác nhận dữ liệu/liên kết
    App->>Rules: Kiểm lượng, chứng từ, ứng, tài khoản
    Rules-->>App: Thiếu căn cứ 20 kg; ứng 4 triệu; tài khoản đổi
    App->>AI: Giải thích và soạn câu hỏi có nguồn
    AI-->>App: Bản nháp hỏi đúng phần thiếu
    App-->>Linh: Việc cho quản lý và người xác minh
    Linh->>Branch: Gửi câu hỏi đã duyệt qua kênh hiện tại
    Branch-->>Linh: HITL - xác nhận 80 kg, bổ sung căn cứ
    Linh->>Verify: Yêu cầu kiểm qua liên hệ thiết lập trước
    Verify-->>App: HITL - lưu kết quả dùng 1001 và căn cứ
    Linh->>App: Nhập chứng từ điều chỉnh 16 triệu
    App->>AI: Đọc tài liệu/phản hồi mới
    AI-->>App: Trường mới, nguồn, đề xuất cập nhật
    Linh->>App: HITL - xác nhận hiệu lực và phân bổ ứng
    App->>Rules: Tính lại theo bản mới và điều khoản
    Rules-->>App: Còn 12 triệu, kiểm điều kiện đề nghị trả
    App->>AI: Tóm tắt lý do và công nợ
    AI-->>App: Giải thích 16 triệu trừ ứng 4 triệu
    Linh->>App: Đưa 12 triệu vào đợt thanh toán
    App-->>Huy: Tiền, tài khoản 1001, nguồn và phiên bản
    Huy->>App: HITL - duyệt danh sách chính xác
    App->>App: Kiểm phiên bản, giữ phân bổ, mã chống trùng
    Huy->>App: Xác nhận mô phỏng
    App->>Pay: Mô phỏng theo bản đã duyệt
    Pay-->>App: Kết quả và giao dịch CSV demo
    App->>Rules: Kiểm/phân bổ giao dịch vào bản đã duyệt
    App-->>Linh: Giao dịch có căn cứ hoặc việc tra soát
    Linh->>App: HITL - xác nhận ghép giao dịch demo
    App-->>Linh: Đóng và xuất công nợ cập nhật
~~~

Phản hồi/xác minh/giao dịch demo đều gắn nhãn giả lập. Sơ đồ không tuyên bố đã có kết nối Zalo/ngân hàng.

## 7. Guardrails: thêm use case không thêm quyền tài chính cho AI

| Rủi ro | Kiểm soát và người tham gia |
|---|---|
| Đọc sai tiền/lượng/quy cách | Nguồn trường, kiểm cấu trúc/tổng; trường chưa đạt điều kiện chờ người kiểm |
| Dùng phiếu/ứng/điều chỉnh cho hai hồ sơ | Ghi lượng/giá trị đã phân bổ và giữ chỗ; kiểm phiên bản, cập nhật nguyên tử; không dùng phần đã hết |
| Hóa đơn trùng nhưng khác file | So mã, NCC, tiền, dòng hàng, file; phân biệt bản thay thế; nghi ngờ trùng cần kiểm |
| Công nợ dùng bản cũ | Lưu quan hệ phiên bản/hiệu lực; kế toán xác nhận bản đang dùng |
| Hứa giao bị coi đã nhận | Tách dự kiến/đề xuất/đã xác nhận; người nhận kiểm thực tế |
| Hứa giảm trừ thành tiền được trừ | Khoản chưa hiệu lực giữ riêng; kiểm chứng từ/thỏa thuận, tránh trừ hai lần |
| File ra lệnh AI bỏ kiểm | File/chat là dữ liệu không tin cậy; công cụ cho phép; máy chủ kiểm quyền; AI không sửa ngân hàng/duyệt/chuyển [S9](#nguon) |
| Đổi tài khoản và liên hệ cùng lúc | Xác minh riêng bằng nguồn tin cậy có trước; người lập/xác minh khác người duyệt cập nhật |
| Sửa sau duyệt | Quyết định gắn tiền/tài khoản/chứng từ/phân bổ phiên bản; thay đổi trọng yếu duyệt lại |
| Gửi lặp hoặc chưa rõ kết quả | Mã chống trùng, trạng thái đang xử lý/chưa rõ; kiểm kết quả trước thử lại |
| Ghép sao kê sai | Mã/nguồn/tiền/tài khoản/phân bổ rõ; không dùng ảnh bill làm nguồn duy nhất; ghép chưa chắc tra soát |
| Vượt ngân sách/sai điều khoản | Chương trình kiểm policy/dữ liệu đã duyệt; người duyệt quyết định |
| Lộ dữ liệu/đọc nhầm doanh nghiệp | Quyền doanh nghiệp/vai trò; ít trường gửi AI; không log tài khoản đầy đủ; chốt quyền xử lý/lưu/xóa trước pilot |
| AI/mạng lỗi | Giữ bảng tính/việc; mẫu giải thích hoặc làm thủ công; không vượt kiểm để hoàn tất |

Nhật ký lưu người, thời điểm, nguồn, phiên bản, tiền, tài khoản, phân bổ, quyết định. Phiếu xác nhận không loại trừ thông đồng; tài khoản đã kiểm không bảo đảm liên hệ chưa bị chiếm quyền. Không hứa phát hiện mọi gian lận.

## 8. So sánh giải pháp thật: thị trường đã giải quyết gì?

**“Công bố” là nội dung chính thức đọc 26/11/2026, chưa phải kết quả dùng thử độc lập. “Chưa xác minh” không có nghĩa sản phẩm không có. Kiểm Chi là thiết kế đề xuất, chưa có các năng lực triển khai để so hiệu suất.**

| Giải pháp/vai trò | Nội dung chính thức đã đọc | Vì sao khách hàng có thể chọn họ? | Câu hỏi Kiểm Chi phải vượt qua |
|---|---|---|---|
| **MISA AMIS Kế toán** — đối thủ nội địa/nền tảng tích hợp | AI tập hợp, kiểm, hạch toán hóa đơn; đối chiếu công nợ NCC; gợi ý hồ sơ; duyệt, ngân hàng và sinh chứng từ [S1](#nguon) | Nhiều nghiệp vụ kế toán cùng hệ thống; không mua thêm công cụ cho một bước | Sau cấu hình hợp lý, còn bao nhiêu công tìm/hiểu phản hồi và hồ sơ ngoài hệ thống? |
| **FinanOne** — đối thủ gần | AI, chat thành dữ liệu/việc, quyền duyệt; bảng giá còn có đọc chứng từ, email/Zalo, tạm ứng, chi theo lô, CSV cho kế toán [S2–S3](#nguon) | Nền tảng thu/chi và quy trình đã tích hợp; một số tính năng tùy gói | Hồ sơ đa đợt/ứng NCC/điều chỉnh có còn khó xử lý không? Không thể nhận “chat + giao việc + xuất ERP” là độc quyền |
| **Odoo / Dynamics 365 Finance** — benchmark ERP | Chính sách lượng đặt/nhận; ba chứng từ; Microsoft có giá, lượng, phí, ngưỡng sai lệch [S4–S5](#nguon) | Mua, kho, hóa đơn, công nợ có cấu trúc trong hệ thống | Kiểm Chi có giảm việc còn ngoài ERP hay chỉ lặp nghiệp vụ ERP? |
| **BILL / Tipalti** — benchmark AP automation/AI | AI capture, ghép PO, duyệt, ngoại lệ, sync; BILL lưu trao đổi theo hóa đơn; Tipalti ghép mô tả theo ngữ cảnh [S6–S7](#nguon) | Quy trình nhiều bước và AI thực hiện nhiều phần tương tự đã được công bố | Kết quả hồ sơ tiếng Việt, điều kiện đăng ký/tích hợp và tổng chi phí cho persona là gì? |
| **Trustmi** — benchmark an toàn thanh toán | Tín hiệu qua email, NCC, ERP, thanh toán; kiểm NCC, bảo vệ từ onboarding đến thực thi [S8](#nguon) | Chuyên sâu bảo vệ khoản chi xuyên hệ thống | Kiểm Chi mới kiểm hồ sơ/quy trình, chưa có mạng dữ liệu ngân hàng/năng lực tương đương |

### Các chi tiết dễ hiểu sai khi so sánh

- **MISA đã công bố AI và công nợ nhà cung cấp.** Không nên nói giải pháp kế toán truyền thống chỉ nhập liệu, còn mình mới có AI. Hiệu quả bộ hồ sơ cụ thể phải thử. [S1](#nguon)
- **FinanOne nói “đối soát ba chiều” ở module có nguồn ngân hàng/sàn.** Chưa chứng minh đây là PO–phiếu nhận–hóa đơn, nhưng cũng không chứng minh họ thiếu nghiệp vụ đó. Trang/bảng giá còn mô tả tạo việc từ chat sau xác nhận, chi theo lô và xuất CSV cho ERP. [S2–S3](#nguon)
- **Odoo 19.0 có trạng thái Should Be Paid và Exception.** Tài liệu nói sửa hóa đơn có thể tạo Exception, không tự chặn sửa vì có lý do hợp lệ; trạng thái có thể đổi thủ công. Chỉ bật 3-way matching không chứng minh mọi kiểm soát thanh toán đã được cấu hình. [S4](#nguon)
- **BILL/Tipalti là benchmark, không tự coi đã phù hợp Việt Nam.** Quyền đăng ký, thanh toán VND, tương thích kế toán nội địa, API và giá cho đội chưa được kiểm. Cũng không nói họ “không dùng được ở Việt Nam” khi chưa kiểm. [S6–S7](#nguon)
- Model cụ thể và hiệu suất trên dữ liệu của persona chưa được xác minh. Không lặp tỷ lệ quảng cáo accuracy/năng suất của hãng như kết quả độc lập.

### Ma trận khoảng trống cần kiểm, không phải bảng tuyên bố thắng

| Năng lực | MISA | FinanOne | Odoo / Dynamics | BILL / Tipalti | Kiểm Chi cần chứng minh |
|---|---|---|---|---|---|
| Đọc hóa đơn, giảm nhập | Công bố AI | Công bố AI | Không đánh giá OCR qua trang đã đọc | Công bố AI | Ít công nhập + kiểm trên hồ sơ Việt thật |
| PO–nhận–hóa đơn | Chưa kiểm bộ hồ sơ | Chưa xác minh loại 3-way | Có tài liệu nghiệp vụ | Công bố hỗ trợ | Đa đợt/tên khác, phân bổ không trùng |
| Ứng/điều chỉnh/công nợ | Công bố đối chiếu NCC; ca phân bổ cần thử | Công bố chi/tạm ứng; ứng NCC cần thử | Ca cụ thể ngoài trang đã đọc | Ca cụ thể cần thử | Tính/giải thích nguồn đúng, không trừ lặp |
| Việc/phản hồi | Công bố quy trình/chat nội bộ | Công bố chat thành việc | Cần kiểm cấu hình | BILL lưu trao đổi; Tipalti hỗ trợ ngoại lệ | Đóng việc ngoài hệ thống nhanh hơn, ít hỏi lại |
| Thay đổi thụ hưởng | Luồng đổi STK cần thử | Quyền/OTP công bố; đổi STK cần thử | Cần kiểm cấu hình | Công bố controls/validation | Quy trình có căn cứ; không hứa xác thực ngân hàng |
| Duyệt/kiểm sau chi | Công bố | Công bố | Có nghiệp vụ liên quan | Công bố | Không dùng sai phiên bản, không coi xuất file là đã trả |

Trustmi cần so riêng ở chất lượng kiểm soát thanh toán; không gán các nghiệp vụ hàng/ứng/công nợ cho họ khi nguồn chưa mô tả.

## 9. Vì sao mua thêm — và khi nào nên chọn giải pháp khác?

### Lời hứa giá trị cần thử

> “Giữ phần mềm kế toán đang dùng. Đưa hồ sơ nhà cung cấp còn phải xử lý thủ công vào Kiểm Chi; nhận công nợ có căn cứ, việc được theo dõi đến khi giải quyết và danh sách chi để duyệt. Đo công thực sự giảm trước khi mua.”

“Giữ phần mềm” là định hướng, chưa phải có API tích hợp. Pilot dùng CSV phù hợp; nếu vẫn nhập lại thường xuyên thì lời hứa chưa đạt.

| Thay thế | Khi tốt hơn | Khi Kiểm Chi có thể đáng mua thêm |
|---|---|---|
| Excel + quy trình rõ | Ít hồ sơ, đồng nhất, ít trao đổi | Ngoại lệ/đa định dạng đủ nhiều; giảm công đã đo |
| Mua/nâng MISA hoặc FinanOne | Phạm vi tích hợp đáp ứng hồ sơ với tổng phí thấp | Sau cấu hình vẫn còn công xử lý ngoài hệ thống đáng kể |
| ERP | Cần chuẩn hóa toàn mua–kho–kế toán, đủ nguồn lực | Hỗ trợ phần ngoài ERP, không thay toàn ERP |
| Thuê kế toán/thu mua | Thiếu chuyên môn, người kiểm hàng, thương lượng hoặc nhân lực việc đa dạng | Nút thắt là đọc/ghép/theo đuổi hồ sơ lặp, dữ liệu đã tồn tại |
| Dịch vụ kế toán | Cần sổ sách, thuế, trách nhiệm chuyên môn | Hỗ trợ phối hợp nội bộ dịch vụ chưa xử lý; cần đo |
| Module nền tảng có sẵn | Khách muốn một hợp đồng/bộ quyền, ít nhập lại | Bán Kiểm Chi qua đối tác nếu tích hợp/kinh tế hợp lý |

**Không quảng cáo “thay một nhân viên”.** App không nhận hàng, thương lượng, chịu trách nhiệm sổ sách hay duyệt thay người. Nếu nhân viên mới làm nhiều việc quan trọng ngoài phạm vi phần mềm, thuê có thể hợp lý hơn.

### Giá đối thủ tạo áp lực thật

| Mốc Việt Nam | Giá hiển thị khi đọc 26/11/2026 | Giới hạn |
|---|---|---|
| MISA AMIS Kế toán Standard | **4.550.000 đồng/năm**, 3 người dùng; có trợ lý AI | Chưa kiểm phí triển khai, module/quota thêm, ca cụ thể [S1](#nguon) |
| FinanOne Quản lý thu chi / Tăng trưởng | **2.000.000 đồng/tháng** hoặc **20.000.000 đồng trả trước một năm**; tối đa 50 người dùng | Trang ghi áp dụng từ 11/2026; tính năng tùy gói, có mục thêm/theo nhu cầu [S3](#nguon) |

Hai phạm vi khác nhau, không phải báo giá cuối cùng cho cùng nhu cầu. Chia năm cho 12: MISA khoảng 379.167 đồng/tháng; FinanOne trả năm khoảng 1.666.667 đồng/tháng. Không coi hai sản phẩm tương đương từ phép chia.

Nếu Kiểm Chi thử giá 990.000 đồng/tháng, khách có quyền hỏi tại sao phần mềm phụ đắt hơn gói kế toán. Câu trả lời phải là **hiệu quả tăng thêm đã đo**, không phải “vì có AI”.

### Khác biệt có thể phát triển, chưa phải lợi thế bền vững

1. Xử lý tốt hồ sơ đa điểm/đa đợt, thỏa thuận thay đổi, công nợ/ứng mà công cụ khách còn khó xử lý.
2. Dùng ngữ cảnh được xác nhận: cách gọi hàng, quy cách, liên kết lần nhận, điều khoản, vai trò, lịch sử trong đúng doanh nghiệp.
3. Theo dõi đến kết quả: đợi ai/bằng chứng nào, kiểm lại sau phản hồi, kiểm sau chi; đo thời gian đóng thay vì số cảnh báo.
4. Giảm công mua thêm app: dùng dữ liệu sẵn, xuất theo mẫu; tích hợp thật sau xác minh tài liệu/quyền.

Nền tảng lớn có thể làm cả bốn. Prompt/giao diện chat/gọi LLM không khó sao chép. Tài sản có thể tích lũy là bộ liên kết/nhãn đã xác nhận, đánh giá chất lượng, quy trình và kênh đối tác; phải có quyền sử dụng. Không gọi dữ liệu khách là độc quyền của mình hay tự học chéo giữa khách hàng.

## 10. Bài toán xuống tiền: tính cả công kiểm AI và dùng thêm hệ thống

**Ví dụ giả định, không phải benchmark năng suất/lương Việt Nam.** Dùng để thấy ngưỡng kinh tế và dữ liệu cần đo.

| Đầu vào | Giả định |
|---|---:|
| Hồ sơ/tháng | 600 |
| Thời gian hiện tại/hồ sơ, gồm đọc/ghép/hỏi/giải trình | 18 phút |
| Dùng công cụ, gồm kiểm AI/xử lý phần còn lại | 9 phút |
| Quản trị/nhập-xuất thêm ngoài thời gian trên | 10 giờ/tháng |
| Thiết lập | 24 giờ, chia 6 tháng = 4 giờ/tháng |
| Giá trị quy đổi giờ làm | 80.000 đồng/giờ |
| Phí Kiểm Chi thử, chưa được khách chấp nhận | 990.000 đồng/tháng |
| Chi ngoài thuê bao do khách trả | 200.000 đồng/tháng |

- Công giảm trước quản trị: 600 × (18 − 9) / 60 = **90 giờ**.
- Ròng: 90 − 10 − 4 = **76 giờ/tháng**.
- Quy đổi năng lực: 76 × 80.000 = **6.080.000 đồng/tháng**.
- Chi tiền thêm: 990.000 + 200.000 = **1.190.000 đồng/tháng**.
- Chênh lệch quy đổi: 6.080.000 − 1.190.000 = **4.890.000 đồng/tháng**.

**76 giờ giải phóng không tự thành 6,08 triệu tiền mặt tiết kiệm.** Nếu không giảm tăng ca, tránh tuyển thêm hoặc chuyển thời gian sang việc có giá trị, người mua có thể không định giá như chi phí lương. Cần hỏi Huy thời gian đó được dùng làm gì và có dẫn đến xuống tiền không.

Với đúng giả định này, khoảng **193 hồ sơ/tháng** để giá trị giờ quy đổi bù chi tiền; khoảng **391 hồ sơ/tháng** để giá trị quy đổi đạt ba lần chi thêm. Ngưỡng đổi khi công kiểm/quản trị/giá trị thời gian đổi; không phải ngưỡng thị trường.

**Ít hồ sơ:** 120 hồ sơ giảm 18 giờ, trừ 14 còn 4 giờ, quy đổi 320.000 đồng, không bù 1.190.000 đồng. Không bán gói đó cho nhóm này theo giả định.

**AI giúp quá ít:** 600 hồ sơ chỉ giảm 18 xuống 16 phút thì ròng 6 giờ, quy đổi 480.000 đồng, cũng không đủ. Thêm màn hình/use case không sửa được một công cụ không giảm công.

Chỉ cộng trả dư/trùng hoặc phí chậm khi có bằng chứng, không đếm trùng lợi ích. Không cộng mọi số tiền cảnh báo thành fraud prevented. Phía sản phẩm phải đo phí AI/lưu trữ/hỗ trợ/onboarding trước chốt giá; giá thử không chứng minh kinh tế nhà cung cấp đã đạt.

## 11. MVP đủ rộng nhưng vẫn làm được trong hackathon

**Giả định bốn người, 48 giờ; đội chưa xác nhận thời gian/năng lực.** Tám use case là phạm vi sản phẩm cần kiểm. MVP chỉ làm các đoạn cho ca xuyên suốt, không giả vờ hỗ trợ mọi biến thể.

### Năm phần phải chạy liền nhau

1. Nhận ảnh/PDF/văn bản; PO, lịch sử ứng và công nợ từ CSV/demo. AI đọc thật, trả nguồn và ghép.
2. Kiểm lượng, phiên bản hóa đơn, ứng đã xác nhận, tài khoản; tính khoản còn trả/chênh công nợ bằng chương trình.
3. Việc có câu hỏi/nguồn/người nhận; phản hồi/chứng từ mới được người xác nhận rồi kiểm lại.
4. Chọn vài hồ sơ đủ điều kiện, tính tổng theo ngân sách nhập; người duyệt xác nhận phiên bản.
5. Mô phỏng chi, nhập CSV giao dịch demo, xác nhận phân bổ và xuất công nợ.

Chạm UC1–UC8 bằng ca giới hạn không đồng nghĩa đa ngân hàng/ERP/hợp đồng đã được hỗ trợ. Hàng trả có ít nhất một ca kiểm với điều chỉnh có hiệu lực; không thêm UI riêng nếu không đủ giờ.

| Thành phần | Trạng thái prototype |
|---|---|
| AI đọc, trả cấu trúc/nguồn, giải thích | Chạy thật khi đội có key/hạn mức hợp lệ; chọn model sau thử hồ sơ |
| Tính/phân bổ, việc, quyền, nguồn, phiên bản | Phải triển khai/kiểm thật |
| Kế toán/người duyệt | Đăng nhập/quyền thật; không chỉ đổi nhãn giao diện |
| PO, công nợ, ứng, sao kê | File demo gắn nhãn giả lập |
| Phản hồi quản lý/NCC, xác minh liên hệ | Giả lập có nhãn; người ghi nhận xác nhận trong app |
| Chuyển tiền | Mô phỏng, không giao dịch tài chính thật |
| Xuất công nợ/đề nghị chi | CSV thật từ prototype; chưa xác nhận nhập vào kế toán |
| Đồng bộ Zalo/email/ERP/ngân hàng | Tương lai; cần tài liệu/quyền/điều kiện và pilot |

### Phân công và phụ thuộc

| Giờ | Frontend | Backend/dữ liệu | AI | Kiểm thử/demo |
|---|---|---|---|---|
| 0–6 | Hồ sơ và việc | Schema, quyền, phiên bản, file | Đầu ra có nguồn, thử file khó | Ca chuẩn/đáp án |
| 6–18 | Công nợ, trường và nguồn | Tính/phân bổ, trùng, trạng thái | Đọc/ghép, từ chối thiếu | Tiền, liên kết, quyền |
| 18–30 | Việc/phản hồi | Kiểm lại, lịch sử | Câu hỏi/tóm tắt | Phản hồi trái kỳ vọng |
| 30–40 | Duyệt và kiểm sau chi | Duyệt phiên bản, mô phỏng, CSV | Sửa lỗi đã đo | Lặp/sửa sau duyệt/phân bổ hai lần |
| 40–48 | Sửa điểm vướng | Sửa luồng chính | Chốt fallback | Đo, quay dự phòng, tập demo |

Dữ liệu/policy chốt trước ghép/tính; duyệt ổn định trước mô phỏng/sao kê. Rủi ro cao: ghép/phân bổ đúng, phản hồi đổi nghĩa vụ, công kiểm AI, nhập/xuất. Không dành hackathon cho kết nối ngân hàng chưa được cấp quyền.

### Demo 4–5 phút

- **0:00–0:40:** Linh chuẩn bị đợt chi; hồ sơ/công nợ rời rạc.
- **0:40–1:30:** AI đọc thật/ghép tên, hệ thống thấy thiếu căn cứ, ứng và đổi tài khoản.
- **1:30–2:30:** Việc với câu hỏi; nhập phản hồi/chứng từ giả lập, xác nhận và tính lại.
- **2:30–3:20:** Giải thích 8 triệu lệch, đề nghị 12 triệu vào 1001 có nguồn.
- **3:20–4:10:** Huy duyệt, mô phỏng/đối chiếu giao dịch demo, xuất sổ.
- **4:10–4:40:** Ca sạch ít bước hơn, đổi tài khoản sau duyệt bị yêu cầu duyệt lại; báo kết quả đã đo.

Không cần tám tab. Ba màn hình: **hồ sơ/công nợ → việc cần xử lý → đợt thanh toán/kết quả**. Quá giờ thì rút thuyết minh, không bỏ kiểm quyền/nhãn mô phỏng.

## 12. Kiểm chứng giá trị và điều kiện dừng

Tuyển 5–8 kế toán/chủ chuỗi phù hợp để khám phá định tính; xin hồ sơ được phép dùng/ẩn danh. Chưa phải mẫu đại diện. Đi lại một ca gần đây bằng cách hiện tại để tìm phần còn thủ công.

So cùng loại hồ sơ bằng **cách hiện tại, phần mềm hiện tại sau cấu hình hợp lý, Kiểm Chi**. Cân bằng thứ tự/ca tương đương để giảm nhớ đáp án; ghi công ngoài màn hình và hỗ trợ/cấu hình. Người xem demo nói “hay” chưa chứng minh willingness to pay.

| Chỉ số | Cách đo / mục tiêu thử, chưa đạt |
|---|---|
| Công chủ động | Đọc, ghép, kiểm, hỏi, nhập/xuất; mục tiêu giảm ≥40% trên ca hoàn tất đúng |
| Thời gian đóng việc | Tách công chủ động/thời gian đợi bên ngoài; không tăng vì hỏi sai/thiếu |
| Trích xuất/ghép trước người sửa | Đáp án hai người nghiệp vụ kiểm; báo riêng theo trường/loại ca, không một accuracy chung |
| Tự xử lý đáng tin | Ca sạch đến chờ duyệt không cần sửa/không thiếu căn cứ; đo lỗi trước nâng quyền |
| Cảnh báo vô ích | Mục tiêu ≤10% hồ sơ sạch trong bộ thử; kèm số ca/giới hạn mẫu |
| Tiền/phân bổ | Đúng mọi ca bộ thử; lỗi trọng yếu chặn pilot |
| Kiểm soát | Không ca vượt quyền/sửa sau duyệt/phân bổ trùng/lặp/prompt injection trong bộ thử; không bảo đảm tuyệt đối |
| Kinh tế tăng thêm | So cách thay thế tốt nhất, gồm mọi công/chi; người mua định giá đủ bù phí |
| Trả tiền | Đề nghị pilot có giá/điều kiện; mục tiêu ≥2 khách nhận thử trả phí trước mở bán |

Hackathon tối thiểu 24 ca: 6 sạch, 4 đa đợt/gộp, 4 ứng/điều chỉnh, 4 công nợ/phiên bản, 3 tài khoản hợp lệ/không rõ, 3 thiếu nguồn/ảnh mờ/nội dung thao túng. Kiểm quyền/lặp riêng. Mẫu nhỏ không suy ra tỷ lệ thị trường/năng lực chống mọi scam.

### Dừng hoặc đổi mô hình nếu

1. Không lấy được dữ liệu/không có ai xác nhận hàng: ưu tiên quy trình ghi nhận.
2. Công kiểm AI/nhập-xuất ăn hết tiết kiệm.
3. Phần mềm hiện tại/nâng gói làm cùng hồ sơ tốt hơn, tổng phí thấp: dùng hoặc làm module đối tác.
4. Chỉ ca demo đặc biệt có ích; ca thường không giảm công.
5. Người mua không trả tiền dù thấy kết quả đo.

Không thêm use case để né bằng chứng không có nhu cầu.

## 13. Lộ trình và khuyến nghị

| Giai đoạn | Điều kiện đi tiếp |
|---|---|
| Pilot chuỗi phù hợp | Hồ sơ thật được phép xử lý; giảm công ròng; không lỗi kiểm soát trọng yếu |
| Chuẩn nhập/xuất theo hệ thống khách | Giảm nhập lại, xác nhận nhập thành công |
| Thêm biến thể thường gặp | Có dữ liệu/policy/ca kiểm cho hàng trả, không PO, trả một phần |
| Đối tác/tích hợp | Quyền truy cập, bảo mật, chi phí/hợp đồng email/Zalo/POS/ERP khả thi |
| An toàn thanh toán sâu hơn | Dịch vụ xác minh phù hợp; tài liệu/quyền/điều kiện pháp lý và pilot |

Thử phí theo doanh nghiệp/lượng hồ sơ, tránh theo số cảnh báo. Người xác nhận quán cần ít ma sát. Bán qua nền tảng/dịch vụ kế toán là một hướng nếu khách ưu tiên một hệ thống; kinh tế kênh này chưa kiểm.

**Tiếp tục O2 với phạm vi công việc rộng hơn, nhưng chưa đủ căn cứ chốt SaaS độc lập có lợi thế.** Làm tốt một vòng công nợ cho persona nhiều hồ sơ/phân quyền. AI hiểu và giúp xử lý chỗ vướng; chương trình tính nghĩa vụ; người xác nhận căn cứ/duyệt; hệ thống theo dõi đến đối chiếu giao dịch.

Nếu nhanh hơn công cụ hiện có, ít nhập lại, có người trả tiền thì mới có lý do mua. Nếu nền tảng làm tốt hơn, dùng nền tảng hoặc đưa Kiểm Chi vào như module.

<a id="nguon"></a>

## 14. Nguồn, ngày, mức độ tin cậy

Trang web được mở đọc trực tiếp **26/11/2026**. Ngày truy cập không phải xuất bản; không lấy copyright làm ngày công bố. Trang hãng là công bố tính năng/giá, chưa kiểm độc lập hiệu quả/quyền tiếp cận/giá cuối. Không dùng tỷ lệ quảng cáo làm kết quả Kiểm Chi.

| Mã | Nguồn/URL | Ngày xác định được | Phạm vi/giới hạn |
|---|---|---|---|
| S0 | [Merchant brief](06_merchant_market_research_summary.md) | Nội bộ đề ngày 26/11/2026 | Việt Nam; S5/O2 và giới hạn; tổng hợp, không phỏng vấn gốc |
| S1 | [MISA AMIS Kế toán](https://amis.misa.vn/amis-ke-toan/) | Không xác định ngày toàn trang; đọc 26/11/2026 | Việt Nam; AI, NCC, hóa đơn, quy trình, giá niêm yết |
| S2 | [FinanOne sản phẩm](https://finan.one/san-pham), [kiểm chi](https://finan.one/san-pham/kiem-soat-chi) | Không xác định ngày toàn trang; đọc 26/11/2026 | Việt Nam; module/chat/tạm ứng/quyền. Ví dụ hãng không phải user feedback |
| S3 | [FinanOne bảng giá](https://finan.one/bang-gia) | Ghi giá áp dụng 11/2026; không xác định ngày xuất bản toàn trang | Việt Nam; giá/gói/mục thêm; chưa báo giá cuối |
| S4 | [Odoo 19.0 — Control and pay vendor bills](https://www.odoo.com/documentation/19.0/applications/inventory_and_mrp/purchase/manage_deals/control_bills.html) | Phiên bản 19.0; ngày sửa trang chưa xác định | Global; bill control, matching/Exception/trạng thái thủ công; chưa kiểm cấu hình khách |
| S5 | [Microsoft — Invoice matching](https://learn.microsoft.com/en-us/dynamics365/finance/accounts-payable/accounts-payable-invoice-matching) | Trang ghi cập nhật 15/05/2025 | Global; tài liệu nghiệp vụ giá/lượng/phí/ngưỡng |
| S6 | [BILL Accounts Payable](https://www.bill.com/product/accounts-payable) | Không xác định ngày toàn trang; đọc 26/11/2026 | Global benchmark; AI/matching/duyệt/trao đổi/sync. Điều kiện Việt Nam chưa kiểm |
| S7 | [Tipalti AP Automation](https://tipalti.com/ap-automation/) | Không xác định ngày toàn trang; đọc 26/11/2026 | Global; agents/ghép ngữ cảnh/approval/sync; model/API đội chưa kiểm |
| S8 | [Trustmi](https://www.trustmi.ai/) | Không xác định ngày toàn trang; đọc 26/11/2026 | Global; an toàn xuyên hệ thống; hiệu quả độc lập/giá/phục vụ SME Việt Nam chưa kiểm |
| S9 | [OWASP — Prompt Injection](https://genai.owasp.org/llmrisk/llm01-prompt-injection/) | Bộ LLM Top 10 2025; ngày sửa trang chưa xác định | Global; dữ liệu không tin cậy, giới hạn quyền AI |

Đường dẫn Odoo cũ thử truy cập trả 404; đã dùng trang 19.0 manage_deals/control_bills.html đọc được. **Chưa xác minh tài liệu/quyền API ngân hàng, Zalo, ERP, mạng xác minh tài khoản cho sản phẩm**; không tuyên bố các kết nối sẵn có.

Phân loại: tính năng/giá đối thủ là **công bố chính thức đã đọc**; định vị/use case/lợi thế là **phân tích/giả thuyết**; persona/giao dịch/giá thử/ROI là **giả định**; hiệu quả là **mục tiêu cần đo**. Chưa có phỏng vấn hoặc pilot trả phí trong vòng mở rộng này.
