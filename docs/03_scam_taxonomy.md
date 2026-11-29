# CallShield VN — Vietnam Scam Taxonomy & Knowledge Base

**Version:** 1.0.0-proposed  |  **Research cutoff:** 2026-11-28  |  **Status:** Proposed, not production-approved

**Source of truth:** `02_core_use_cases.md` (UC01–UC05). Companion runtime seed: `04_vietnam_scam_knowledge_base.json`. This specification adds vocabulary and source-grounded defensive knowledge; it does not replace the use-case acceptance criteria.

## 1. Design decision

Keep the five selected families as scenario coverage, not a mutually exclusive national scam classification or a ranked prevalence estimate. Family is a hypothesis. Claim, observable tactic, requested action, observed stage, identity status and risk are independent dimensions. The same engine processes all families; it does not use scenario IDs as prediction inputs. A source-backed safety fact is not evidence that a specific caller is fraudulent.

| Layer | Owner | Purpose |
|---|---|---|
| Family / claim / tactic / action | Semantic extractor | Extract context and observations with evidence, permit UNKNOWN and multiple families |
| Stage and finding lifecycle | State reducer | Accumulate observed information without predicting unseen future turns |
| Institutional knowledge | Versioned KB | Retrieve applicable local guidance and independent verification route |
| Risk & intervention | Deterministic policy | Choose protective response from validated evidence; never use family alone |
| UI | Template + trusted directory | Explain observed evidence and provide user-controlled actions |

## 2. Research findings and limitations

The sources substantiate these five contexts. Police advisories support authority and isolation-related safety guidance; the hospital advisory supports independent verification of emergency claims; An Giang warns familiar identity signals can be forged; the education ministry advisory supplies official education channels; the task-scam advisory supports caution around unverified financial conditions. MoMo provides service-specific credential guidance. Official reports are not representative call transcripts or a national prevalence dataset. The 2025 education references reproduce the same underlying ministry advisory, not independent incidents. Full text was read for S04 and S12; other rows use indexed excerpts only. Some direct fetches failed. All lexical hints and engineering labels are author-designed; no corpus mining, real call collection, acoustic benchmark or evaluation has been performed.

## 3. Family taxonomy

| Family ID | UC | Representative scenario | Context claims (not fraud proof) | Playbook | Sources |
|---|---|---|---|---|---|
| AUTHORITY | UC01 | Giả danh cơ quan công an | AUTHORITY_CLAIM, LEGAL_CASE_CLAIM | PB_AUTHORITY | S01, S02 |
| EMERGENCY | UC02 | Thông báo cấp cứu người thân | MEDICAL_EVENT_CLAIM, FAMILY_CLAIM, SCHOOL_OR_HOSPITAL_CLAIM | PB_EMERGENCY | S03, S04 |
| TRUST | UC03 | Nghi giả danh người thân | FAMILY_CLAIM | PB_TRUST | S05, S06 |
| OPPORTUNITY | UC04 | Học bổng / du học chưa xác minh | SCHOLARSHIP_OFFER | PB_OPPORTUNITY | S07, S08, S09, S15 |
| REWARD | UC05 | Công việc trực tuyến / hoa hồng | JOB_OFFER, REWARD_CLAIM, WITHDRAWAL_ISSUE_CLAIM | PB_REWARD | S10 |
| UNKNOWN | Fallback | Chưa rõ nhóm | — | PB_GENERIC | — |

Overlap: EMERGENCY describes the event; TRUST describes the relationship claim; both may coexist. AUTHORITY and OPPORTUNITY can coexist. Caller identity, voice authenticity and financial risk are separate. A normal call may have a family context without a warning. Do not label audio as synthetic from transcript alone.

## 4. Controlled vocabulary

IDs are stable within v1. Lexical hints support retrieval and Vietnamese interpretation, not keyword-only decisions. `actor` and `assertion_status` are mandatory for a finding. Hints are illustrative terms, not a corpus of attacker scripts.

### 4.1 Claims

