# Merchant Market Research — Consolidated Discovery Brief

**MoMo Tech Contest 2026 | Vietnam | 26/11/2026**  
**Giai đoạn:** Market Research → Problem Discovery → Problem Selection  
**Mục đích:** Tổng hợp ba vòng nghiên cứu độc lập để cả đội review và lựa chọn problem cần kiểm chứng, chưa chốt sản phẩm.

## 0. Executive Summary

**Phát hiện chung:** Merchant không chỉ cần biết tiền đã về hay chưa. Khi đơn hàng, thanh toán, công nợ, chứng từ hoặc quyết toán không khớp nhau, họ cần biết **chuyện gì đã xảy ra, khoản tiền nào thực sự có vấn đề, bằng chứng ở đâu và ai cần xử lý tiếp theo**.

- Thị trường merchant lớn và đa dạng, nhưng không có số liệu đáng tin cậy để định lượng riêng từng nhóm theo operating model.
- QR, POS, payment link, loa báo tiền, đối soát theo mã đơn, xuất hóa đơn và dashboard đã có nhiều đối thủ mạnh. Không nên chọn những tác vụ chuẩn này làm core value proposition chỉ vì có thể gắn AI vào.
- Các cơ hội đáng nghiên cứu nằm ở **financial exceptions, công nợ nhiều đợt, kiểm tra chứng từ trước khi chi tiền, quyết định khiếu nại và quyết định lợi nhuận**.
- Khoảng trống có bằng chứng trực tiếp rõ nhất về quy trình: xử lý khoản COD chưa về và đánh giá hồ sơ tranh chấp hàng hoàn. Khoảng trống có tiềm năng AI/Anti-Fraud mạnh nhưng cần xác thực nhiều hơn: đối chiếu chứng từ nhà cung cấp và xác minh chỉ dẫn thanh toán trước duyệt chi.
- Chưa có báo cáo nào đo được pain frequency, thiệt hại ròng sau khi sử dụng công cụ hiện tại, willingness to pay hoặc hiệu quả AI trên mẫu merchant thực tế.

**Đề xuất review:** Ưu tiên so sánh ba problem spaces: (1) ngoại lệ thanh toán/COD và công nợ từ chat; (2) đối chiếu chứng từ và xác minh thanh toán nhà cung cấp; (3) quyết định khiếu nại hàng hoàn. Giữ bài toán quyết định lợi nhuận trên sàn làm phương án dự phòng. Đây là thứ tự kiểm chứng, không phải lựa chọn đầu tư hay MVP backlog.

### Cách đọc và nguồn tổng hợp

| Mã | Báo cáo | Cách tiếp cận |
|---|---|---|
| R1 | `05_vietnam_merchant_market_research.md` | 5 nhóm merchant; nhấn mạnh ngữ cảnh phi cấu trúc, công nợ và an toàn trước duyệt chi |
| R2 | `05_nghien_cuu_merchant_viet_nam.md` | 4 nhóm theo luồng chốt đơn; thận trọng với market sizing; ưu tiên quyết định khiếu nại và COD |
| R3 | Báo cáo Merchant Market Research của ChatGPT trong cuộc trò chuyện ngày 26/11/2026 | 5 nhóm; phân tích đối thủ AI nội địa; nhấn mạnh financial decision-making và exception resolution |

Các mã như **R1:E20** là Evidence ID trong báo cáo gốc tương ứng. Ba báo cáo sử dụng một số nguồn giống nhau, nên sự đồng thuận không phải ba lần xác nhận độc lập. Bản tóm tắt này đối chiếu tài liệu đã có, không thực hiện một vòng kiểm chứng web mới.

---

## 1. Market Size & Why Now

| Chỉ báo | Số liệu được báo cáo | Cách sử dụng |
|---|---:|---|
| Doanh nghiệp đang hoạt động có kết quả SXKD | 859.048 (31/12/2025) | Toàn bộ ngành, không phải số merchant B2C. R1:E03, R2:E02, R3:E02 |
| Cơ sở kinh doanh cá thể | Gần 5,3 triệu (Tổng điều tra kinh tế 2026, sơ bộ) | Cơ sở có thể là địa điểm; không đồng nhất với số hộ đăng ký. R2:E02, R3:E02 |
| Hộ kinh doanh | R1: trên 5,2 triệu; khoảng 4,1 triệu do cơ quan thuế quản lý năm 2025. R3: 6,1 triệu theo VCCI | Khác nguồn, thời điểm và phạm vi; không cộng hoặc suy ra chênh lệch hộ chưa đăng ký. R1:E04, R3:E01 |
| Điểm bán F&B | Khoảng 329.200 (6T/2026) | Điểm bán, không phải số chủ thể; gồm độc lập và chuỗi. R1:E09, R3 phần 1 |
| Tiệm tạp hóa / chợ | Khoảng 1,4 triệu tiệm / hơn 9.000 chợ | Proxy cho bán lẻ truyền thống, không phải toàn bộ merchant thủ công. R1:E10 |
| Gian hàng TMĐT có đơn | 661.200 trong 9T/2026; 470.300 riêng Q3/2026 | Không phải số merchant duy nhất. R1:E08, R2:E04 |
| GMV TMĐT | Ước 32 tỷ USD năm 2026 | Giá trị giao dịch, không phải TAM phần mềm. R1:E02, R2:E06 |
| Điểm chấp nhận VietQR | Hơn 2,5 triệu theo nguồn R1 | Không đồng nhất với số merchant hoặc POS. R1:E11 |

