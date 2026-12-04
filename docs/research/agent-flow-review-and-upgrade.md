# CallShield VN: review luồng hội thoại và hướng nâng cấp protection agent

Current implementation update dated 2026-12-03. Protection orchestration now uses a typed LangGraph JavaScript workflow with separate extraction, validation, state reduction, deterministic policy and knowledge presentation nodes. The coordinator owns session state, deadlines, admission and cancellation, with revision and consent fences around graph transitions. Implementation details and focused regression commands are in the [backend workflow documentation](../../backend/README.md#protection-workflow).

The review below records the earlier 2026-12-02 snapshot. Its framework inventory and proposed upgrade sequence refer to that snapshot.

The enhanced MVP now includes bounded local curated investigation alongside fast protection. Typed graph nodes identify information gaps, choose the two read-only registry tools, retrieve eligible records and validate one source-grounded local synthesis. Investigation events, sources and actual tool traces reach the workspace and final report. The repository user approved all nine cards and nine routes on 2026-12-03; publication metadata now records that explicit approval. [Implementation and validation](../../backend/README.md#bounded-investigation)

## Current main-workflow review after approval

Reviewed against the MVP requirements in this document on 2026-12-03. The current main workflow meets the implementation scope after the data and evidence-context fixes below.

| Requirement | Current implementation and verification |
| --- | --- |
| Sections 3–4, semantic extraction and deterministic risk | The typed fast graph reuses the adapter, validator, authoritative reducer and policy. Existing deadline, admission, revision and cancellation tests cover the normal run entry points. |
| Sections 5–6, bounded investigation | The side graph selects useful curated knowledge/route lookups with one active physical job, two tool calls and one local grounded synthesis. Fast alerts are issued first. |
| Sections 5 and 7, evidence context | A read-only timeline view captures policy hypotheses, current supporting references, negated/retracted references, unresolved information and unverified caller identity from the same authoritative state. These fields and completed investigation timing reach the outer panel. |
| Sections 5 and 7, approved source data | All 9 cards and 9 routes have explicit user approval bound to their record versions. Quoted source checks, organization scope and confirming-source versions gate presentation. |
| Section 9, MVP knowledge and investigation acceptance | The real backend-to-frontend contract test verifies the MoMo-specific channel lookup alongside critical warnings, rejects obsolete results and preserves current-call evidence separately from external knowledge. |
| Section 9, later evaluation proof | Independent human-labelled dialogue accuracy and physical-audio warning latency require separately collected evaluation evidence. The current local regression results demonstrate implementation behavior. |

Data preparation refreshed S07, S09 and S15 through successful public HTTPS reads. K05 uses the verified republications of the same education advisory while S08 retains its recorded HTTP 403. S15 supports K06's fee-verification statement and logo/seal warning; the scholarship-cost caveat remains the user's approved safety limitation. The Ministry portal is reachable. The ICD route retains its official reference URL and recorded HTTP 403, and publishes an approved self-lookup fallback.

The timeline inspection is an internal read-only view used during input preparation. The two source-lookup tool handlers retain the two-call job limit. Local synthesis uses approved statements, quotations and scope limits. The current main-workflow focus uses the existing simulator and transport boundaries.

[Validation handoff](../reviews/enhanced-protection-mvp-handoff.md)

## 1. Kết luận để ra quyết định

**Snapshot:** working tree ngày 2026-12-02 trên HEAD `f2d6e2c`, branch `feat/agentic-protection-engine`; bao gồm các thay đổi ứng dụng chưa commit.

**Phạm vi:** Self-Test workspace là luồng chính; engine-test là công cụ chẩn đoán. Review source, dependency manifests và knowledge pipeline hiện có. Backend build và 42 backend tests, 30 frontend tests liên quan đã pass với mocked providers/local transport. Không gọi model, STT/TTS tính phí, chạy benchmark hay browser; các tests này không chứng nhận accuracy hoặc physical-audio latency.

1. **Luồng chính đã chuyển sang lời thoại sinh động:** caller nhận lịch sử hội thoại, gọi Gemini/Vertex, sinh câu trả lời và chuyển thành audio TTS. Không còn chỉ phát lần lượt các câu cố định trong nhánh này.
2. **Nhưng “caller agent” và “protection agent” là hai vai trò khác nhau.** Caller tạo tình huống thực hành; protector phân tích cuộc gọi và bảo vệ người dùng. Nâng cấp caller không tự động biến protector thành agent điều tra.
3. **Hiện chưa có agent orchestration framework trong runtime đã kiểm tra.** Backend dùng TypeScript tự viết orchestration, gọi REST Gemini/Vertex trực tiếp; không thấy LangGraph, ADK, LangChain, Mastra hay LiveKit Agents trong manifest/import runtime. SDK media/provider không đồng nghĩa agent framework.
4. **Protector không chỉ là prompt rồi gán tag.** Đã có findings có evidence, state qua nhiều lượt, revision/retraction, deadline scheduler, validator và deterministic policy. Đây là nền tốt nên giữ, không thay toàn bộ bằng một agent tự quyết mức nguy hiểm.
5. **Policy hiện tại đã phân loại tình huống và mức rủi ro.** RAG không phải classifier thay thế, cũng không cần thiết để áp dụng những rules đang có.
6. **Knowledge lookup hiện tại là thật, nhưng chưa phải retrieval-augmented LLM generation.** Facts được chọn sau khi tính risk; retrieved documents không đi vào prompt extractor. Cách gọi “RAG giả” dễ làm hiểu sai và không nên dùng.
7. **Hướng MVP nên chọn theo nhu cầu:** trước hết duyệt và trình bày nguồn từ knowledge lookup hiện có; chỉ thêm RAG/nhánh investigation có giới hạn nếu cần giải thích thích ứng hoặc tra cứu ngoài context hiện hành.
8. **Dữ liệu cần ưu tiên:** cả 9 facts và 9 verification routes hiện là `REVIEW_REQUIRED` trong runtime `strict_release`. Đây là việc riêng với policy rules, không có nghĩa engine chưa phân loại được.
9. **Điểm nhấn với ban giám khảo nên là hành vi quan sát được:** bằng chứng đúng ngữ cảnh, quyết định có rule/source rõ ràng, và nếu có investigator thì chỉ rõ vì sao chọn tool. Không phải số lượng “agent” trong sơ đồ.

### Câu chuyện sản phẩm đề xuất

> CallShield là một evidence-driven protection engine: nghe ngữ cảnh được phép xử lý, theo dõi những dấu hiệu đang hình thành, tra cứu nguồn đã duyệt khi cần, và đưa khuyến nghị có thể giải thích — không tự nhận biết chắc danh tính hay kết tội người gọi.

Self-Test là một môi trường thực hành để trình diễn engine này, không phải ranh giới sản phẩm lâu dài.

## 2. Hiện tại có những “agent” nào?

| Thành phần | Thực tế đang làm | Chưa nên gọi là |
|---|---|---|
| Caller simulator | Sinh lời thoại theo persona/scenario và lịch sử, sau đó TTS | Protection agent, bộ xác minh danh tính, hoặc agent tự chọn tool |
| Semantic extractor | Trích xuất claim/tactic/action, actor, assertion, support và evidence thành JSON | Cơ quan ra phán quyết cuối cùng |
| Coordinator + validator + reducer + policy | Quản lý deadline/state/revision, kiểm tra đầu ra và tính quyết định theo rules | Một LLM agent tự do |
| Knowledge selection | Metadata retrieval: chọn fact ACTIVE theo scenario, chọn playbook và route IDs | Retrieval-augmented LLM generation hoặc xác minh danh tính người gọi |

### Bằng chứng về framework và model

- [Backend dependencies](../../backend/package.json): Speech SDK, Google auth, WebSocket, Zod; orchestration ứng dụng tự viết.
- [Frontend dependencies](../../frontend/package.json): Next/React và các dependency ứng dụng, không phải agent runtime.
- [Caller implementation](../../backend/src/self-test/caller-agent.ts): REST `generateContent`, tự tạo prompt/history, timeout và fallback.
- [Caller session](../../backend/src/self-test/caller-session.ts): quản lý operation và playback lifecycle; đây vẫn là orchestration ứng dụng tự viết.
- [Production wiring](../../backend/src/main.ts#L37): cùng cấu hình model được truyền vào extractor và caller. Default của factory caller không chứng minh production đang dùng model khác, vì `main.ts` truyền `modelId` rõ ràng.

**Kết luận:** có conversational caller và stateful protection workflow tự viết; chưa có tool-using investigator hoặc agent framework trong luồng runtime đã đọc. Không dùng framework không phải lỗi thiết kế. Framework chỉ đáng thêm khi giúp quản lý state, nhánh, tool execution và quan sát tốt hơn.

## 3. Luồng hiện tại sau thay đổi hội thoại

### 3.1. Main Self-Test: caller sinh câu, người dùng trả lời bằng mic

[Workspace](../../frontend/src/components/self-test/self-test-workspace.tsx#L125) bật `interactiveAgent: true`. [Hook continuous](../../frontend/src/hooks/use-continuous-call.ts#L330) mở audio publisher, xin admission/start continuous, nhận conversation deadline, sau đó bật mic.

```mermaid
sequenceDiagram
    participant U as Người dùng / browser
    participant B as Self-Test backend
    participant O as CallerSession
    participant C as Caller LLM
    participant T as Google TTS
    participant E as Run engine
    participant S as Streaming STT
    Note over U,S: Mic tiếp tục gửi PCM trong phiên, kể cả lúc caller phát audio
    U->>B: Context: pending transcript và watermarks
    B-->>U: Snapshot transcript hiện hành
    U->>B: Generate với commandId + transcriptWatermark
    B->>O: Reserve operation
    O->>C: Scenario + history + turn number
    C-->>O: Text lời thoại mới
    O->>T: Synthesize toàn bộ text
    T-->>O: MP3 base64
    O-->>U: Generated turnId + text + audio
    U->>B: Play authorization
    U->>U: Decode MP3, audio.play()
    U->>B: Playback started
    U->>U: Audio kết thúc
    U->>B: Complete với audible flag
    B->>O: Complete turn
    O->>E: Ghi caller text nếu turn audible
    E-->>U: Observed transcript / watermark update
    U->>S: PCM lời người dùng
    S->>E: Transcript revisions / final
    U->>U: VAD hết lời hoặc manual continue
    U->>B: Chờ context không pending và user watermark phù hợp
    Note over U,E: Caller đọc snapshot qua watermark gate, protection phân tích theo cadence riêng
```

Đặc điểm kiến trúc:

- Persona được chọn bằng `scenarioId` trong [caller prompt registry](../../backend/src/self-test/caller-prompts.ts); caller nhận toàn bộ history mà run engine cung cấp, ghép speaker labels thành message text. Đây là hội thoại turn-based, không phải native full-duplex realtime audio model.
- [Caller endpoint](../../backend/src/server.ts#L521) sử dụng [CallerSession](../../backend/src/self-test/caller-session.ts) và [conversation contract](../../frontend/src/domain/self-test/conversation.ts). Phiên continuous có absolute deadline tối đa 180 giây, không bị giới hạn bằng số lượt caller cố định.
- [Server admission](../../backend/src/server.ts#L159) có gates riêng cho extractor, caller, TTS và playback. Các caps là theo resource class trong một server process.
- TTS trả toàn bộ MP3, rồi browser mới phát; đây không phải streaming TTS.
- Nhánh prerecorded/script vẫn tồn tại trong [hook](../../frontend/src/hooks/use-continuous-call.ts) và [scripts](../../backend/src/self-test/scripts.ts). Không nên mô tả toàn repo là đã bỏ script.
- `ai-degraded` là [fault injection chủ động vào extractor](../../backend/src/server.ts#L303), không phải tình huống model tự suy ra “AI đang lỗi”. Simulator có trạng thái lỗi/retry riêng với protection.

### 3.2. Protection: hai nguồn transcript, một workflow phân tích

```mermaid
flowchart TD
    A["Caller text sau audible playback completion"] --> C["Run transcript / versioned spans"]
    B["Mic người dùng → streaming STT"] --> C
    C --> D["Chuẩn hóa, redaction, speaker, revision"]
    D --> E["Cadence + per-session coordinator + extractor admission"]
    E --> F["Gemini compact extraction"]
    F --> G["Wire/schema + quote/span + attribution/polarity checks"]
    G --> H["Validated state, cập nhật hoặc retract findings"]
    H --> I["Deterministic policy"]
    I --> J["Events → cảnh báo / report trong phone"]
    I --> K["Playbook advice + fact/route metadata"]
    E --> L["Deadline / lỗi → degraded handling"]
```

Bằng chứng chính:

- [Streaming transcript](../../backend/src/self-test/run.ts#L225): speaker từ mic là `PROTECTED_USER`; revision thay thế transcript cũ. Span final hoặc stability từ `0.85` mới được đưa vào queue phân tích.
- [Caller ingestion](../../backend/src/self-test/run.ts#L419): caller text được ghi sau audible playback completion, gắn turn ID/timing và `audioState: "observed"`. Nguồn vẫn là text của simulator, không phải transcript nhận dạng lại từ audio remote.
- [Compact payload](../../backend/src/ai-core/extractor_v2_1_compact.ts#L141): gửi spans và prior ACTIVE findings; không gửi retrieved knowledge cards vào model.
- [Coordinator](../../backend/src/ai-core/deadline_scheduler.ts#L23): target decision path 2.000ms, trừ queue/coalesce và reserve; không phải cam kết toàn bộ speech-to-alert dưới 2 giây.
- [Validator](../../backend/src/ai-core/validator.ts): có mechanical evidence checks và heuristic polarity/attribution guards. Quote tồn tại không tự chứng minh diễn giải ngữ nghĩa đúng.
- [Policy](../../backend/src/ai-core/policy_engine.ts#L153): mức nguy hiểm cuối cùng được tính bằng code; fallback/ambiguous findings không được xem tương đương direct supported findings để tự thiết lập CRITICAL.

Điểm mạnh cần tái sử dụng: contract extractor thay được, bằng chứng gắn span, state có retraction, consent/epoch gates và policy có thể kiểm toán. Optional `scenarioHypotheses`, stage và uncertainties cũng đã có trong [extraction schema](../../backend/src/ai-core/extractor_v2_1_compact.ts); nâng cấp nên làm chúng hữu ích hơn, không tuyên bố “thêm reasoning từ số không”.

## 4. Policy hiện có khác gì retrieval, RAG và agent điều tra?

### 4.1. Có phân loại rồi: cần phân biệt ba loại đầu ra

| Đầu ra | Code hiện tại | Ý nghĩa |
|---|---|---|
| Claim/tactic/action findings | Extractor → validator → state | Những gì được nói/yêu cầu, bởi ai, trực tiếp hay phủ định/tường thuật, kèm evidence |
| Scenario labels và observed stage | `inferScenariosFromFindings`, `deriveObservedStage` | Nhóm ngữ cảnh SC01–SC05/UNKNOWN và diễn biến cuộc gọi |
| Risk level và intervention | `evaluateDeterministicPolicy` | INFO/CAUTION/WARNING/CRITICAL và NONE/REMIND/PAUSE_AND_VERIFY/END_AND_VERIFY hoặc recovery guidance |

[Scenario inference](../../backend/src/ai-core/policy_engine.ts#L69) được tính từ validated findings, không lấy thẳng nhãn persona của simulator làm verdict. [Policy](../../backend/src/ai-core/policy_engine.ts#L153) còn trả reason codes, evidence refs, reason text, uncertainty, advice, policy/KB versions.

Ví dụ rules đang tồn tại:

- Direct, supported remote request đọc authentication secret → CRITICAL.
- High-risk action kết hợp coercion → CRITICAL.
- Authority/legal claim kết hợp financial hoặc remote-control request → CRITICAL.
- Sensitive claim kết hợp nhiều coercive signals trước yêu cầu tiền → WARNING.
- Không có tổ hợp actionable phù hợp → INFO; outage không phải chứng nhận an toàn.

**Vì vậy câu trả lời là có:** engine đã phân loại tình huống và mức rủi ro dựa trên ngữ nghĩa + evidence + rules. Scenario/risk labels vẫn không phải chứng nhận danh tính hay phán quyết chắc chắn rằng người gọi là kẻ lừa đảo.

### 4.2. Knowledge pipeline hiện tại đi đâu?

```mermaid
flowchart LR
    A["Transcript + prior findings"] --> B["LLM extraction"]
    B --> C["Validated state"]
    C --> D["Policy rules → risk / intervention"]
    C --> E["Infer scenario / stage"]
    E --> F["Select playbook + ACTIVE facts"]
    F --> G["Advice + fact / route IDs trong core decision"]
    D --> H["Self-Test projection → phone"]
    G -->|"Reason/advice; không xuất fact/route objects"| H
    Note["Không có retrieved documents gửi ngược vào LLM"] -.-> B
```

Trace đã kiểm tra:

1. [Gemini request](../../backend/src/ai-core/gemini_adapter.ts#L125) dùng compact system prompt và payload spans/prior findings; không có retrieved fact cards hoặc tool results.
2. [Policy sau các risk rules](../../backend/src/ai-core/policy_engine.ts#L338) suy scenario/stage, chọn playbook rồi gọi `selectRelevantKnowledgeFacts`.
3. [Fact selector](../../backend/src/ai-core/kb_compiler.ts#L221) lọc `ACTIVE` và scenario membership, trả tối đa 4 facts. Đây là metadata retrieval, không phải semantic/vector search.
4. [Core decision](../../backend/src/ai-core/policy_engine.ts#L396) chứa `knowledgeFactIds`, `verificationRouteIds`, `recommendedActionVi`, reason và versions.
5. [Self-Test projection](../../backend/src/self-test/projection.ts#L76) hiện đưa reason/advice/rule codes và observation links ra UI; không chuyển các fact/route IDs thành cited knowledge cards hoặc verified-channel objects trong output này.

**Không nên gọi đây là “giả”.** Có knowledge-based policy và retrieval thật. Điểm chưa có là *retrieved knowledge → LLM generation có grounding*. Việc chọn facts cũng không phải thứ thiết lập các risk rules bên trên.

### 4.3. Cái đề xuất thực sự thêm gì?

| Capability | Hiện tại | Giá trị bổ sung nếu cần |
|---|---|---|
| Phân loại scenario/risk | Đã có | Không cần viết classifier khác hoặc giao final verdict cho LLM |
| Giải thích rule bằng quote | Đã có reason, evidence và rule codes | RAG không cần thiết chỉ để giải thích vì sao rule OTP được kích hoạt |
| Advice theo playbook | Đã có | Có thể duyệt/bổ sung nguồn và hiển thị nguồn bằng deterministic lookup, không gọi thêm LLM |
| Truy xuất kiến thức cụ thể | ACTIVE facts theo scenario | Query theo organization, ngữ cảnh và câu hỏi cụ thể thay vì chỉ family membership |
| Grounded explanation thích ứng | Chưa có retrieved-doc generation | LLM tổng hợp phần giải thích từ cards đã truy xuất, citation/scope được kiểm tra |
| Agent tự chọn tool | Chưa có tool-selection/execution loop trong protection | Chọn có cần tra cứu không, tool nào hữu ích, rồi dừng nếu thiếu nguồn hoặc hết budget |

Ví dụ minh họa: khi caller yêu cầu OTP, policy hiện tại đã đủ để cảnh báo. Một nhánh knowledge bổ sung có thể cung cấp chính sách bảo mật đã duyệt và kênh xác minh tương ứng với tổ chức liên quan. Phần này giải đáp **“nguồn nào hỗ trợ lời khuyên, kiểm chứng ở đâu?”**, không phải tìm một lời phán quyết khác về mức risk.

Retrieved source không xác nhận người đang nói là nhân viên tổ chức đó. Một scam family mới cũng không tự được hỗ trợ đầy đủ chỉ bằng thêm card: taxonomy, policy và evaluation phải được review riêng.

### 4.4. Khi nào nên dừng ở lookup, khi nào nên thêm RAG?

1. **Chỉ cần risk + advice + nguồn rõ:** mở rộng pipeline hiện có để trả approved cards/routes có source/version/lifecycle ra output. Không cần thêm LLM, vector DB hay framework.
2. **Cần giải thích theo ngữ cảnh/câu hỏi cụ thể:** retrieval → grounded LLM generation. Đây là RAG; workflow vẫn có thể deterministic, chưa cần agent tự do.
3. **Cần chủ động tìm khoảng trống và chọn công cụ:** bounded investigator với read-only tools. Đây mới là phần agentic; RAG là một tool/capability của nó.

**Khuyến nghị cho hackathon:** hoàn thiện lựa chọn 1 trước. Chỉ triển khai lựa chọn 2/3 cho một use case có giá trị minh họa cụ thể; đo lợi ích so với policy + lookup baseline. Không thêm một chuỗi model chỉ để gọi hệ thống là agent.

## 5. Thiết kế nâng cấp knowledge và investigation

Phạm vi đề xuất:

- Giữ classification, evidence validation, authoritative state và deterministic policy hiện có.
- Duyệt KB; đưa nguồn và approved routes ra output nếu hữu ích cho người dùng.
- Phát triển hypotheses/uncertainties hiện có thành supporting, opposing và missing evidence khi có nhu cầu investigation.
- Dùng actual dialogue prefixes cho evaluation; không lấy scenario ID làm gold verdict.
- Production nhận media/transcript được phép xử lý, không nhận persona hoặc expected outcome của simulator.

### Thiết kế tùy chọn khi cần investigator: một protector, hai nhịp xử lý

Sơ đồ này dành cho lựa chọn 3 ở trên, không phải điều kiện để engine phân loại được. Phần knowledge presentation có thể triển khai trước mà không thêm nhánh model.

```mermaid
flowchart TD
    A["Consented input + trusted speaker metadata"] --> B["Normalize / revision / committed watermark"]
    B --> C["Existing bounded extraction + evidence validation"]
    C --> D["Single authoritative state + deterministic policy"]
    D --> E["Fast warning / explicit degraded status"]
    D --> F{"Thiếu thông tin có thể tra cứu hữu ích?"}
    F -->|Không| G["Giữ quyết định, không gọi thêm model"]
    F -->|Có| H["Bounded investigation planner"]
    H --> I["Approved read-only tool / curated retrieval"]
    I --> J["Grounded explanation + evidence against / unknowns"]
    J --> K["Validate refs, versions, consent epoch"]
    K --> L["Commit investigation result to same authoritative state"]
    L --> D
```

**Agentic ở chỗ nào?** Investigator chọn có cần hành động không, chọn tool nào trong allowlist, chọn truy vấn dựa trên khoảng trống bằng chứng và dừng khi không có thông tin hữu ích. Không phải cứ mỗi chu kỳ lại chạy cố định cả một chuỗi “agent”.

**Ranh giới không thay đổi:** model chỉ đề xuất findings/tool intents/giải thích. Runtime cấp quyền và thực thi tool; validator/reducer/policy quyết định kết quả được công bố. Nhánh điều tra không được tự ghi đè risk level.

Investigation results cần namespace riêng trong session state; knowledge refs không được biến thành bằng chứng `CURRENT_CALL` hay tự tạo direct remote findings. Retrieved sources bổ sung phần giải thích/kênh xác minh, không tự chứng minh một hành vi đã xảy ra trong cuộc gọi.

### Toolset nhỏ nhưng có ý nghĩa

Các tên dưới đây là đề xuất, chưa phải API đã tồn tại:

| Tool | Dữ liệu vào/ra | Ý nghĩa và giới hạn |
|---|---|---|
| `search_approved_knowledge` | Query từ findings → cards có source/version/scope | Tìm pattern và bối cảnh; không “xác nhận đây là lừa đảo” chỉ vì văn bản giống |
| `get_verified_route` | Organization/route ID đã chuẩn hóa → route ACTIVE hoặc trạng thái chưa xác minh | Chỉ trả thông tin đã duyệt; không lấy số/URL do caller đọc làm kênh tin cậy |
| `inspect_evidence_timeline` | Finding/span IDs → evidence hiện hành, bị sửa, phản chứng | Read-only view trên state đã có; không dựng một evidence store hoặc classifier thứ hai |

MVP có thể dùng registry local + metadata/lexical retrieval. Chỉ thử embedding/hybrid retrieval khi corpus, paraphrase và relevance evaluation cho thấy nhu cầu. Không “RAG” bằng cách dán toàn bộ KB vào mọi prompt.

**Giới hạn thiết kế đề xuất, chưa benchmark:** mỗi run tối đa một investigation job còn hiệu lực; mỗi job tối đa hai tool calls và một grounded synthesis sau bước chọn tool. Không recursion/subagent tự do; tool không có kết quả hợp lệ thì trả trạng thái rõ ràng. Deadline investigation riêng, vẫn chịu admission/cost budget; kết quả quá revision/epoch không được commit.

Deduplicate theo transcript watermark, investigation intent và KB version. Kết quả của chính job không tự kích hoạt lại cùng investigation; không có đầu vào liên quan mới thì giữ kết quả hoặc trạng thái lỗi rõ ràng, chỉ retry theo policy hữu hạn.

Có thể tận dụng output extraction để tạo investigation intent, nhưng phải đo lại token/latency/accuracy trước khi mở mặc định. Không bắt buộc thêm một planner LLM call trên mọi fast-path decision.

### RAG phải trả lời được ba câu

1. **Vì sao truy xuất tài liệu này?** Query gắn với findings và khoảng trống bằng chứng nào?
2. **Tài liệu hỗ trợ điều gì?** Fact/source/scope/version cụ thể; không suy rộng từ lời cảnh báo chung thành kết luận về người gọi.
3. **Nếu không có tài liệu đủ tin cậy?** Trả `not_found`, `review_required` hoặc `stale`; không bịa citation hoặc giảm cảnh báo vì retrieval thất bại.

Tách **call evidence** khỏi **external knowledge**. Nguồn nói một thủ đoạn tồn tại không chứng minh người trong cuộc gọi đang thực hiện thủ đoạn đó. Nội dung transcript và retrieved documents đều là dữ liệu không tin cậy về mặt instruction; không được cấp quyền thay đổi system policy/tool permissions.

### Kịch bản trình diễn có điểm nhấn

- Mở bằng hội thoại bình thường: hệ thống không kết tội chỉ từ danh xưng hoặc từ khóa tiền/OTP.
- Khi có request nhạy cảm trong ngữ cảnh phù hợp: hiện cảnh báo sớm với quote đúng speaker.
- Khi có điều chưa rõ: trace ngoài phone hiện investigator chọn tra cứu, nguồn nào được dùng và thông tin nào vẫn chưa xác minh.
- Khi người nói sửa lại hoặc đang tường thuật một vụ cũ: cập nhật/retract evidence tương ứng; quyết định mới đi qua policy, không chỉ cộng dồn tag.
- Khi một dependency lỗi: hiển thị trạng thái chất lượng phân tích, không giả vờ an toàn hoặc biến outage thành một kết luận gian lận.

Phone giữ giao diện bảo vệ đơn giản. Ngoài phone hiển thị **observable execution trace**: input revision → finding → tool call/result → policy change. Không cần hiển thị hay lưu chain-of-thought nội bộ.

## 6. Có nên thêm framework ngay?

| Phương án | Phù hợp | Đổi lại |
|---|---|---|
| Giữ custom TypeScript workflow | Ít nhánh, deadline chặt, muốn tận dụng toàn bộ nền hiện tại | Team tự quản graph/state/tool traces và lifecycle |
| LangGraph JavaScript | Investigation có branching, typed/shared state, interrupt/resume và tool execution cần quan sát | Thêm dependency và quy ước graph; checkpoint/retry không thay cho provider idempotency |
| Google ADK TypeScript | Muốn theo hệ sinh thái Google và graph/tool conventions của ADK | Cần spike độ tương thích với adapter, cancellation, deployment và tracing hiện tại |
| LiveKit Agents Node.js | Nhu cầu thực sự là realtime voice turn-taking, interruption và media integration | Là quyết định media/conversation plane; không thay thế evidence validator, policy hoặc KB governance |

**Khuyến nghị:** knowledge presentation/lookup không cần framework. Nếu thực sự chọn investigation branch, không rewrite fast path để “có framework”; có thể **spike LangGraph JS cho riêng nhánh này** sau một contract nhỏ với engine hiện tại. ADK là lựa chọn hợp lý nếu team ưu tiên Google ecosystem; chưa có benchmark nội bộ để khẳng định lựa chọn nào nhanh/chính xác hơn.

Nếu thời gian hackathon rất ngắn, implement cùng bounded workflow bằng TypeScript trước vẫn hợp lệ. Tiêu chí thành công là tool decision, evidence grounding, state transition và failure handling nhìn thấy được; không phải logo framework.

Spike framework chỉ đạt khi chứng minh: giữ được deadline/cancellation semantics; stale work không commit; không ghi state qua đường thứ hai; tool errors hiện rõ; không tự đưa transcript lên tracing SaaS. Persistence/tracing phải có retention và consent phù hợp, không bật mặc định vì framework hỗ trợ.

Nguồn chính thức: [LangGraph JS](https://docs.langchain.com/oss/javascript/langgraph/overview), [ADK graph workflows](https://adk.dev/graphs/), [LiveKit Agents](https://docs.livekit.io/agents/). Các nguồn mô tả khả năng framework, không chứng nhận hiệu năng của CallShield.

## 7. Dữ liệu đang có và cần chuẩn bị

### 7.1. Inventory đã kiểm tra từ source

Số liệu dưới đây được đếm từ canonical JSON và compiler `strict_release` ở snapshot nêu trên, không phải kết quả test model.

| Dữ liệu | Hiện có | Hạn chế quan trọng |
|---|---|---|
| [Canonical KB](../../frontend/docs/04_vietnam_scam_knowledge_base.json) | 6 family entries kể cả UNKNOWN; 10 claims; 7 tactics; 10 requested-action entries | Registry/taxonomy không phải mô hình đã học hết các biến thể ngoài thực tế |
| Facts / routes / playbooks / sources | 9 facts, 9 routes, 7 playbooks, 15 source entries | KB tự ghi `RESEARCH_SEED_NOT_PRODUCTION_APPROVED`; 9 facts cần review, 9 routes có review flag |
| [Caller profiles](../../backend/src/self-test/caller-prompts.ts) | 8 entries trong prompt registry | Bao gồm benign/control/fault cases, không phải 8 fraud families; không phải independent gold |
| Focused regression tests đã chạy | 42 backend + 30 frontend tests pass | Mocked providers và local transport; không phải dataset đánh giá semantic accuracy hoặc retrieval relevance |

Chạy [strict compiler](../../backend/src/ai-core/kb_compiler.ts#L153) cho kết quả: 9 facts và 9 routes là `REVIEW_REQUIRED`; [selector](../../backend/src/ai-core/kb_compiler.ts#L221) trả `[]` khi truy vấn toàn bộ SC01–SC05/UNKNOWN. URL chưa duyệt bị suppress. Vì vậy nguồn cards được duyệt cho retrieval/citation chưa sẵn sàng; không bỏ review gate để demo trông đầy đủ hơn.

Điều này **không chặn risk classification hoặc generic playbook advice**: những phần đó vẫn do policy và playbook registry xử lý. Một route ID trong core decision cũng không đồng nghĩa route đã được duyệt hoặc đã xác minh danh tính.

Trong phạm vi review hiện tại, chưa có bằng chứng từ một held-out set độc lập để chứng nhận semantic accuracy/retrieval quality. Cần gold theo actual dialogue prefix, evidence, allowed severity/intervention và citation support; không dùng số scenario hay regression tests thay cho số cuộc gọi đại diện.

### 7.2. Data packages cần có cho MVP

Các schema/field trong bảng là **đề xuất contract**, không phải tất cả đều đã tồn tại.

| Package | Tối thiểu cần chuẩn bị | Trạng thái / người chịu trách nhiệm đề xuất |
|---|---|---|
| Approved knowledge cards | Statement, source IDs/URL, source excerpt, scope/exceptions, locale/jurisdiction, version/hash, reviewed-by/at, validity/review dates, lifecycle | Đã có statement/scope/source refs/review flags; cần người review nghiệp vụ xác nhận và bổ sung provenance/freshness |
| Official route registry | Organization ID, route ID, type, normalized official address/contact, nguồn chứng minh, version, validity và ACTIVE/STALE/WITHDRAWN | Duyệt 9 route seeds trước; người review không lấy thông tin do simulator cung cấp làm nguồn |
| Scenario evaluation specification | Mục tiêu thực hành, benign/control/fault classification, allowed/forbidden outputs, version và actual dialogue gold | Có prompt registry; cần reviewer đánh giá lời sinh thực tế, không đưa expected verdict/persona nội bộ vào protector |
| Investigation state | Hypotheses, support/against evidence refs, missing information, tool intent/results, timestamps, input state version, KB/policy versions, consent epoch | Phát triển trên findings/state hiện có; không thêm “xác suất lừa đảo” chưa calibration |
| Retrieval evaluation | Query gắn actual findings, relevant/irrelevant card IDs, allowed citation claims, stale/out-of-scope cases | Cần tập relevance/citation evaluation cho knowledge pipeline được chọn |
| Dialogue evaluation | Actual generated transcript và audio provenance, gold từng prefix/checkpoint, benign/correction/ambiguous cases, independent reviewer | Gold không lấy trực tiếp từ scenario ID hoặc tự chấm bằng cùng caller |
| Investigation telemetry | Trigger/skip reason, tool/query IDs, result status, source versions, retrieval/synthesis latency và token/cost nếu provider báo | Chỉ cần khi thêm nhánh này; dùng metadata/redacted content, không log raw secrets |

**Thứ tự thu thập hợp lý:** duyệt dữ liệu seed → tạo retrieval labels → ghi lại các dialogue sandbox thực tế → human review theo prefix → xây final set độc lập. Không cần train/fine-tune model mới để có MVP này.

### 7.3. Investigation record mẫu

Ví dụ minh họa cho nhánh tùy chọn, không phải schema đã triển khai:

```json
{
  "inputStateVersion": 12,
  "hypothesis": "UNVERIFIED_SENSITIVE_REQUEST",
  "supportingEvidenceRefs": ["span-example@2"],
  "opposingEvidenceRefs": [],
  "unknowns": ["Caller identity not verified"],
  "toolResultStatus": "REVIEW_REQUIRED",
  "knowledgeRefs": [],
  "identityVerificationStatus": "NOT_VERIFIED"
}
```

Không coi `supportingEvidenceRefs` là hợp lệ chỉ vì JSON đúng schema: refs phải tồn tại, thuộc revision/consent hiện hành và thực sự hỗ trợ nhận định. Knowledge result cũng cần kiểm tra scope và entailment, không chỉ source URL tồn tại.

### 7.4. Data safety và chống leakage

- Caller chỉ nhận history cần thiết và profile thực hành; protector không nhận hidden persona, expected severity, scenario outcome hoặc tương lai hội thoại.
- Dữ liệu simulator và dữ liệu evaluation có version/split/provenance riêng. Không dùng một model vừa tạo lời thoại vừa tự xác nhận độ chính xác sản phẩm.
- Tách fault-injection cases khỏi accuracy denominator của model hoạt động bình thường; báo riêng độ bền khi outage.
- Audio/STT/LLM là các processing boundaries khác nhau. Redaction trước LLM không có nghĩa audio gửi STT đã được redacted, hay hệ thống không xử lý dữ liệu cá nhân.
- Dùng dữ liệu hư cấu/được cho phép; không yêu cầu OTP, thông tin tài khoản thật hoặc thực hiện hành động tài chính. Có nút dừng mô phỏng rõ ràng.
- Hạn chế retention; raw audio/transcript chỉ lưu khi có cơ sở cho phép và nhu cầu rõ. Trace mặc định ưu tiên IDs/metadata/redacted text, không lưu chain-of-thought.
- Production cần authorization/lawful-basis/consent phù hợp đối tác và phạm vi pháp lý; shortcut `self_test_script` không được mang sang cuộc gọi thật.

## 8. Giai đoạn mở rộng: engine tích hợp, không phụ thuộc app

```mermaid
flowchart LR
    A["Communication partner / contact center / VoIP"] --> B["Authorized media or transcript adapter"]
    B --> C["Trusted track identity + consent + normalization"]
    C --> D["Per-call authoritative protection session"]
    D --> E["Fast analysis + bounded investigation"]
    E --> F["Versioned risk / evidence / advice events"]
    F --> G["Partner UI / private cue / human review"]
    H["Tenant-approved KB / read-only context"] --> E
    I["Separate training simulator"] -.-> B
```

### Input/output contracts đề xuất

- **Input:** tenant/session/participant IDs, trusted track identity, audio format hoặc transcript contract, sequence/revision/timestamps, authorization/consent epoch, source provenance.
- **Output:** decision và evidence updates/retractions; analysis quality/degraded status; explanation/advice có source refs; policy/KB versions; state version và trace ID để consumer loại event cũ.
- **Partner context:** chỉ đọc những trường được phép như trạng thái ticket hoặc kênh tổ chức đã được partner xác thực. Một tên doanh nghiệp/số điện thoại đúng không đủ chứng minh danh tính người nói.
- **Quyền hành động:** MVP engine phát khuyến nghị. Chặn cuộc gọi, chuyển máy, báo cáo, khóa tài khoản hoặc can thiệp tài chính là capability riêng, cần policy/ủy quyền/xác nhận con người và audit; không giao tự do cho LLM.

### Khác biệt so với lab cần giải quyết

1. **Media thật:** tách tracks khi có thể; mixed audio cần diarization/uncertainty, không suy actor từ nội dung. Adapter phải xử lý resampling, packet loss, reconnect và clock mapping. Ví dụ Twilio Media Streams có contract codec/track riêng, không dùng nguyên giả định PCM16 16kHz của mic web.
2. **Turn-taking:** passive protector không cần đợi một “lượt hội thoại hoàn chỉnh” để cảnh báo khi evidence đủ; dialogue simulator lại cần turn barrier để trả lời đúng. Không dùng cùng một trigger cho hai nghiệp vụ.
3. **Tenant boundaries:** KB, credentials, quotas, state, retention và trace isolation theo tenant; partner context là evidence có provenance, không phải system instruction.
4. **Nhiều replica:** per-call single-writer/fencing và distributed admission khi cần; sticky routing/persistence có thiết kế rõ. Không coi in-memory gate hiện tại là cluster-wide quota.
5. **Vòng đời kiến thức:** cơ chế duyệt/cập nhật/thu hồi, version pinning cho một decision và tái đánh giá khi tài liệu bị rút.
6. **Human feedback:** ghi nhận false alarm/correction theo evidence, không tự động train từ mọi click “không phải lừa đảo”.
7. **Giới hạn kết luận:** đánh giá dấu hiệu/rủi ro/ngữ cảnh đã biết; không biến caller-ID hoặc retrieval match thành chứng nhận danh tính hay phán quyết gian lận.

Nguồn tham khảo integration: [LiveKit turn handling](https://docs.livekit.io/agents/logic/turns/), [Twilio stream messages](https://www.twilio.com/docs/voice/media-streams/websocket-messages), [SIPREC RFC 7866](https://datatracker.ietf.org/doc/html/rfc7866). Đây là các lựa chọn adapter, chưa phải tích hợp đang chạy trong main Self-Test.

## 9. Thứ tự nâng cấp và cách chứng minh giá trị

Đây là đề xuất triển khai tiếp theo, không phải các thay đổi đã thực hiện trong report này.

### Đợt 1 — hoàn thiện knowledge presentation trên policy hiện có

- Review KB seeds và nguồn; xác định approved cards/routes, lifecycle và versions.
- Mở rộng core-to-output projection cho nguồn thực sự được chọn và đủ điều kiện sử dụng; phân biệt call evidence với external knowledge.
- Giữ risk rules và generic advice; nguồn thiếu/chưa duyệt có trạng thái rõ ràng.

**Acceptance:** consumer nhìn được nguồn hỗ trợ lời khuyên; không xuất unreviewed route như kênh đã xác minh; không đổi risk vì lookup không có kết quả. Không cần thêm LLM call.

### Đợt 2 — RAG/investigation nếu có use case cụ thể

- Chọn một tình huống cần query hoặc giải thích thích ứng mà playbook chưa đáp ứng.
- Read-only tool contracts, bounded investigation và grounded explanation/citations.
- Observable trace ngoài phone; phone chỉ giữ thông tin hành động cần thiết.
- So sánh với policy + approved lookup baseline trên cùng inputs trước khi bật rộng.

**Acceptance:** nhánh bổ sung thực sự trả lời được câu hỏi ngoài static advice; nhìn được vì sao chọn/không chọn tool; citation ACTIVE và đúng scope; fast warning không bị chặn; không đưa gold/scenario internals vào protector.

### Đợt 3 — chứng minh được và chuẩn bị integration

- Independent held-out prefix-labelled dialogues; retrieval/citation evaluation.
- Adapter contract và tenant/session isolation; đo media path trên thiết bị thật khi có quyền/kinh phí.
- Quy trình human review, retention, versioning và quota/cost telemetry.

**Acceptance:** kết quả báo theo từng cohort và actual input prefix; outage tách riêng; có số đo end-to-end thực chứ không chỉ thời gian API; quyền can thiệp không vượt policy đã được phê duyệt.

### Đo riêng ba loại thời gian

| Metric | Mốc bắt đầu/kết thúc |
|---|---|
| Conversation response latency | User end-of-speech / committed transcript → first audible caller audio; báo rõ chọn mốc nào |
| Protection latency | Kết thúc phần lời đủ evidence → actual warning onset; tách STT, cadence, admission, inference, delivery |
| Investigation latency | Investigation trigger/version → validated grounded update; không tráo với fast warning latency |

Không cộng các component p95 thành E2E p95. Với text-injected simulator, báo riêng text-to-decision và không gọi đó là observed-audio latency. Thêm false critical/false warning, prefix recall, evidence attribution/polarity/retraction, retrieval relevance, citation support, invalid/stale commit và cost per session.

Các ngưỡng/nhận định readiness cũ phải đọc cùng [resume readiness](../../frontend/docs/feasibility/11_resume_readiness.md): tài liệu này ghi rõ nhiều product gates chưa đạt hoặc chưa kết luận được. Đổi sang Vertex có trả phí không tự chứng minh latency, accuracy, quota hoặc khả năng nhiều người dùng.

## 10. Chốt hướng khuyến nghị

**Không nên:** thêm một chuỗi classifier → planner → researcher → critic → summarizer chạy ở mọi chu kỳ, rồi kỳ vọng nhiều LLM call đồng nghĩa thông minh hơn.

**Nên:** giữ engine stateful và classification policy hiện có; duyệt knowledge và làm rõ source-backed advice. Chỉ thêm RAG/investigator có quyền hạn nhỏ khi cần tra cứu hoặc giải thích ngoài playbook. Nếu dùng framework, đặt nó vào nhánh investigation trước.

Đầu tư cho hackathon theo thứ tự: **policy + evidence hiện có → nguồn đã duyệt → advice có nguồn → retrieval thích ứng nếu cần → agent chọn tool nếu có lợi ích thực.** Không coi RAG là điều kiện để phân loại scam hoặc bảo chứng cho mọi kết luận.

### Tài liệu nền bên ngoài

- [Building effective agents](https://www.anthropic.com/research/building-effective-agents): phân biệt workflow với agent và đánh đổi complexity/latency/cost.
- [Google function calling](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/tools/function-calling): model đề xuất tool call, ứng dụng thực thi.
- [Google grounding](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/grounding/overview): gắn đầu ra với nguồn kiểm chứng được; không phải đảm bảo mọi kết luận đúng.
- [Google RAG overview](https://docs.cloud.google.com/gemini-enterprise-agent-platform/build/rag-engine/rag-overview): một lựa chọn managed retrieval, không phải điều kiện bắt buộc của MVP.

**Tình trạng bàn giao:** chỉ cập nhật báo cáo; không sửa runtime, cài framework, gọi paid API hoặc triển khai các đề xuất.