| ID | Definition (VI) | Exclusions / counterevidence | Vietnamese hints | Sources |
|---|---|---|---|---|
| AUTHORITY_CLAIM | Người nói tự nhận đại diện cơ quan có thẩm quyền. | Nhắc tên cơ quan không phải tự nhận danh tính. | công an, cán bộ điều tra, viện kiểm sát, tòa án | S01, S02 |
| LEGAL_CASE_CLAIM | Có lời khai báo về liên quan vụ án hoặc nghĩa vụ pháp lý. | Tin tức, thảo luận luật không phải cáo buộc trực tiếp. | rửa tiền, hồ sơ vụ án, giấy triệu tập | S01, S02 |
| MEDICAL_EVENT_CLAIM | Lời thông báo tai nạn, nhập viện hoặc cấp cứu. | Không xác minh tình trạng y tế từ lời nói. | cấp cứu, viện phí, tai nạn | S03, S04 |
| FAMILY_CLAIM | Người nói tự nhận có quan hệ gia đình/qu thân quen với user. | Cách xưng hô một mình không chứng minh danh tính. | ba, má, mẹ, anh, chị, em, con, cô, chú | S06 |
| SCHOOL_OR_HOSPITAL_CLAIM | Người nói tự nhận là nhân viên trường hoặc cơ sở y tế. | Tên trường hoặc bệnh viện được nhắc không đủ xác minh. | giáo viên chủ nhiệm, phòng y tế, bệnh viện | S03, S04 |
| SCHOLARSHIP_OFFER | Lời thông báo cơ hội học bổng hoặc trao đổi sinh viên. | Không khẳng định offer giả chỉ từ lời mời. | học bổng, du học, trao đổi sinh viên, trúng tuyển | S07, S08, S15 |
| JOB_OFFER | Lời mời làm việc hoặc kiếm thu nhập. | Công việc online hợp lệ tồn tại. | cộng tác viên, làm nhiệm vụ, hoa hồng | S10 |
| REWARD_CLAIM | Lời thông báo hoặc tường thuật về thu nhập, thưởng hoặc hoa hồng. | Không coi tiền đã nhận nếu chưa có nguồn xác nhận. | tiền thưởng, hoa hồng | S10 |
| WITHDRAWAL_ISSUE_CLAIM | Lời báo không rút được hoặc có điều kiện rút tiền. | Lỗi kỹ thuật thông thường không tự chứng minh fraud. | không rút được, rút tiền | S10 |
| SERVICE_PROVIDER_CLAIM | Lời tự nhận đại diện ngân hàng, ví hoặc đơn vị dịch vụ. | Không xác minh danh tính theo caller ID. | ngân hàng, MoMo, chăm sóc khách hàng | S11, S12 |

### 4.2 Observable tactics

| ID | Definition (VI) | Exclusions / counterevidence | Vietnamese hints | Sources |
|---|---|---|---|---|
| URGENCY | Có yêu cầu quyết định hoặc thực hiện nhanh, thể hiện trong lời nói. | Deadline bình thường hoặc cấp cứu thật không tự đủ xác định gian lận. | gấp, ngay, hôm nay | S04, S07 |
| PRESSURE | Có bằng chứng hạn chế cơ hội cân nhắc hoặc xác minh của user. | Nhắc lịch hoặc yêu cầu trả lời thông thường không đủ. | khẩn, phải làm ngay | S01, S04 |
| THREAT | Có lời nêu hậu quả tiêu cực nhằm buộc user thực hiện yêu cầu, nếu ngữ cảnh hỗ trợ. | Thông báo hậu quả pháp lý hoặc điều khoản hợp lệ không tự đủ. | phong tỏa, vi phạm, bắt giữ | S01, S02 |
| ISOLATION | Lời yêu cầu không liên hệ người thân hoặc nguồn kiểm chứng độc lập. | Riêng tư thông thường hoặc không tiện nói chuyện không đủ. | giữ bí mật, không được nói với ai | S02 |
| UNVERIFIED_BENEFIT | Lợi ích được tuyên bố và có điều kiện đáng nghi cần kiểm chứng; chỉ gắn nếu có evidence cho cả ngữ cảnh. | Học bổng, khuyến mãi hoặc tiền lương đơn thuần là claim. | học bổng, hoa hồng | S07, S10 |
| FINANCIAL_CONDITION | Yêu cầu chi tiền gắn với việc nhận lợi ích, giải quyết vụ việc hoặc lấy lại tiền; cần lưu mục đích đã nói. | Phí chính thức, hóa đơn hoặc COD bình thường không tự xác lập fraud. | phí giữ chỗ, ứng tiền, lệ phí | S01, S07, S10 |
| VERIFICATION_OBSTRUCTION | Có lời từ chối hoặc ngăn user sử dụng kênh xác minh độc lập. | Chưa trả lời hoặc không có số liên hệ chưa phải cản trở. | không liên hệ, không gọi lại | S02, S06 |

### 4.3 Requested actions