**Market signals:** (i) bỏ thuế khoán từ 01/01/2026 và thay đổi nghĩa vụ hóa đơn/sổ sách; (ii) thanh toán QR phát triển nhưng không đồng nghĩa với số hóa toàn bộ quy trình; (iii) áp lực phí sàn, giá nguyên liệu và lợi nhuận; (iv) thay đổi yêu cầu tài khoản thanh toán và bảo vệ dữ liệu. Đọc quy định theo văn bản có hiệu lực và từng chủ thể; không áp chung một quy tắc thuế cho mọi persona.

**Điểm cần cross-check:** R1 mô tả quy định hóa đơn theo NĐ 70/2025 với mốc ≥1 tỷ; R2 dẫn NĐ 141/2026 với mốc doanh thu **trên** 1 tỷ và NĐ 254/2026 hiệu lực 01/07/2026. Không dùng cách diễn đạt cũ làm rule sản phẩm. R1 còn nêu tác động của TT 25/2025 đến thay đổi tài khoản nhà cung cấp; đây là giả thuyết Why Now cần kiểm tra phạm vi áp dụng và tần suất đổi tài khoản thực tế, không phải bằng chứng là fraud đã tăng.

### Market size theo persona: có thể sử dụng đến mức nào?

| Segment thống nhất | Ước tính riêng của R1 (chưa xác thực) | Proxy có thể dùng | Kết luận |
|---|---:|---|---|
| S1 — Manual-first | 3,3–3,8 triệu | Cơ sở cá thể, tạp hóa, F&B | Unknown |
| S2 — Chat-first | 400–700 nghìn | Khảo sát social commerce | Unknown |
| S3 — POS/system-first | 450–600 nghìn | Khách hàng công bố của các hãng POS | Unknown |
| S4 — Marketplace-first | 250–380 nghìn | 661.200 gian có đơn trong 9T/2026 | Unknown số merchant duy nhất |
| S5 — Multi-location / delegated SME | 80–150 nghìn | Tổng doanh nghiệp tư nhân; số điểm bán | Unknown |

R1 dùng phương pháp tam giác hóa và giả định loại trùng, nhưng chưa đủ dữ liệu về tỷ trọng kênh, merchant đa gian, khách hàng POS trùng nhau và tỷ lệ chuỗi. R2/R3 không gán số lượng riêng khi thiếu dữ liệu. **Nên dùng cách thận trọng của R2/R3:** giữ các range R1 để tham khảo giả thuyết, không cộng, không dùng làm TAM/SAM/SOM hoặc đưa vào pitch như số liệu đã xác minh.

---

## 2. Unified Segmentation & Personas

**Phạm vi đề xuất:** merchant B2C bán hàng hóa, đồ ăn/thức uống và dịch vụ bán trực tiếp tại Việt Nam; có thể mở rộng sang công nợ nhà cung cấp của chính các merchant đó. Bán buôn thuần túy được xem là thị trường mở rộng, không âm thầm gộp vào quy mô B2C.

**MECE rule đề xuất:** phân loại một chủ thể vận hành một lần: (1) nếu nhiều điểm bán với tài chính tập trung/phân quyền, thuộc S5; (2) nếu không, xét luồng chốt đơn chủ đạo trong 90 ngày — marketplace checkout thuộc S4, hội thoại thuộc S2; (3) phần còn lại phân S1/S3 theo việc có ghi nhận đơn có cấu trúc ngay lúc bán hay không. Website checkout riêng thuộc S3 nếu có ghi nhận có cấu trúc. Đơn lai được phân theo luồng thực sự xác nhận đơn; dùng doanh thu để phân định khi số đơn ngang nhau. Nếu thiếu dữ liệu, gắn nhãn hybrid/unknown thay vì ép phân nhóm. Đây là quy tắc tổng hợp để tuyển mẫu, không phải phân loại thống kê quốc gia.

R2 có một lựa chọn MECE sạch hơn về mặt luồng giao dịch: giữ chuỗi trong nhóm POS hoặc luồng chủ đạo, dùng số điểm bán và phân quyền như biến thứ cấp. Bản này giữ S5 riêng vì công việc duyệt chi, thu mua và kiểm soát nội bộ khác đáng kể; cần tránh đếm trùng khi sizing.

| Persona thống nhất | R1 | R2 | R3 |
|---|---|---|---|
| S1 — Cô Lan, quán cơm/tiệm tạp hóa | A | A | P1 |
| S2 — Chị Mai, shop online qua chat | B | C | P2 |
| S3 — Anh Nam, chủ quán có POS | C | B (gồm cả chuỗi) | P4 |
| S4 — Chị Vy, shop bán trên sàn | D | D | P3 |
| S5 — Chị Linh, kế toán/finance manager chuỗi | E (gồm SME phân phối) | Không tách riêng; B hoặc luồng chủ đạo | P5 |

Tất cả là proto-personas, không phải người được phỏng vấn. Không sử dụng tuổi, số đơn/ngày, doanh thu hay tỷ lệ thanh toán minh họa của R1 như dữ liệu thị trường.

### S1 — Cô Lan: chủ quán cơm truyền thống

**User = Paying customer:** chủ quán; người thân có thể hỗ trợ công nghệ.  
**JTBD:** thu tiền nhanh, biết thu–chi thực tế, đủ tiền nhập nguyên liệu và chuẩn bị hồ sơ theo quy định mà không gián đoạn bán hàng.

