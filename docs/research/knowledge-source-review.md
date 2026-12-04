# Stage 1 — Đối chiếu nguồn kiến thức

## User approval and current data preparation — 2026-12-03

The repository user explicitly approved all nine knowledge cards and nine verification routes in this conversation. The registry records that role-based approver and date against each record version. No personal approver name was inferred.

S07, S09 and S15 were checked again through public HTTPS and their supporting quotations/source versions refreshed. K05 now relies on the verified republications, preserving S08's HTTP 403 as a separate source limitation. K06's statement and logo/seal warning are supported by S15; its scholarship-cost caveat is the user-approved limitation. D_MOET returned HTTP 200. D_ICD still returned HTTP 403 and now uses an approved self-lookup fallback with the original official URL retained as a reference.

The historical comparison below records the earlier pending-approval state. Current publication still validates source lifecycle, quote/version matches and scope.

Ngày đối chiếu 03/12/2026. Registry được cập nhật thành `1.0.1-source-reviewed-seed`. Bản chuẩn frontend và bản đóng gói backend chứa cùng dữ liệu. Việc đối chiếu dùng các trang HTTPS công khai và trích dẫn nguyên văn.

## Kết quả kiểm tra nguồn

14/15 trang nguồn được truy cập và đọc. S08 trả HTTP 403 khi kiểm tra bằng curl. Cổng Bộ GD&ĐT hết thời gian chờ, cổng ICD trả HTTP 403. Các lỗi truy cập được ghi riêng trong provenance.

- S01 và S02 hỗ trợ khuyến cáo về yêu cầu chuyển tiền phục vụ điều tra, chứng minh vô tội và tự cô lập. [Bộ Công an](https://www.bocongan.gov.vn/bai-viet/canh-bao-thu-doan-lua-dao-bat-coc-online-nham-vao-nguoi-tre-1793524412)
- S03 và S04 là cảnh báo cấp cứu giả mạo năm 2023. Phạm vi giới hạn quy trình của một bệnh viện và các số liên hệ lịch sử. [Bệnh viện Nhi Trung ương](https://benhviennhitrunguong.gov.vn/canh-bao-tro-lua-phu-huynh-con-dang-cap-cuu-phai-chuyen-tien-ngay.html)
- S05 và S06 hỗ trợ cảnh báo giả tài khoản, số hiển thị và giọng nói. Nhận định quá rộng trong S05 về mọi cuộc gọi ngân hàng được loại khỏi phạm vi sử dụng. [Công an tỉnh An Giang](https://congan.angiang.gov.vn/canh-giac-thu-doan-chiem-quyen-zalo-dung-ai-gia-mao-nguoi-quen-de-lua-dao)
- S07, S08 và S09 dẫn cùng cảnh báo giáo dục, được gắn nhóm provenance `BGDDT-2733-2025`. S07 và S09 truy cập được. S09 xác nhận Công văn 2733/BGDĐT-HTQT ngày 30/5/2025. [Đại học Thủ Dầu Một](https://cece.tdmu.edu.vn/danh-muc/tin-tuc-tdmu/thong-bao-canh-bao-lua-dao-trong-cac-chuong-trinh-trao-doi-sinh-vien-quoc-te-va-du-hoc)
- S10, S11, S14 và S15 hỗ trợ khuyến cáo về ứng tiền, phí chưa xác minh, bảo mật và xử lý nghi ngờ đã chuyển tiền hoặc lộ thông tin. [Bộ Công an](https://www.bocongan.gov.vn/bai-viet/kip-thoi-ngan-chan-nguoi-dan-chuyen-hon-100-trieu-dong-cho-doi-tuong-lua-dao-1792405693)
- S12 và S13 hỗ trợ hướng dẫn bảo mật và trợ giúp trong phạm vi dịch vụ MoMo. [MoMo](https://www.momo.vn/hoi-dap/nhan-biet-dau-hieu-lua-dao-nhu-the-nao)

Registry lưu ngày đối chiếu, URL yêu cầu và URL cuối, kết quả HTTP, SHA-256 của nội dung đã đọc, phạm vi và trích dẫn hỗ trợ. Những ngày xuất bản chưa xác nhận trong seed vẫn có ghi chú chưa xác nhận. Chi tiết từng nguồn nằm trong [registry](../../frontend/docs/04_vietnam_scam_knowledge_base.json).

## Khoảng trống duyệt

| Fact | Đối chiếu nội dung | Nội dung còn cần duyệt |
| --- | --- | --- |
| K01 | Có trích dẫn S01 | Phạm vi khuyến cáo và duyệt phát hành |
| K02 | Có trích dẫn S02 | Phạm vi các yêu cầu bảo mật và tự cô lập |
| K03 | Có trích dẫn S04 | Hỗ trợ cấp cứu thật, phạm vi bệnh viện và liên hệ lịch sử |
| K04 | Có trích dẫn S06 | Hạn chế xác minh danh tính và suy luận về deepfake |
| K05 | Đối chiếu một phần qua S07, S09 | Trang ICD và khả năng truy cập hai cổng giáo dục |
| K06 | Đối chiếu một phần qua S15 | Nguồn hiện tại chưa xác nhận riêng phạm vi chi phí của học bổng toàn phần |
| K07 | Có trích dẫn S10 | Phạm vi nhiệm vụ online và ứng tiền |
| K08 | Có trích dẫn S12 | Phạm vi dịch vụ MoMo |
| K09 | Có trích dẫn S14, nguồn bổ trợ S11, S13 | Kênh hỗ trợ và quyền quyết định của người dùng |

Cả 9 facts giữ `REVIEW_BEFORE_PRODUCTION` và `publication_review.status = PENDING`. Cả 9 routes giữ `review_before_release = true` và trạng thái duyệt phát hành pending. Lần đối chiếu này ghi nhận hỗ trợ tài liệu và các khoảng trống duyệt phát hành.

D_POLICE và D_MOMO truy cập được, còn chờ duyệt directory. D_MOET và D_ICD cần kiểm tra lại truy cập. D_TRUSTED, D_SCHOOL, D_HOSPITAL, D_EMPLOYER và D_PROVIDER dùng liên hệ do người dùng tự chọn, với URL null. Các số điện thoại xuất hiện trong bài nguồn được loại khỏi dữ liệu routes.

## Điều kiện trình bày

Card được trình bày khi policy chọn fact, lifecycle active, nội dung được nguồn hỗ trợ và bản duyệt phát hành khớp phiên bản. Provenance của nguồn phải phù hợp với trích dẫn. Route có điều kiện duyệt tương ứng và kiểm tra liên kết cho cổng thông tin.

Contract thể hiện riêng pending, missing, stale, withdrawn và unverified. Kiến thức không đầy đủ hoặc không hợp lệ chuyển sang unavailable. Các kiểm thử so sánh risk level, reason codes, intervention và lời khuyên chung giữa các trạng thái kiến thức.

UI thể hiện trạng thái chờ duyệt cho các seeds liên quan. Fixture kiểm thử có duyệt được dùng để xác nhận trình bày cards, nguồn, routes và việc tách chúng khỏi bằng chứng cuộc gọi.