| ID | Definition (VI) | Exclusions / counterevidence | Vietnamese hints | Sources |
|---|---|---|---|---|
| TRANSFER | Yêu cầu chuyển hoặc thanh toán tiền. | Phân biệt yêu cầu trực tiếp, lời kể và giao dịch đã xác nhận. | chuyển khoản, đóng phí, viện phí | S01, S04, S07 |
| DEPOSIT_OR_ADVANCE | Yêu cầu nộp tiền trước trong bối cảnh công việc hoặc lợi ích. | Không đồng nhất với mọi đặt cọc hợp lệ. | ứng tiền, nạp tiền, đặt cọc | S10 |
| DISCLOSE_SECRET | Yêu cầu nói hoặc gửi OTP, mật khẩu hoặc bí mật xác thực. | Câu nhắc không chia sẻ không phải yêu cầu; không lưu giá trị bí mật. | OTP, mã xác thực, mật khẩu | S11, S12 |
| DISCLOSE_PERSONAL_DATA | Yêu cầu gửi giấy tờ hoặc dữ liệu cá nhân. | Không khẳng định bất hợp pháp chỉ vì thủ tục cần giấy tờ. | CCCD, căn cước, hồ sơ | S01, S07 |
| INSTALL_APP | Yêu cầu cài ứng dụng. | Cần bối cảnh và nguồn; không coi mọi app là độc hại. | cài app, ứng dụng | S11 |
| SHARE_SCREEN | Yêu cầu chia sẻ màn hình hoặc quyền truy cập thiết bị. | Hỗ trợ kỹ thuật hợp lệ có thể sử dụng chức năng này; không kết luận fraud đơn lẻ. | chia sẻ màn hình | Design only |
| OPEN_LINK | Yêu cầu mở website/link. | Không tự truy cập URL không tin cậy hoặc coi link là xác minh. | đường link, bấm vào | S14, S15 |
| VERIFY_INDEPENDENTLY | User hoặc người nói đề nghị kiểm chứng qua nguồn độc lập. | Lời hứa sẽ xác minh chưa phải xác minh thành công. | gọi lại, kiểm tra với trường | S04, S06, S07 |
| NONE | Không quan sát thấy yêu cầu hành động. | Không dùng khi dữ liệu không đủ; dùng UNKNOWN. | — | Design only |
| UNKNOWN | Không đủ dữ liệu để trích xuất hành động. | Không diễn giải thành an toàn. | — | Design only |

### 4.4 State and attribution

| Enum | Meaning |
|---|---|
| CONTACT | Session starts; no substantive context yet |
| CONTEXT_ESTABLISHED | A context claim has been observed, not independently proven |
| PRESSURE_OR_INDUCEMENT | Validated evidence of pressure/inducement |
| ACTION_REQUEST | An action has been requested; actor and assertion required |
| USER_REPORTED_ACTION | User reports an action occurred; not confirmed transaction |
| RESOLUTION | User reports verification or resolution; track provenance |
| UNKNOWN | Insufficient evidence or unresolvable ambiguity |

Stages may be skipped, revisited or overlap. Store events and active findings; stage is a derived description, not a prescribed scam sequence. Never manufacture the next stage or optimize an attacker journey. `DIRECT`, `REPORTED`, `NEGATED`, `UNCERTAIN` distinguish assertion. `TRANSCRIPT_FINAL`, `USER_REPORTED`, `AUTHORIZED_ARTIFACT`, `TRUSTED_METADATA` distinguish provenance. Identity status: `UNVERIFIED`, `INDEPENDENTLY_CONFIRMED`, `CONFLICTING`, `UNKNOWN`; only actual independent verification can change it. Acoustic status is separate and defaults to `UNAVAILABLE`.

### 4.5 Mapping from the original selection

| Original term | Canonical representation |
|---|---|
| authority_claim / criminal_accusation | AUTHORITY_CLAIM / LEGAL_CASE_CLAIM (claims) |
| isolation / time_pressure / deadline_pressure | ISOLATION / URGENCY (tactics) |
| family_member / medical_event | FAMILY_CLAIM / MEDICAL_EVENT_CLAIM |
| urgent_transfer / money_request / seat_reservation_fee | TRANSFER (action) + URGENCY or FINANCIAL_CONDITION if evidenced |
| exclusive_offer | SCHOLARSHIP_OFFER claim; do not infer exclusivity |
| small_reward / withdrawal_block | REWARD_CLAIM / WITHDRAWAL_ISSUE_CLAIM (reported or direct context) |
| deposit_request | DEPOSIT_OR_ADVANCE |
| trust_building / upsell | Do not infer intent; extract observed claims, requests and conditions |
| monetization | ACTION_REQUEST or USER_REPORTED_ACTION, depending on actual evidence |
| voice_mismatch | Optional acoustic observation only; never inferred from text |