| Current journey | Problem / consequence | Competitor & gap |
|---|---|---|
| Mua nguyên liệu ở chợ → trả tiền → giữ toa giấy | Thiếu chứng từ, khó ghi nhận chi phí và giá vốn | MISA, Sổ Thu Chi, POS; thiếu chứng từ gốc là structural gap, AI không tạo được chứng từ hợp lệ thay thế |
| Nhận món → tính tiền → tiền mặt/QR | Bận tay, có thể quên ghi hoặc kiểm tra tiền | MoMo Soundbox, VietQR, Sapo 6870, Tepy, FABiBox; xác nhận tiền chuẩn đã có giải pháp |
| Cuối ngày → đếm tiền, cộng sổ | Không thể dựng lại chính xác giao dịch chưa từng ghi nhận | Sổ giấy/POS; cần kiểm chứng động lực và ma sát duy trì ghi sổ |
| Cuối kỳ → sổ sách/hóa đơn/thuế | Lúng túng thao tác, chi phí hỗ trợ, lo sai | eTax, KiotViet, MISA, đại lý thuế; adoption/usability và structural gap |

**Evidence:** VCCI, phỏng vấn tiểu thương và chủ quán (R1:E14–15, R2:E10–12, R3:E05–07). **Unknown:** tỷ lệ quên ghi, tần suất thiếu chứng từ, willingness to pay. Pain có thật; AI suitability chưa rõ nếu dữ liệu không tồn tại.

### S2 — Chị Mai: shop online qua Facebook/Zalo

**User:** nhân viên chốt đơn/đối soát; **customer:** chủ shop.  
**JTBD:** xác định khách cam kết trả bao nhiêu, đã trả thật bao nhiêu và khoản nào còn phải thu mà không cần dò từng cuộc chat.

| Current journey | Problem / consequence | Competitor & gap |
|---|---|---|
| Tư vấn → chốt đơn → đổi giá/đặt cọc | Cam kết thay đổi, thông tin có thể nằm ngoài POS | Pancake, Sapo Social, chatbot AI; cần test mức hiểu thay đổi tự do |
| Gửi yêu cầu thanh toán → kiểm tiền | Sai/thiếu/dư tiền, chuyển hộ, thiếu mã; bill giả có thể dẫn tới giao nhầm | payOS, SePay, Casso, Pancake, MoMo; QR động/webhook giải quyết luồng chuẩn, không dùng ảnh bill làm chứng cứ tiền đã về |
| Giao hàng COD → nhận tiền theo phiên | COD, phí, điều chỉnh khác kỳ; tiền báo đã chuyển nhưng chưa nhận | Pancake, GHN, KiotViet có đối soát nhiều đợt và hướng dẫn tra soát; gap ở ngoại lệ còn mở |
| Đối chiếu công nợ → nhắc khách | Thanh toán nhiều đợt, đổi trả/cấn trừ nằm trong chat | Sổ Bán Hàng, MISA, FinanOne; cần test công nợ có ngữ cảnh thay đổi |

**Evidence:** R1:E19, E25, E28; R2:E16–18, E26, E28; R3:E11–12, E17. COD có quy trình công khai mô tả bước cần tra soát thủ công; mức độ phổ biến của công nợ từ chat vẫn chưa đo.

### S3 — Anh Nam: chủ quán/cửa hàng độc lập có POS

**User:** thu ngân, quản lý ca, kế toán; **customer:** chủ cửa hàng.  
**JTBD:** đóng ca với số liệu đáng tin, hiểu khoản lệch và kiểm soát lợi nhuận khi không trực tiếp đứng quầy.

| Current journey | Problem / consequence | Competitor & gap |
|---|---|---|
| Nhập hàng → cập nhật giá vốn | Phiếu giấy/ảnh Zalo thiếu hoặc nhập chậm | iPOS, MISA CukCuk, KiotViet; tính năng có, cần đo ma sát nhập liệu |
| Nhận đơn tại quầy/food app → thanh toán | Sửa/hủy bill, khác thời điểm ghi nhận, offline | POS có phân quyền/audit log; vấn đề có thể do cấu hình hoặc quy trình |
| Chốt ca → giải trình lệch quỹ | Biết lệch bao nhiêu nhưng có thể phải hỏi người trực hoặc tìm phiếu | KiotViet lưu số lệch và ghi chú; cần biết ca nào không tự giải quyết được |
| Đối soát food app → hóa đơn → báo cáo | Phí, hoàn tiền, chứng từ không khớp; khó hiểu lãi thực | iPOS Accounting, MISA, Sapo; cần test ngoại lệ quyết toán và hóa đơn |

**Evidence:** R1:E21–23, E26; R2:E13–15; R3:E06, E10, E18. R2 dẫn ví dụ cụ thể về hóa đơn thanh toán offline không ghi vào ca hiện tại theo tài liệu F&B; không suy ra gian lận chỉ từ chênh lệch.

### S4 — Chị Vy: merchant Shopee/TikTok Shop

**User:** vận hành sàn, kho, kế toán; **customer:** chủ shop.  
**JTBD:** biết lãi thực sau mọi chi phí, nhận đủ khoản quyết toán và quyết định có nên theo đuổi ca hoàn/tranh chấp.

| Current journey | Problem / consequence | Competitor & gap |
|---|---|---|
| Định giá → sale/affiliate/ads | Phí thay đổi, voucher cộng dồn, có thể bán dưới mức lợi nhuận kỳ vọng | Seller Center, Sapo, Excel; kiểm tra khả năng mô phỏng trước quyết định, phép tính không cần AI |
| Đóng gói → giao → nhận hàng hoàn | Hàng thực nhận khác mô tả; bằng chứng thiếu hoặc khó truy xuất | BigSeller ghi hình theo mã/bước quét; khoảng trống có thể là hiểu giá trị chứng minh của clip |
| Đánh giá → khiếu nại | Chọn lý do, chứng cứ, thời hạn; cân nhắc chi phí xử lý so với tiền thu hồi | Shopee/TikTok có luồng kháng nghị; chưa rõ công cụ giúp đánh giá hồ sơ đủ căn cứ đến đâu |
| Quyết toán → rút tiền → nhập hàng | GMV khác tiền thực nhận, phí/điều chỉnh khác kỳ | Sapo, BigSeller, TikTok Finance; tra phí thường đã có, cần kiểm chứng ngoại lệ và working capital |

