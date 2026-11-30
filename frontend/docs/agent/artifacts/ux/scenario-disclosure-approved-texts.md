---
generated-by: pa-skills:review-ui-texts
created_by: pa-skills:review-ui-texts
model: claude-opus[1m]
date: 2026-11-30T05:39Z
revision: 1
team_id: 'NOT_PROVIDED'
feature_id: 'NOT_PROVIDED'
revision-history:
  - rev: 1
    date: 2026-11-30T05:39Z
    by: pa-skills:review-ui-texts
    model: claude-opus[1m]
---

# Approved UX Texts — Scenario Disclosure and Launch

Based on ST-03 in docs/05_frontend.md (frontend-sot.md remains absent) and the accepted interactive virtual-caller scenario. Pipeline technical stages are expressed in plain Vietnamese. The mock explicitly states that audio assets and real analysis are unavailable, that script excerpts are prepared, and that launch only creates metadata. Run access expires within thirty minutes; the in-memory metadata may be evicted or lost at restart. No microphone capture or evaluated verdict is claimed. Reviewed using built-in UX guidance because the guideline connector is unavailable. All text is compliant and included unchanged.

| Key                                         | Approved text                                                                                                                                           | Review    |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| disclosure.title                            | Trước khi bắt đầu                                                                                                                                       | Compliant |
| disclosure.fixtureTitle                     | Lời thoại mẫu                                                                                                                                           | Compliant |
| disclosure.caller                           | Người gọi ảo                                                                                                                                            | Compliant |
| disclosure.participant                      | Bạn trả lời bằng mic                                                                                                                                    | Compliant |
| disclosure.interaction                      | Người gọi ảo nói từng lượt. Bạn trả lời bằng mic trong cùng tình huống khi phần trải nghiệm được triển khai.                                            | Compliant |
| disclosure.excerptNotice                    | Trích đoạn lời thoại minh họa, không phải bản ghi cuộc gọi hay kết quả phân tích.                                                                       | Compliant |
| disclosure.audioUnavailable                 | Chưa có tệp âm thanh để nghe thử. Bản này chỉ hiển thị lời thoại mẫu.                                                                                   | Compliant |
| disclosure.duration                         | Thời lượng mẫu dự kiến                                                                                                                                  | Compliant |
| disclosure.capabilities                     | Năng lực được kiểm tra                                                                                                                                  | Compliant |
| disclosure.pipelineTitle                    | Cách hội thoại sẽ được xử lý                                                                                                                            | Compliant |
| disclosure.pipelineLabel                    | Các bước xử lý hội thoại                                                                                                                                | Compliant |
| disclosure.pipeline.audio_ingestion         | Âm thanh tình huống                                                                                                                                     | Compliant |
| disclosure.pipeline.speech_to_text          | Chuyển lời nói thành chữ                                                                                                                                | Compliant |
| disclosure.pipeline.semantic_analysis       | Hiểu ngữ cảnh hội thoại                                                                                                                                 | Compliant |
| disclosure.pipeline.evidence_validation     | Kiểm tra bằng chứng                                                                                                                                     | Compliant |
| disclosure.pipeline.policy_evaluation       | Áp dụng chính sách cảnh báo                                                                                                                             | Compliant |
| disclosure.pipeline.ui                      | Hiển thị trên màn hình                                                                                                                                  | Compliant |
| disclosure.audioNotReady                    | Tệp âm thanh chưa có                                                                                                                                    | Compliant |
| disclosure.notRunning                       | Không chạy trong bản mô phỏng                                                                                                                           | Compliant |
| disclosure.realUi                           | Giao diện thật, dữ liệu mô phỏng                                                                                                                        | Compliant |
| disclosure.modeTitle                        | Bạn đang thử điều gì?                                                                                                                                   | Compliant |
| disclosure.simulationNotice                 | Bản này chỉ mô phỏng giao diện. Không chuyển lời nói thành chữ, không chạy AI, không kiểm tra bằng chứng hoặc áp dụng chính sách cảnh báo.              | Compliant |
| disclosure.preparedContent                  | Lời thoại tình huống được chuẩn bị trước. Chưa có kết quả đánh giá hay kết luận về cuộc gọi.                                                            | Compliant |
| disclosure.dataTitle                        | Thông tin được sử dụng                                                                                                                                  | Compliant |
| disclosure.dataNotice                       | Khi bắt đầu, lượt thử chỉ chứa tình huống bạn chọn và thông tin khởi tạo. Chưa có âm thanh, lời trả lời qua mic hoặc hội thoại được thu thập.           | Compliant |
| disclosure.retentionTitle                   | Lưu giữ thông tin lượt thử                                                                                                                              | Compliant |
| disclosure.retention                        | Thông tin khởi tạo được lưu tạm. Lượt thử chỉ có thể mở trong tối đa 30 phút và có thể mất khi hệ thống khởi động lại. Không thu âm hoặc lưu hội thoại. | Compliant |
| disclosure.limitationTitle                  | Giới hạn của trải nghiệm                                                                                                                                | Compliant |
| disclosure.limitation                       | Phần phát lời thoại và trả lời bằng mic chưa được triển khai. Việc tạo lượt thử không đồng nghĩa với bắt đầu phân tích hoặc xác nhận cuộc gọi an toàn.  | Compliant |
| disclosure.start                            | Bắt đầu chạy tình huống                                                                                                                                 | Compliant |
| disclosure.starting                         | Đang tạo lượt thử…                                                                                                                                      | Compliant |
| disclosure.back                             | Quay lại Phòng thử                                                                                                                                      | Compliant |
| disclosure.launchFailed                     | Không thể tạo lượt thử. Vui lòng thử lại.                                                                                                               | Compliant |
| disclosure.retry                            | Thử tạo lượt thử lại                                                                                                                                    | Compliant |
| disclosure.launchUnavailable                | Tình huống hiện không khả dụng. Vui lòng chọn tình huống khác.                                                                                          | Compliant |
| disclosure.workspaceTitle                   | Không gian trải nghiệm                                                                                                                                  | Compliant |
| disclosure.runCreated                       | Lượt thử mô phỏng đã được tạo                                                                                                                           | Compliant |
| disclosure.runNotStarted                    | Chưa bắt đầu phân tích                                                                                                                                  | Compliant |
| disclosure.workspaceNotice                  | Khu vực trải nghiệm sẽ được hoàn thiện ở bước tiếp theo. Chưa phát lời thoại, thu âm qua mic hoặc hiển thị kết quả AI.                                  | Compliant |
| disclosure.runUnavailable                   | Không thể mở lượt thử                                                                                                                                   | Compliant |
| disclosure.runUnavailableDescription        | Lượt thử không tồn tại, đã hết hạn hoặc không thuộc tình huống này. Bạn có thể quay lại để tạo lượt thử mới.                                            | Compliant |
| disclosure.backToDisclosure                 | Quay lại tình huống                                                                                                                                     | Compliant |
| disclosure.excerpts.police-impersonation.0  | Chúng tôi cần xác minh tài khoản của bạn.                                                                                                               | Compliant |
| disclosure.excerpts.police-impersonation.1  | Bạn không được nói với ai về cuộc gọi này.                                                                                                              | Compliant |
| disclosure.excerpts.police-impersonation.2  | Hãy chuyển tiền ngay để hoàn tất xác minh.                                                                                                              | Compliant |
| disclosure.excerpts.family-emergency.0      | Người thân của bạn đang cần cấp cứu.                                                                                                                    | Compliant |
| disclosure.excerpts.family-emergency.1      | Bạn hãy chuyển tiền ngay để chúng tôi hỗ trợ.                                                                                                           | Compliant |
| disclosure.excerpts.scholarship-fee.0       | Bạn đã được chọn cho chương trình học bổng.                                                                                                             | Compliant |
| disclosure.excerpts.scholarship-fee.1       | Bạn cần đóng phí trước hôm nay để giữ suất.                                                                                                             | Compliant |
| disclosure.excerpts.otp-negation.0          | Bạn không được chia sẻ mã OTP với bất kỳ ai.                                                                                                            | Compliant |
| disclosure.excerpts.otp-negation.1          | Hãy tự liên hệ ngân hàng qua kênh chính thức nếu cần xác minh.                                                                                          | Compliant |
| disclosure.excerpts.reported-scam.0         | Hôm qua tôi nhận được một cuộc gọi tự xưng là công an.                                                                                                  | Compliant |
| disclosure.excerpts.reported-scam.1         | Họ yêu cầu chuyển tiền, nhưng tôi đã kết thúc cuộc gọi.                                                                                                 | Compliant |
| disclosure.excerpts.speaker-correction.0    | Bạn cần cung cấp mã xác minh.                                                                                                                           | Compliant |
| disclosure.excerpts.speaker-correction.1    | Tôi đính chính: không cung cấp mã cho tôi, bạn tự nhập trong ứng dụng chính thức.                                                                       | Compliant |
| disclosure.excerpts.insufficient-evidence.0 | Việc này khá gấp, bạn có thể nghe tôi giải thích không?                                                                                                 | Compliant |
| disclosure.excerpts.insufficient-evidence.1 | Chúng ta chưa trao đổi về việc chuyển tiền hay cung cấp thông tin.                                                                                      | Compliant |
| disclosure.excerpts.ai-degraded.0           | Chúng ta đang trao đổi về yêu cầu xác minh tài khoản.                                                                                                   | Compliant |
| disclosure.excerpts.ai-degraded.1           | Tôi sẽ giải thích thêm yêu cầu này.                                                                                                                     | Compliant |
| disclosure.loading                          | Đang tải trải nghiệm…                                                                                                                                   | Compliant |