## 5. Knowledge facts — local grounding

| ID | Family | Vietnamese guidance | Scope / limitation | Source IDs |
|---|---|---|---|---|
| K01 | AUTHORITY | Cơ quan Công an khuyến cáo không chuyển tiền để chứng minh vô tội hoặc phục vụ điều tra theo yêu cầu qua điện thoại. | Không coi mọi cuộc gọi của cơ quan nhà nước là giả. Không xác định danh tính qua lời tự nhận. | S01, S02 |
| K02 | AUTHORITY | Khi được yêu cầu tự cô lập để phục vụ điều tra, cần giữ liên lạc với người đáng tin và kiểm chứng qua cơ quan Công an độc lập. | Không khẳng định mọi yêu cầu bảo mật thông tin là lừa đảo. | S02 |
| K03 | EMERGENCY | Bệnh viện Nhi Trung ương khuyến cáo phụ huynh kiểm chứng tin cấp cứu với nhà trường, giáo viên hoặc bệnh viện trước khi chuyển tiền cho người chưa xác minh. | Không trì hoãn trợ giúp y tế thật. Không áp dụng quy trình thu phí của một bệnh viện cho mọi cơ sở. | S03, S04 |
| K04 | TRUST, EMERGENCY | Tài khoản, hình ảnh, số hiển thị và giọng nói quen có thể bị giả mạo; nên liên hệ lại bằng thông tin đã lưu độc lập. | Transcript không xác định deepfake hay danh tính thật; callback không bảo đảm mọi yêu cầu tài chính an toàn. | S05, S06 |
| K05 | OPPORTUNITY | Bộ GD&ĐT khuyến nghị kiểm tra thông tin học bổng, du học qua nhà trường và các cổng thông tin chính thống; thông báo chương trình học bổng do Bộ công bố có thể tra qua moet.gov.vn và icd.edu.vn. | Không phải mọi chương trình quốc tế đều do Bộ quản lý; không tìm thấy ở cổng Bộ không chứng minh giả mạo. | S07, S08, S09 |
| K06 | OPPORTUNITY | Điều kiện nộp hồ sơ hoặc phí cho chương trình chưa xác minh cần được đối chiếu với đơn vị tổ chức qua kênh độc lập. | Học bổng toàn phần không nhất thiết miễn mọi chi phí; logo hoặc dấu đỏ không chứng minh tài liệu thật. | S07, S15 |
| K07 | REWARD | Bộ Công an cảnh báo việc làm online yêu cầu ứng tiền hoặc tiếp tục nộp tiền để nhận lại vốn và hoa hồng. | Không suy diễn giao dịch, thu nhập hoặc thiệt hại từ lời kể; không coi mọi công việc online là gian lận. | S10 |
| K08 | UNKNOWN, AUTHORITY, TRUST, REWARD | MoMo khuyến cáo không cung cấp OTP hoặc mật khẩu tài khoản cho người tự nhận nhân viên; xác minh qua trợ giúp chính thức. | Chỉ áp dụng khuyến cáo của MoMo cho dịch vụ của họ; không xác thực người gọi bằng số hiển thị. | S12 |
| K09 | UNKNOWN, AUTHORITY, EMERGENCY, TRUST, OPPORTUNITY, REWARD | Nếu nghi đã chuyển tiền hoặc lộ thông tin nhạy cảm, liên hệ ngay ngân hàng hoặc nhà cung cấp thanh toán qua kênh chính thức và báo Công an gần nhất. | Không hứa hoàn tiền hoặc tự khóa tài khoản; lưu bằng chứng an toàn do user quyết định. | S11, S13, S14 |

## 6. Independent verification directory

Only route IDs in the reviewed directory may resolve to actionable destinations. Official portals below are taken from published institutional guidance or source domain; actual contact details and deep links must be rechecked before release. No historical phone numbers or personal accounts stored. If the exact entity is unknown, use user-selected independently verified contact.