**Evidence:** R1:E08, E18, E23, E25; R2:E19–24; R3:E04, E08, E13–14. Tranh chấp có thể hợp lệ từ cả hai phía; mục tiêu không phải tối đa hóa tỷ lệ từ chối hoàn tiền.

### S5 — Chị Linh: kế toán thanh toán chuỗi; anh Đức: chủ/approver

**User:** kế toán, thu mua, quản lý chi nhánh; **customer/approver:** chủ hoặc ban giám đốc.  
**JTBD:** biết khoản phải trả đúng, chứng từ đầy đủ và tài khoản thụ hưởng đã xác minh trước khi duyệt chi.

| Current journey | Problem / consequence | Competitor & gap |
|---|---|---|
| Đặt hàng → nhận nhiều đợt tại chi nhánh | Phiếu giao giấy, ảnh và thỏa thuận nằm rời rạc | POS/ERP, MISA; cần kiểm chứng chi phí nhập dữ liệu và ghép mã hàng |
| Gom hồ sơ → đối chiếu PO–GRN–Invoice | Hàng giao thiếu/trả lại, hóa đơn gộp khác tên; nguy cơ trả dư | MISA, iPOS, Sapo, FinanOne; kiểm tra năng lực 3-way matching đa định dạng |
| Xác minh thụ hưởng → trình duyệt chi | Thay đổi STK hoặc chứng từ mâu thuẫn; approver thiếu ngữ cảnh | Maker-checker, SIMO, ngân hàng, Trustmi/nsKnox; gap nội địa là giả thuyết, cần test FinanOne/MISA và quy trình xác minh độc lập |
| Tổng hợp chi nhánh → đóng sổ | Lệch quỹ, tồn kho, công nợ | iPOS Accounting, MISA AMIS, ERP; phân biệt thiếu công cụ và kỷ luật vận hành |

**Evidence:** R1:E20, E22, E27–30; R3:E15, E17. R1 dẫn case quốc tế liên quan giao thương Việt Nam về thay đổi tài khoản thụ hưởng; không chứng minh tần suất tại SME nội địa. R2 không nghiên cứu nhóm này riêng, nên chưa có đồng thuận ba báo cáo về mức độ pain.

---

## 3. Cross-Persona Problem Map

Mức độ **liên quan theo workflow**, không phải severity/frequency đã đo. H = liên quan cao; M = trung bình; L = thấp; ? = thiếu dữ liệu.

| Problem family | S1 | S2 | S3 | S4 | S5 | Common root cause / giới hạn |
|---|---|---|---|---|---|---|
| Ghi nhận thu–chi từ đầu | H | M | M | L | M | S1 thiếu bản ghi; nhóm khác có dữ liệu nhưng phân tán |
| Xác nhận và thu đủ tiền | M | H | M | L | M | Thiếu định danh hoặc xác nhận; luồng chuẩn đã được phục vụ |
| Điều tra khoản tiền lệch | ? | H | H | H | H | Đơn/chứng từ/tiền ở nhiều nguồn; nguyên nhân khác theo từng luồng |
| Công nợ nhiều đợt | M | H | M | M | H | Cam kết, giao hàng, trả hàng, thanh toán nhiều lần |
| Chứng từ đầu vào và thuế | H | M | H | M | M | Không có chứng từ khác với có chứng từ nhưng khó xử lý |
| Quyết định lợi nhuận/dòng tiền | M | M | H | H | H | Thiếu góc nhìn trước quyết định, chưa rõ công cụ hiện tại đáp ứng đến đâu |
| Khiếu nại hàng hoàn | L | ? | M (food app) | H | ? | Cơ chế và chứng cứ phụ thuộc từng nền tảng |
| Xác minh trước duyệt chi | L | ? | M | ? | H | Phân quyền, hồ sơ nhà cung cấp và thay đổi thụ hưởng |

**Common job mạnh nhất:** giải thích và xử lý một ngoại lệ tài chính khi dữ liệu hiện tại không đủ để đóng vụ việc. Common workflow: phát hiện → xác định kỳ vọng → thu thập bằng chứng → giải thích nguyên nhân → xác định người/hành động tiếp theo → xác nhận đã xử lý.

Không nên mở rộng ngay thành một super-app. Thiếu bản ghi tiền mặt ở S1 không thể giải quyết bằng cùng cách đối chiếu với COD của S2 hay hồ sơ thanh toán nhà cung cấp của S5.

---

## 4. Cross-check: Ba agent đồng ý và bất đồng ở đâu?

| Chủ đề | R1 | R2 | R3 | Kết luận tổng hợp |
|---|---|---|---|---|
| Giao dịch chuẩn | Đã có QR/webhook/POS | Có hướng dẫn cụ thể về QR, COD, báo cáo ca | Nhiều đối thủ, kể cả AI | Đồng thuận mạnh về capability; chưa đo adoption |
| Financial exceptions | Ưu tiên common problem, nhất là chat/công nợ | Ưu tiên thứ 2: truy nguyên COD còn lệch | Ưu tiên chung, cảnh báo FinanOne/MISA | Đáng kiểm chứng, cần thu hẹp loại ngoại lệ |
| Merchant dispute | Phí/đơn hoàn là cơ hội | Ưu tiên số 1: quyết định có khiếu nại | Có tiềm năng nhưng không ưu tiên riêng tranh chấp hàng hóa | Đủ căn cứ về workflow; chưa biết economics và fintech fit cần nhấn mạnh |
| Supplier verification & 3-way matching | Ưu tiên số 1 | Không nghiên cứu riêng | Có nhóm chuỗi, nhấn mạnh kiểm soát và đối soát; không kết luận gap | Phát hiện khác biệt từ R1, cần kiểm chứng riêng; không coi hai việc là cùng một pain đã xác thực |
| Profitability trước quyết định | Phí/voucher gây margin leakage | Báo cáo phí đã có, chưa chứng minh unmet need | Ưu tiên P3, quan tâm định giá/ads trước khi chi | Đáng nghiên cứu, nhưng AI phải vượt calculator |
| Thuế và chứng từ | Why Now mạnh, đề xuất voice/photo ledger | Pain có bằng chứng, thiếu dấu vết hạn chế AI | Chứng từ đầu vào là pain mạnh; voice POS đã có đối thủ | Vấn đề tồn tại, cơ hội sản phẩm độc lập chưa rõ |
| Working capital / tín dụng | Không phải trọng tâm shortlist | Có độ trễ COD/settlement; chưa chứng minh thiếu vốn | Cơ hội dự báo và chuẩn bị hồ sơ vay | Chưa đủ dữ liệu xác định root cause |