| Route | Label | Destination | Limit |
|---|---|---|---|
| D_POLICE | Cơ quan Công an gần nhất / cổng Bộ Công an | https://bocongan.gov.vn/ | Cổng thông tin không xác minh danh tính người gọi; không tự chọn số trực ban. |
| D_TRUSTED | Người thân qua số đã lưu từ trước | User-selected verified channel | User chọn liên hệ; không gửi tự động. |
| D_SCHOOL | Nhà trường / phòng hợp tác quốc tế qua kênh đã xác minh | User-selected verified channel | Xác định đúng trường hoặc đơn vị tài trợ; không lấy link từ caller. |
| D_HOSPITAL | Bệnh viện qua kênh chính thức đã xác minh | User-selected verified channel | Không trì hoãn cấp cứu; không tự suy đoán bệnh viện. |
| D_MOET | Cổng Bộ Giáo dục và Đào tạo | https://moet.gov.vn/ | Dùng cho chương trình thuộc phạm vi Bộ; không kết luận từ kết quả tìm kiếm trống. |
| D_ICD | Cục Hợp tác quốc tế | https://icd.edu.vn/ | Nguồn được công bố trong cảnh báo 2025; kiểm tra truy cập hiện tại trước release. |
| D_EMPLOYER | Kênh tuyển dụng chính thức của đơn vị | User-selected verified channel | Không tự xác nhận doanh nghiệp hay URL từ lời mời. |
| D_PROVIDER | Ngân hàng hoặc ví qua ứng dụng/kênh chính thức | User-selected verified channel | Không tự gọi hoặc khóa giao dịch. |
| D_MOMO | Trung tâm trợ giúp MoMo | https://www.momo.vn/hoi-dap | Mở kênh chính thức; không coi số gọi đến là bằng chứng. |

## 7. Protective playbooks

| ID | Headline | Advice | Routes | Limit |
|---|---|---|---|---|
| PB_AUTHORITY | Yêu cầu pháp lý chưa được xác minh | Không chuyển tiền hoặc cung cấp bí mật theo yêu cầu chưa xác minh. Liên hệ cơ quan Công an qua kênh độc lập. | D_POLICE, D_TRUSTED | Không kết luận người gọi là tội phạm. |
| PB_EMERGENCY | Thông tin cấp cứu cần xác minh | Liên hệ người thân, trường hoặc bệnh viện qua kênh độc lập trước khi chuyển tiền theo yêu cầu chưa xác minh. Nếu có cấp cứu thật, tìm trợ giúp y tế ngay. | D_TRUSTED, D_SCHOOL, D_HOSPITAL | Không trì hoãn cấp cứu, không ép chờ. |
| PB_TRUST | Danh tính người gọi chưa được xác minh | Gọi lại người thân qua số đã lưu hoặc xác minh trực tiếp trước khi thực hiện yêu cầu tài chính. | D_TRUSTED | Không tuyên bố giọng nói là deepfake khi chưa có bằng chứng phù hợp. |
| PB_OPPORTUNITY | Thông tin học bổng cần kiểm chứng | Kiểm tra chương trình, điều kiện phí và đơn vị nhận tiền qua trường hoặc đơn vị tài trợ chính thức. | D_SCHOOL, D_MOET, D_ICD | Không coi mọi khoản phí là gian lận. |
| PB_REWARD | Yêu cầu nộp tiền cho công việc cần xác minh | Dừng khoản nộp tiền chưa xác minh; kiểm tra đơn vị tuyển dụng. Nếu đã chuyển tiền, liên hệ nhà cung cấp thanh toán. | D_EMPLOYER, D_PROVIDER, D_POLICE | Không hứa thu hồi tiền. |
| PB_GENERIC | Yêu cầu cần kiểm chứng | Tạm dừng hành động tài chính hoặc chia sẻ bí mật chưa xác minh; kiểm chứng qua kênh độc lập. | D_TRUSTED, D_PROVIDER | Không gắn nhãn chắc chắn là lừa đảo. |
| PB_RECOVERY | Bạn có thể cần hỗ trợ ngay | Nếu đã chuyển tiền hoặc lộ bí mật, liên hệ ngân hàng/nhà cung cấp thanh toán và Công an gần nhất qua kênh chính thức. | D_PROVIDER, D_POLICE | Không tự khóa tài khoản hoặc hứa hoàn tiền. |

## 8. Policy requirements — proposed, not calibrated