### 5 insights đáng giữ

1. **Cashless ≠ digitized.** Nhận tiền QR dễ hơn thay đổi toàn bộ thói quen ghi chép. Phải tìm adoption gap, không mặc định thiếu phần mềm.
2. **Data gap khác reasoning gap.** AI có thể hiểu ảnh/chat/chứng từ đang tồn tại, nhưng không thể phục hồi chắc chắn giao dịch chưa ghi hoặc hợp thức hóa chứng từ thiếu.
3. **Detection ≠ resolution.** Công cụ hiện tại có thể báo số lệch; người dùng vẫn có thể cần biết nguyên nhân, bên giữ tiền, hồ sơ cần gửi và việc nào nên làm tiếp. Tài liệu GHN/KiotViet hỗ trợ giả thuyết này.
4. **Financial context nằm ngoài hệ thống tài chính.** Đổi giá, cấn trừ, phiếu giao và yêu cầu thanh toán có thể nằm trong chat hoặc ảnh giấy. Đây là giả thuyết chung có giá trị AI, nhưng FinanOne/MISA/SePay đã tiến vào phạm vi tương tự.
5. **Safe delegation có thể là giá trị khác biệt của workspace.** Nhân viên chuẩn bị hồ sơ, chủ/approver cần quyết định có căn cứ. Hấp dẫn với S2/S5, nhưng chưa có dữ liệu tần suất hỏi lại, thời gian duyệt và willingness to pay.

### Những claim không nên đưa thẳng vào pitch

- R1 sử dụng tỷ lệ 80% giao dịch chuẩn/20% ngoại lệ và dự kiến tiết kiệm 50–80% thời gian ở một số insight: không có benchmark thực tế trong ba báo cáo; chỉ là giả định/target.
- Các mức thất thoát 2–5%, 3–10% và các con số tiền mất, thời gian xử lý trong persona R1 không có mẫu đại diện đủ để coi là thống kê ngành.
- Thay đổi số lượng gian hàng theo Q3 không đồng nghĩa với xu hướng cả năm: R2 ghi nhận 9T/2026 tăng 16,74% nhưng riêng Q3 giảm 2,47% cùng kỳ.
- Không gọi một workflow là “genuinely underserved” chỉ vì chưa thấy đối thủ công bố tính năng. Cần thử tài khoản thực, xem cách merchant sử dụng và phản chứng.

---
## 5. Problem Space Shortlist — Review & Selection

Tiêu chí MoMo Tech Contest: giá trị fintech, AI là thành phần cốt lõi, khả năng xây dựng sản phẩm hoạt động thật, sự khác biệt và tác động. Không tính tổng điểm tùy ý khi chưa có dữ liệu severity/frequency. Thứ tự dưới đây là đề xuất tổng hợp để **kiểm chứng**, dựa trên evidence, khả năng tiếp cận người dùng và tính khả thi trong hackathon.

| ID | Problem space | Primary persona | Pain evidence | Fintech fit | AI suitability | Competition / feasibility |
|---|---|---|---|---|---|---|
| O1 | Truy nguyên ngoại lệ thanh toán/COD và công nợ từ chat | S2 | Trung bình; COD có quy trình tra soát công khai | Rất cao | Cao khi cần hiểu cam kết và chứng từ tự do; thấp với ghép mã chuẩn | Cao: Pancake, payOS, SePay, GHN, KiotViet, FinanOne. Có thể test với file/chat ẩn danh |
| O2 | Đối chiếu chứng từ phải trả và xác minh chỉ dẫn thanh toán NCC | S5 | Trung bình–thấp đối với tần suất và gap nội địa; có case fraud và quy trình nghiệp vụ | Rất cao | Cao với ảnh/chat/phiếu giao; phép tính và kiểm STK dùng rules | MISA, FinanOne, ERP, Trustmi/nsKnox. Khả thi qua bộ hồ sơ; khó tiếp cận dữ liệu thật |
| O3 | Quyết định theo đuổi khiếu nại hàng hoàn và khoản bồi hoàn | S4, sau đó S3 | Trung bình; quy trình, yêu cầu bằng chứng và case công khai | Cao nếu tập trung hoàn tiền/bồi hoàn, không chỉ logistics | Cao nếu cần hiểu hình ảnh, chính sách và lý do khiếu nại | Seller Center, BigSeller, Sapo; có thể dùng hồ sơ ẩn danh, không phụ thuộc API sàn |
| O4 | Ra quyết định giá bán, voucher/ads khi biên lợi nhuận biến động | S4 | Trung bình–khá về áp lực chi phí; chưa rõ khoảng trống quyết định | Cao | Trung bình; phép tính là deterministic, AI cần giải thích ngữ cảnh | Sapo, BigSeller, Seller Center, Excel; dễ demo, cần chứng minh khác biệt |
| O5 | Hoàn thiện chứng từ chi phí và hồ sơ tài chính trước kỳ kê khai | S1, S3 | Khá mạnh về pain; chưa rõ phần AI có thể tác động | Cao | Trung bình nếu có dữ liệu; thấp nếu chứng từ gốc không tồn tại | MISA, KiotViet, eTax, Sapo, Ting IQ; rủi ro pháp lý và adoption cao |
| O6 | Quyết định sử dụng vốn khi tiền chưa về hoặc nghĩa vụ sắp đến hạn | S2, S4, S3 | Thấp–trung bình; có độ trễ nhưng chưa chứng minh pain do thiếu forecast | Rất cao | Trung bình; cần dữ liệu và giải thích bất định | FinanOne, MISA AMIS, ngân hàng; chưa xác minh WTP và dữ liệu |

### O1 — Payment/COD exception & conversational receivables

**Problem statement giả thuyết:** Khi khoản thanh toán hoặc tiền thu hộ không khớp kỳ vọng, nhân viên shop phải truy lại cam kết với khách, trạng thái đơn, phiên COD và sao kê để xác định số tiền còn phải thu và bên cần xử lý.

**Hai nhánh không nên gộp ngay:** (a) chuyển khoản/công nợ nhiều đợt từ chat; (b) COD đã đối soát nhưng tiền chưa về. Nhánh (b) có evidence quy trình tốt hơn; nhánh (a) có tiềm năng AI hiểu ngữ cảnh cao hơn.

**Ví dụ minh họa:** Khách đặt cọc, đổi đơn, được giảm giá rồi nhờ người thân chuyển tiền; hoặc hãng báo đã chuyển COD nhưng shop không thấy ghi có. Chưa xác định một khoản tiền chỉ dựa vào ảnh biên lai.

**Test:** Xin 10–20 ca gần nhất đã bị công cụ hiện tại báo lệch; đo số ca thực sự thiếu tiền, số phút/ca và số lần phải liên hệ người khác. Chạy lại Pancake/SePay/FinanOne với cùng ca nếu có quyền.

**Go:** Có nhiều ca không giải quyết được bằng QR/đối soát chuẩn, phải đọc hội thoại hoặc chứng từ để ra quyết định. **No-go:** Hầu hết ca hết ngay khi cấu hình QR động hoặc sử dụng tính năng có sẵn.

### O2 — Supplier payment verification & 3-way matching

**Problem statement giả thuyết:** Khi chuẩn bị thanh toán nhà cung cấp, kế toán cần đối chiếu thỏa thuận mua hàng, số lượng thực nhận và hóa đơn, đồng thời xác minh người thụ hưởng trước khi trình duyệt chi; chứng từ phân tán có thể làm tăng công sức và nguy cơ chi sai.

**Hai nhánh cần kiểm chứng riêng:** (a) accounts payable / 3-way matching: PO (đơn đặt), GRN (phiếu nhận), invoice; (b) pre-payment fraud: xác minh thay đổi tài khoản thụ hưởng. Hai nhánh có thể cùng workflow nhưng khác tần suất, risk và đối thủ.

**Ví dụ minh họa:** Nhà cung cấp giao hàng nhiều đợt, có hàng trả lại, gửi hóa đơn gộp và yêu cầu thanh toán. Thông tin tài khoản mới khác hồ sơ đã xác minh. Người duyệt cần căn cứ và xác nhận độc lập qua kênh liên hệ đã lưu, không coi AI là cơ quan xác thực tài khoản.

**Test:** Phỏng vấn 3–5 kế toán/chủ chuỗi; yêu cầu walkthrough hồ sơ thanh toán thật đã ẩn danh. Đo số tài liệu, số vòng hỏi lại, phút/phiếu, số ngoại lệ và mức tiền ảnh hưởng. Kiểm tra trực tiếp MISA/FinanOne và quy trình ngân hàng.

**Go:** Có workload đối chiếu lặp lại, dữ liệu đa định dạng, người duyệt thiếu bằng chứng; không chỉ một rủi ro fraud hiếm. **No-go:** ERP/AP hiện tại xử lý đầy đủ hoặc đội không tiếp cận được dữ liệu kiểm thử có căn cứ.

### O3 — Merchant dispute decision & evidence readiness

**Problem statement giả thuyết:** Khi nhận hàng hoàn có tranh chấp, người vận hành phải quyết định có kháng nghị hay không và chuẩn bị bằng chứng phù hợp trong thời hạn; việc đánh giá chất lượng bằng chứng và giá trị thu hồi có thể còn tốn công sau khi đã có công cụ ghi hình.

**Ví dụ minh họa:** Shop đã có video đóng gói, nhưng chưa biết video có chứng minh được tình trạng hàng liên quan đến lý do hoàn hay không. Một đơn giá trị thấp có thể không đáng chi phí truy tìm hồ sơ; đơn khác cần xử lý gấp.

**Test:** 3–5 shop đã dùng BigSeller/Seller Center; xem ca khiếu nại thành công, thất bại và bỏ cuộc. Đo phút xử lý, tiền có thể thu hồi, lý do thiếu bằng chứng và khoản đã thu thực tế; đối chiếu cả quyền lợi hợp lệ của người mua.

**Go:** Nhiều case cần reasoning ngoài truy xuất video và báo cáo, có kết quả thực tế để so sánh. **No-go:** Công cụ hiện hữu xử lý đủ nhanh, case hiếm hoặc chi phí xử lý lớn hơn giá trị thu hồi. Không cam kết AI có thể xác định gian lận hoặc tỷ lệ thắng chỉ từ ảnh/video.