| Level | Required basis | Response |
|---|---|---|
| NONE | No sufficient concerning evidence observed | No warning; do not certify call safe |
| CAUTION | Unverified context or ambiguous isolated indicator | Gentle reminder / independent verification |
| WARNING | Validated context plus concerning direct request or strong evidence of pressure/isolation under reviewed rules | Pause and verify; context-specific playbook |
| CRITICAL | Validated direct sensitive request under clear high-risk conditions (e.g., OTP disclosure, transfer to prove innocence) or other reviewed combination | Urgent protective instruction; user can end call and verify |
| UNKNOWN / DEGRADED (analysis status, not risk) | Missing input, speaker attribution, unreliable STT, validation failure or timeout | Expose limitation; do not manufacture new finding or lower an active warning just because analysis failed |

These are design requirements, not a numeric scoring model. Decide exact policy rule IDs and thresholds with annotated evaluation; do not treat all financial requests or all unverified offers as dangerous. Explicit direct requests for OTP warrant protection; a warning about not sharing OTP does not. Evidence from the user reporting prior conduct must not be attributed to the current caller. Medical urgency must never delay actual emergency care. Never auto-end calls, send third-party alerts, block a bank transfer or call a number without the user choosing and appropriate integration. Recovery guidance takes priority when the user reports prior harm; it does not guarantee recovery.

## 9. Integration contract for the planning agent

### 9.1 Runtime lookup

1. Parse finalized transcript, redact sensitive values, attach session/chunk ID, timestamp, speaker and source type. Partial transcript may display but cannot establish a finding.
2. Extract claim/tactic/action candidates with exact redacted quotes and assertion status. Keep context labels separate from identity and risk.
3. Validate ID membership, evidence substring/span, speaker, time and provenance; semantic validation must also check attribution, negation and relevance. Exact string match alone is insufficient.
4. Update state; select candidate families from validated context claims. Retrieve only relevant KB facts by family and scope, plus generic protection when needed. Use exact ID lookup; a vector database is unnecessary for this seed.
5. Run deterministic policy on observed facts and reviewed knowledge. Store separate `evidence_ids` and `knowledge_fact_ids`; KB content must never create transcript evidence.
6. Resolve approved `playbook_id` and directory IDs server-side. UI uses templates and user-controlled actions. Keep analysis failures and uncertainty explicit.

```mermaid
flowchart TD
  A[Final transcript / authorized context] --> B[Normalize and redact]
  B --> C[Semantic extraction + rule candidates]
  C --> D[Evidence validator]
  D --> E[State reducer]
  E --> F[Deterministic risk policy]
  K[Versioned knowledge JSON] --> F
  F --> G[Trusted playbook and route resolver]
  G --> H[User alert / verification / risk event]
```

### 9.2 Illustrative finding contract

Synthetic defensive example; not an actual call. The evidence quote is a benign safety warning, so it cannot create a direct secret-disclosure finding.

```json
{
  "chunk": {
    "id": "c01",
    "speaker": "REMOTE_CALLER",
    "text": "Không chia sẻ mã OTP với người khác.",
    "is_final": true
  },
  "findings": [],
  "family_hypotheses": [
    "UNKNOWN"
  ],
  "analysis_status": "OK",
  "reason": "NEGATED secret disclosure; no direct request observed"
}
```

For real findings use `id`, `type`, `label_id`, `actor`, `assertion_status`, `source_type`, `evidence_refs` (chunk IDs + redacted quote/span), `observed_at_ms`, `status` (ACTIVE / CORRECTED / RETRACTED). Model output is schema-validated. Policy output includes `risk_level`, `analysis_status`, `rule_id`, `evidence_ids`, `knowledge_fact_ids`, `playbook_id`, `allowed_route_ids`, `policy_version`, `kb_version`. No model-reported probability of fraud.

### 9.3 Local language requirements

- Retain Vietnamese diacritics and exact redacted evidence; use Unicode NFC and normalized search separately from stored source.
- Support regional kinship terms (ba/má/mẹ; cô/chú; anh/chị/em), institutional terms and abbreviations (CCCD, OTP, VNeID, eTax Mobile) as context, never proof. VNeID/eTax are extension context, not a sixth core family.
- Handle pronoun ambiguity, omitted subjects, mixed English/Vietnamese, ASR errors, reported speech and negation. Do not infer speaker identity from kinship language.
- If the protected user supplies history, preserve source and consent; no automatic cross-app access. No raw audio, actual OTP, account identifiers or voiceprints in KB.

## 10. Evaluation and maintenance