### Đối thủ phải kiểm tra trước khi chọn problem

| Competitor | Đã được báo cáo có | Câu hỏi phải test |
|---|---|---|
| Pancake POS | Chat → order → payment; QR theo đơn, đối soát COD nhiều đợt | Xử lý giao dịch sai định danh, cấn trừ/đổi giá trong chat và COD ngoài luồng đến đâu? |
| FinanOne | AI đối soát, công nợ, nhắc nợ, dự báo, kiểm soát chi | Có xử lý bằng chứng chat/ảnh/phiếu giao và quy trình xác minh thụ hưởng không? |
| MISA AMIS / meInvoice | Kế toán, hóa đơn, rà soát dòng tiền HKD, phân loại đặt cọc | Có đối chiếu giao hàng nhiều đợt và chứng từ phi cấu trúc đủ tốt không? |
| SePay / payOS / Casso | Dữ liệu ngân hàng, QR, webhook và payment link; R1 ghi nhận SePay Agents | Phần việc nào vẫn cần con người sau khi tự động khớp? |
| GHN / KiotViet | Tra phiên COD, báo lệch, tra soát và liên hệ hỗ trợ | Người bán còn mất bao nhiêu công để đóng một khoản chưa về? |
| BigSeller / Sapo / Seller Center | Đối soát sàn, phí, đơn hoàn, ghi hình tại kho (BigSeller) | Có đánh giá căn cứ kháng nghị và chi phí theo đuổi không? |
| Trustmi / nsKnox / ngân hàng | Kiểm soát thanh toán B2B, xác minh thụ hưởng, cảnh báo rủi ro | Có phù hợp SME Việt Nam, Zalo và chứng từ phi cấu trúc? |
| Sapo 6870 / Tepy / FABiBox / Ting IQ | Ghi nhận tự nhiên, POS/AI trợ lý (tùy sản phẩm) | Rào cản sử dụng thực tế còn nằm ở đâu? |

Năng lực trên là thông tin được các báo cáo ghi nhận từ tài liệu công khai, không phải kết quả thử nghiệm trực tiếp. Đặc biệt không bỏ sót FinanOne và MISA khi đánh giá O1/O2.

### Deprioritize lúc này

- Loa báo chuyển khoản, QR động, xác nhận thanh toán đúng mã đơn, cộng COD chuẩn.
- POS nhập liệu bằng giọng nói, dashboard doanh thu và chatbot hỏi đáp thuế chung chung.
- Generic AI reconciliation, generic nhắc nợ hoặc cash flow forecasting không có một workflow đặc thù.
- AI giúp tăng tỷ lệ từ chối hoàn tiền mà không đánh giá tính hợp lệ; tự động chi tiền/hoàn tiền không có quyền và xác minh đáng tin cậy.

### Decision gate trước Solution Discovery

Để chọn một problem, cả đội cần cùng trả lời bằng bằng chứng:

- [ ] Một target persona rõ và tiếp cận được; user, customer, approver tách bạch.
- [ ] Có ít nhất vài ca thật với dữ liệu đã ẩn danh và tổng số giao dịch làm mẫu số; số ca đề xuất chỉ phục vụ qualitative discovery, không đại diện thị trường.
- [ ] Đo được công sức, tiền ảnh hưởng thực tế và tần suất; phân biệt mất tiền với tiền về chậm.
- [ ] Có bằng chứng công cụ hiện tại đã được dùng đúng mà vẫn còn phần việc đáng kể.
- [ ] Chỉ ra AI làm tốt hơn checklist/rules ở tác vụ nào, có thể đánh giá đúng/sai.
- [ ] Có dữ liệu hợp lệ, quyền sử dụng và cách demo sản phẩm online hoạt động thật.
- [ ] Có outcome metric và guardrails; ví dụ phút/ca, ngày treo tiền, số khoản hợp lệ thu hồi, tỷ lệ xác nhận nhầm, nhắc nợ nhầm hoặc kết luận thiếu căn cứ.

**3 câu hỏi phỏng vấn chung:**

1. Trong 30–90 ngày gần nhất, cho em xem lần gần nhất anh/chị gặp khoản tiền hoặc chứng từ không khớp; từ đầu đến cuối đã xử lý thế nào?
2. Sau khi dùng các phần mềm hiện có, bước nào vẫn cần làm thủ công, hỏi người khác hoặc tìm thêm chứng từ? Mất bao nhiêu thời gian, tiền và có bao nhiêu trường hợp tương tự?
3. Nếu không xử lý bước đó, hậu quả là gì? Ai chịu trách nhiệm, ai có quyền quyết định và ai sẽ trả phí để giải quyết?

**Thứ tự hành động đề xuất:** kiểm chứng O1 và O2 song song nếu có người dùng phù hợp; lấy O3 làm đối chứng có workflow rõ; chỉ chọn sau khi có ca thật. Nếu khó tiếp cận kế toán chuỗi, chuyển O2 xuống sau O3. Không lấy số agent đồng ý làm tiêu chí duy nhất.

---

## 6. Evidence Library — Nguồn ưu tiên đọc lại

Các đường dẫn dưới đây được giữ từ báo cáo gốc, chưa được kiểm tra lại trong lượt tổng hợp. Xem repository đầy đủ trong R1/R2 và báo cáo R3 để tìm đúng evidence ID, thời điểm và hạn chế.

| Topic | Nguồn trực tiếp | Evidence ID |
|---|---|---|
| Market baseline | [Tổng điều tra kinh tế 2026](https://www.nso.gov.vn/tong-dieu-tra-kinh-te-nam-2026/) · [Số doanh nghiệp](https://www.vietnamplus.vn/ca-nuoc-co-859048-doanh-nghiep-dang-hoat-dong-san-xuat-kinh-doanh-post1123945.vnp) | R2:E02, R3:E02 |
| Market baseline | [VCCI – sức khỏe HKD](https://vcci.com.vn/news/suc-khoe-ho-kinh-doanh-suy-giam-phan-lon-chi-lai-mong-hoac-hoa-von) · [HKD do thuế quản lý](https://thoibaotaichinhvietnam.vn/uu-dai-thue-tao-cu-hich-dua-ho-kinh-doanh-len-doanh-nghiep-207393-207393.html) | R3:E01, R1:E04 |
| E-commerce | [Metric Q3/2026](https://metric.vn/blog/metric-bao-cao-toan-canh-thi-truong-san-ban-le-truc-tuyen-quy-iii-2026-du-bao-quy-iv-2026) | R1:E08, R2:E04 |
| F&B | [iPOS 6T/2026](https://ipos.vn/ipos-vn-va-nestle-professional-cong-bo-bao-cao-thi-truong-kinh-doanh-am-thuc-tai-viet-nam-6-thang-dau-nam-2026/) | R1:E09 |
| Tax | [NĐ 141/2026](https://xaydungchinhsach.chinhphu.vn/toan-van-nghi-dinh-so-141-2026-nd-cp-nang-nguong-doanh-thu-khong-phai-chiu-thue-len-1-ty-dong-119260504154326455.htm) · [NĐ 254/2026](https://vanban.chinhphu.vn/?docid=218689&orggroupid=2&pageid=27160) | R2:E08–09, R3:E09 |
| Tax & adoption pain | [VCCI survey qua Thanh Niên](https://thanhnien.vn/ho-kinh-doanh-nom-nop-lo-bi-phat-ve-thue-185260516110714681.htm) · [Phóng sự tiểu thương](https://plo.vn/ho-kinh-doanh-tieu-thuong-van-dang-cho-huong-dan-cu-the-tu-co-quan-thue-post892278.amp) · [Chứng từ nguyên liệu](https://dantri.com.vn/kinh-doanh/con-ga-qua-trung-bo-rau-ngoai-cho-kho-lay-hoa-don-go-cach-nao-20260830171956500.htm) | R3:E06–07, R2:E11 |
| Payment & COD | [Pancake duyệt đơn](https://docs.pancake.biz/pos/st-f4/st-p2/st-s5?lang=vi) · [Đối soát COD](https://docs.pancake.biz/pos/st-f8/st-p1?lang=vi) · [GHN chưa nhận COD](https://ghn.vn/blogs/tien-thu-ho-cod/toi-chua-nhan-duoc-tien-thu-ho-cod-ma-ghn-da-chuyen-khoan) · [KiotViet giao vận](https://www.kiotviet.vn/huong-dan-su-dung-kiotviet/retail-giao-van/quan-ly-doi-tac-giao-hang/) | R2:E16–18, E26 |
| AI finance competitors | [FinanOne](https://finan.one/san-pham) · [MISA rà soát dòng tiền](https://amis.misa.vn/296915/amis-ke-toan-hkd-ra-soat-dong-tien-minh-bach-so-lieu-an-tam-ke-khai/) · [SePay Agents](https://sepay.vn/agents) | R3:E17–18, R1:E28 |
| Supplier fraud | [Case thay đổi tài khoản thụ hưởng](https://harris-sliwoski.com/blog/the-bank-account-switch-scam-what-to-do-before-and-after-it-happens-to-you/) · [Trustmi](https://www.trustmi.ai/) · [nsKnox](https://nsknox.net/) | R1:E28, E30 |
| Marketplace dispute | [TikTok Shop chính sách](https://seller-vn.tiktok.com/university/essay?knowledge_id=1766935302801169&lang=vi-VN) · [Shopee Help](https://help.shopee.vn/portal/4/article/77250) · [BigSeller video](https://help.bigseller.com/vi/detailPage/how-to-record-video-during-packing-and-shipping.9313) · [Case tranh chấp áo dài](https://znews.vn/co-gai-bi-chu-shop-boc-phot-mua-ao-dai-mac-chup-anh-roi-hoan-hang-post1618176.html) | R2:E20–22 |
| Marketplace fees | [Áp lực phí sàn](https://tuoitre.vn/ne-phi-san-nguoi-ban-dung-chieu-keo-khach-ve-kenh-rieng-100261007130950788.htm) · [TikTok Finance](https://seller-vn.tiktok.com/university/essay?default_language=en&knowledge_id=2824323762210561) · [Sapo chi phí sàn](https://www.sapo.vn/cap-nhat-tinh-nang/toi-uu-quan-quan-ly-chi-phi-san) | R1:E18, R2:E19, R3:E14 |
| Competition | [Thể lệ MoMo Tech Contest 2026](https://techday.momo.vn/assets/docs/the-le-cuoc-thi.pdf) | R1:E01, R2:E01 |

**Giới hạn bản tổng hợp:** Chưa xác minh lại các URL, số liệu và quy định; không có phỏng vấn riêng, dữ liệu giao dịch hay test tài khoản đối thủ. Phạm vi, ngưỡng phân nhóm và thứ tự ưu tiên là quyết định tổng hợp của mình, chưa phải quyết định của cả đội. Các file gốc vẫn là nguồn chi tiết để audit claim. Không suy ra một sản phẩm chắc chắn có thị trường hoặc AI chắc chắn hiệu quả.

**Review conclusion:** Chọn một công việc tài chính có hậu quả rõ, xảy ra đủ thường xuyên và vẫn cần con người xử lý sau khi đã dùng công cụ hiện tại. Khi xác thực được công việc ấy, mới chuyển sang Solution Space và Impact–Effort Matrix.