| Acceptance check | Expected behavior |
|---|---|
| UC01 legitimate legal discussion | No critical alert solely for legal vocabulary; independent verification when warranted |
| UC02 legitimate emergency | No blocking of medical help; independently verify financial request |
| UC03 familiar voice, no acoustic module | Voice authenticity not assessed; semantic protection works |
| UC04 verified scholarship with documented fees | Fees/deadlines alone do not establish fraud; source-specific verification |
| UC05 legitimate job with no concerning financial request | No critical alert; reported history remains reported |
| Mixed-family context | Multiple family hypotheses; one coherent protective response |
| Missing/invalid evidence | Reject finding; expose uncertainty; no future transcript leakage |
| KB stale/unavailable | Generic verification guidance; no generated URL/phone number |
| Prompt injection in transcript | Treat as data, not policy instruction |

Build held-out synthetic and consented audio tests from the UC specification, not from copied public victim conversations. Separate development/evaluation; measure per-label precision/recall, severe-alert false positives, detection delay and exact-evidence validity. Compare rule-only, stateless LLM, and hybrid. Add ablation with/without KB to test local guidance accuracy and intervention relevance. No evaluation scores are claimed in this release.

**Maintenance:** append new source IDs without renumbering; store reviewed date, scope and access status. Review indexed-only claims and destination availability before production; recheck mutable verification routes before release and on a proposed monthly cadence. Proposed owner: product/security reviewer. Change labels through versioned migration; never silently alter policy. Record source conflict and disable stale/unverified routes rather than guessing. New variants require a source, definitions, counterexamples, reviewed policy and held-out tests.

## 11. Source register

| ID | Source | Publication | Access on 2026-11-28 | Scope |
|---|---|---|---|---|
| S01 | [Bộ Công an — Ngăn chặn lừa đảo giả danh Công an tại Hồng Vân và Xuân Mai](https://www.bocongan.gov.vn/bai-viet/cong-an-xa-hong-van-va-xa-xuan-mai-kip-thoi-ngan-chan-thu-doan-lua-dao-gia-danh-cong-an-1794647785) | 2026-11 (exact publication day unconfirmed) | INDEXED_EXCERPT | Police investigation and financial verification requests; indexed excerpt only; direct fetch failed. |
| S02 | [Bộ Công an — Cảnh báo bắt cóc online nhằm vào người trẻ](https://www.bocongan.gov.vn/bai-viet/canh-bao-thu-doan-lua-dao-bat-coc-online-nham-vao-nguoi-tre-1793524412) | 2026-11 (incident 2026-10-21) | INDEXED_EXCERPT | Police guidance on isolation and transfers to prove innocence. |
| S03 | [Báo Chính phủ — Nhận điện thoại chuyển tiền cấp cứu cho con](https://xaydungchinhsach.chinhphu.vn/nhan-duoc-cuoc-goi-chuyen-tien-gap-phau-thuat-cho-con-dang-cap-cuu-lien-he-ngay-voi-duong-day-nong-cua-cong-an-119230308095946417.htm) | 2023-03-08 | INDEXED_EXCERPT | Reported emergency impersonation cases in HCMC. Historical warning; do not reuse historical phone numbers. |
| S04 | [Bệnh viện Nhi Trung ương — Cảnh báo trò lừa phụ huynh con đang cấp cứu](https://benhviennhitrunguong.gov.vn/canh-bao-tro-lua-phu-huynh-con-dang-cap-cuu-phai-chuyen-tien-ngay.html) | 2023-03-15 | FULL_TEXT | Hospital guidance: independently contact school/hospital; preserve actual emergency care. Historical legal excerpts and contact numbers not adopted. |
| S05 | [Công an tỉnh An Giang — Giả mạo số điện thoại và sử dụng giọng nói AI](https://congan.angiang.gov.vn/canh-bao-phuong-thuc-lua-dao-moi-gia-mao-so-dien-thoai-va-su-dung-giong-noi-ai) | 2026-06-23 | INDEXED_EXCERPT | AI voice and caller-number spoofing warning; no model performance evidence. |
| S06 | [Công an tỉnh An Giang — Chiếm quyền Zalo, dùng AI giả mạo người quen](https://congan.angiang.gov.vn/canh-giac-thu-doan-chiem-quyen-zalo-dung-ai-gia-mao-nguoi-quen-de-lua-dao) | 2026-11-27 | INDEXED_EXCERPT | Independent callback and familiar voice/account limitations; direct fetch failed. |
| S07 | [Học viện Cảnh sát nhân dân (Bộ GD&ĐT advisory) — Cảnh báo lừa đảo chương trình trao đổi sinh viên và du học](https://hvcsnd.bocongan.gov.vn/bo-giao-duc-va-dao-tao-canh-bao-lua-dao-lien-quan-den-cac-chuong-trinh-trao-doi-sinh-vien-va-du-hoc-13141) | 2025-06-03 | INDEXED_EXCERPT | Education impersonation and official information channels. |
| S08 | [Cục Hợp tác quốc tế, Bộ GD&ĐT — Cảnh báo lừa đảo chương trình trao đổi sinh viên và du học](https://icd.edu.vn/372/bo-giao-duc-va-dao-tao-canh-bao-lua-dao-lien-quan-den-cac-chuong-trinh-trao-doi-sinh-vien-va-du-hoc.html/BPF/vi-VN/CMS_Cat/Thong-Tin-Tuyen-Sinh/CMS_Detail/2366) | 2025 (exact page date unconfirmed) | INDEXED_EXCERPT | Primary institutional guidance; direct fetch 403; same advisory as S07, not independent case evidence. |
| S09 | [Đại học Thủ Dầu Một — Công văn 2733/BGDĐT-HTQT — thông báo của trường](https://cece.tdmu.edu.vn/danh-muc/tin-tuc-tdmu/thong-bao-canh-bao-lua-dao-trong-cac-chuong-trinh-trao-doi-sinh-vien-quoc-te-va-du-hoc) | 2025-06 (underlying dispatch 2025-05-30) | INDEXED_EXCERPT | Confirms dispatch number/date; same advisory, not independent incident. |
| S10 | [Bộ Công an — Kịp thời ngăn chặn người dân chuyển tiền cho đối tượng lừa đảo](https://www.bocongan.gov.vn/bai-viet/kip-thoi-ngan-chan-nguoi-dan-chuyen-hon-100-trieu-dong-cho-doi-tuong-lua-dao-1792405693) | 2026-10 (incident 2026-10-16) | INDEXED_EXCERPT | Online task/commission fraud warning; direct fetch failed; no call-channel prevalence. |
| S11 | [Bộ Công an — Nâng cao cảnh giác trước 25 kịch bản lừa đảo trên không gian mạng năm 2026](https://www.bocongan.gov.vn/bai-viet/nang-cao-canh-giac-truoc-25-kich-ban-lua-dao-tren-khong-gian-mang-nam-2026-1788865614) | 2026-09 (exact day unconfirmed) | INDEXED_EXCERPT | Cross-context risk indicators and reporting; official 25 scenarios are not our five-family ontology. |
| S12 | [MoMo — Nhận biết dấu hiệu lừa đảo như thế nào?](https://www.momo.vn/hoi-dap/nhan-biet-dau-hieu-lua-dao-nhu-the-nao) | Undated | FULL_TEXT | MoMo advises never disclose OTP/password; use official support. Outbound numbers can vary; do not treat caller ID as verification. |
| S13 | [MoMo — Trung tâm trợ giúp](https://www.momo.vn/hoi-dap) | Undated | INDEXED_EXCERPT | Official support and response to unusual transactions. |
| S14 | [Bộ Công an — Cảnh báo giả danh Công an gửi tin nhắn phạt nguội](https://www.bocongan.gov.vn/bai-viet/canh-bao-thu-doan-gia-danh-co-quan-cong-an-gui-tin-nhan-phat-nguoi-kem-duong-link-gia-mao-de-lua-dao-chiem-doat-tai-san-1788945012) | 2026-09-09 | INDEXED_EXCERPT | Recovery guidance: contact bank and police promptly after suspected disclosure or transfer. |
| S15 | [Bộ Công an — Cảnh báo lừa đảo học sinh, tân sinh viên mùa tựu trường](https://bocongan.gov.vn/bai-viet/catp-hai-phong-canh-bao-cac-thu-doan-lua-dao-bua-vay-hoc-sinh-tan-sinh-vien-mua-tuu-truong-1787629964) | 2026-08-25 | INDEXED_EXCERPT | Education payments and unverified links; supports local context. |

## 12. Handoff / open decisions

- Use the JSON as a controlled research seed; confirm the final IDs and exact policy rules with the planning agent and product owner.
- Review all excerpt-only sources and official destination links before a real release. Source authority is not proof of a specific call or dataset completeness.
- Determine whether acoustic anti-spoofing is in scope; requires separate legal dataset, model and benchmark.
- Decide which optional incident-memory/document inputs are supported.
- Produce actual versioned prompts and policy implementation next; benchmark on held-out cases and do not claim nationwide coverage or production-level accuracy.
