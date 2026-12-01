# CallShield VN — đánh giá độc lập luồng AI trực tiếp

Báo cáo tiếng Việt đã được **điều tra lại sau khi cập nhật nhánh**, không còn chỉ là bản dịch của lần đánh giá trước. Giữ các mã F01–F11 để đối chiếu tiến độ; cập nhật kết luận, bằng chứng và kiểm thử theo mã nguồn hiện tại. Kho mã hiện chỉ có báo cáo tiếng Việt trong `docs/reviews/`.

Lần điều tra lại bắt đầu lúc **2026-12-01T14:11:46Z** (21:11:46 giờ Việt Nam); xác minh mã nguồn/cây làm việc trước khi cập nhật báo cáo lúc **2026-12-01T14:14:59Z**. Nhánh: `feat/feasibility-benchmarks`. Commit hiện tại: `2f1bdbd07460e7f44c4240021efa3f1cb7bd79a8`. Cây làm việc ban đầu sạch; không quan sát thấy thay đổi mã nguồn đồng thời. Commit và mã ứng dụng vẫn nguyên vẹn sau kiểm thử; `git diff --exit-code -- frontend backend feasibility-tests compose.prod.yaml Caddyfile` thành công. Không tìm thấy `AGENTS.md`/`CLAUDE.md` trong kho mã; các thư mục cha đã được kiểm tra ở phiên trước. Đây là đánh giá nguồn và kiểm thử cục bộ, không phải bản chụp nguyên tử của hệ thống đang chạy.

Mốc đối chiếu trước: commit `da4a0aa0b440490eafb7e3b224b2e784a401082b`, đánh giá từ **2026-12-01T09:52:14Z** đến **2026-12-01T10:02:38Z**. Sau mốc đó, `548bd07` sửa việc giữ cảnh báo khi suy giảm và thêm Compose/Caddy production; `2f1bdbd` đưa báo cáo tiếng Việt vào Git. Diff gồm bốn tệp ứng dụng, một tệp test, hai tệp cấu hình triển khai và báo cáo; không thay đổi microphone, phát kịch bản, STT, prompt, validator hoặc reducer AI core.

Phạm vi: frontend/backend, hợp đồng dữ liệu dùng chung, diff mới, kiểm thử liên quan, cấu hình production và đối chiếu hash kết quả nhà cung cấp lịch sử. Chỉ cập nhật báo cáo này; không sửa mã ứng dụng hoặc test. Dùng phụ thuộc đã có, build lại backend và chạy kiểm thử với Node **v22.23.2**. Các kiểm tra bổ sung chạy inline trong bộ nhớ, dùng TypeScript hiện có để nạp reducer/selector frontend và backend vừa biên dịch; **không tạo tệp tạm mới**. Hai tệp `/tmp` của phiên trước đã được xóa. Không gọi nhà cung cấp, đọc bí mật/ADC, phát âm thanh riêng tư, triển khai hoặc gửi tin nhắn ra ngoài. Tiếp tục dùng nguyên tắc đánh giá có bằng chứng của `pa-reviewer`; không đưa ra chứng nhận tuân thủ SAP.

Thuật ngữ: STT là chuyển giọng nói thành văn bản; transcript là bản chép lời; span là đoạn văn bản có ID, phiên bản và thời gian; inference là lần chạy mô hình để suy luận; mock là thành phần giả lập; fixture là dữ liệu kiểm thử cố định. **UNKNOWN** nghĩa là **chưa xác minh được**.

## 1. Kết luận tổng quan

**Đã triển khai một phần; chưa phải hội thoại tương tác tự nhiên.** Chế độ Self-Test mặc định có backend phát lại lời người gọi theo kịch bản, đồng thời chép lời microphone trực tiếp và trích xuất ngữ nghĩa trong lúc chạy. Người gọi tổng hợp không lắng nghe hoặc điều chỉnh câu trả lời. Bản chép lời của người gọi lấy từ kịch bản do máy chủ quản lý, được đưa vào sau khi phát xong đoạn âm thanh; không lấy từ nhận dạng tệp WAV của người gọi. Phân tích không nhận sẵn kết luận cho kịch bản.

Cần phân biệt các đường dẫn và chế độ sau:

| Đường dẫn/chế độ | Hành vi thực tế | Tình trạng bằng chứng AI |
| --- | --- | --- |
| `/self-test`, mặc định `replay_real_pipeline` | Hai kịch bản được bật; microphone liên tục, phát WAV đóng gói, lượt nói từ kịch bản máy chủ, mô hình và chính sách backend | Adapter thật đã được nối tại `backend/src/main.ts`; việc gọi nhà cung cấp ở phiên bản hiện tại là **UNKNOWN** |
| `/engine-test` | Cùng backend; bộ điều khiển liên tục cùng các thao tác tùy chọn: đưa lượt kịch bản vào thủ công, nhập văn bản, giữ nút để ghi âm và xem chẩn đoán | Adapter thật đã được nối; kiểm thử cục bộ dùng nhà cung cấp giả được tiêm vào |
| `/self-test`, `ui_simulation` | Chuỗi sự kiện giả lập với bản chép lời, phát hiện và quyết định định sẵn | Chỉ có fixture; được giới hạn rõ vào chế độ giả lập |
| `/live`: tạo/tham gia/phòng chờ kiểm tra thiết bị | Bộ giả lập quản lý phiên trong cùng tiến trình và kiểm tra thiết bị cục bộ; chưa có luồng RTC từ frontend đến backend để phân tích | Chưa phải cuộc gọi AI thật giữa hai người |

Nguồn: `frontend/src/mocks/scenario-catalogue.ts:68`, `frontend/src/app/self-test/[scenarioId]/page.tsx` (`ScenarioEntry`), `frontend/src/hooks/use-self-test-run.ts` (`useSelfTestRun`), `frontend/src/components/engine-test/engine-test-workspace.tsx` (`EngineTestWorkspace`), `frontend/src/infrastructure/live-test/composition-root.ts` (`createLiveTestService`) và `backend/src/main.ts`. Chưa xác lập lỗi P0 bằng kiểm thử. **F01–F04 vẫn ở mức P1. F05 đã sửa phần cảnh báo đang chạy; phần báo cáo kết quả còn không thống nhất, hạ xuống P2.**

Các thay đổi đã xác minh trong lần điều tra lại:

| Hạng mục | Kết quả hiện tại | Bằng chứng |
| --- | --- | --- |
| F05: cảnh báo khi suy giảm | Đã giữ CAUTION/WARNING/CRITICAL còn được hỗ trợ trong phiên đang chạy; INFO không được coi là kết luận mới khi suy giảm | `selectors.ts:32`, `reducer.ts:49`, `ProtectionStatus`, `SelfTestRunEngine.snapshot`; test mới cho WARNING và kiểm tra inline backend → frontend cho CRITICAL đều đạt |
| F05: báo cáo cuối | Chưa thống nhất: `PhoneCallReport` giữ quyết định có hỗ trợ, nhưng `SelfTestResult` bỏ tóm tắt khi `run.degradation` tồn tại | `phone-report.tsx:PhoneCallReport`; `self-test-result.tsx:80` và phần hiển thị tại dòng 128 |
| F02/F03/F04 | Vẫn tái hiện trên commit mới bằng đầu ra mô hình giả | Interim ổn định → final: backend có 2 policy, UI có 0; đính chính cùng lô không rút DIRECT; quote lời chào bị gán DISCLOSE_SECRET tạo CRITICAL |
| Production | Có Compose/Caddy; Compose mặc định Gemini 3.5, còn `main.ts` trực tiếp vẫn mặc định 3.1 | `compose.prod.yaml`, `Caddyfile`, `frontend/Dockerfile`, `backend/src/main.ts`; chưa chạy triển khai hoặc nhà cung cấp |

Trong image frontend production, `frontend/Dockerfile` đặt `NEXT_PUBLIC_ENABLE_LIVE_TEST=false`: `/live` bị tắt theo feature flag, không được biến thành luồng RTC thật. Caddy chuyển `app.uyyy.tech` đến frontend và `api.uyyy.tech` đến backend; giá trị API/WS public được đưa vào lúc build, còn HTTP nội bộ dùng `CALLSHIELD_INTERNAL_API_URL=http://backend:4000`. Có cấu hình ingress không đồng nghĩa đã chứng minh ingress hay gọi AI thành công.

## 2. Âm thanh và cách luân phiên lượt nói thực tế

`SelfTestWorkspace.WorkspaceSession.handleAction('play')` gọi `useContinuousCall.start`. Hàm này đọc metadata âm thanh cục bộ, lấy vé WebSocket âm thanh dùng một lần, khởi động xử lý định kỳ ở backend, xin quyền microphone, bắt đầu thu liên tục bằng worklet, rồi phát WAV của người gọi. Quyền microphone được xin **sau khi** kích hoạt backend; luồng STT chỉ mở khi nhận PCM.

```text
Bắt đầu → xác thực socket âm thanh → khởi động lịch xử lý → cấp quyền mic
        → thu microphone liên tục ───────────────────────────────→ gác máy
        → phát đoạn người gọi 1
            phát xong → lệnh advance → đưa dòng kịch bản 1 vào phân tích
            → nghỉ cố định 4 giây → đoạn 2 → advance → nghỉ 4 giây → ...
        → sau đoạn cuối: mic/lịch xử lý vẫn chạy đến khi gác máy hoặc hết 180 giây
```

WAV được phát bằng `HTMLAudioElement`; không nối vào worklet hoặc được tải trực tiếp lên backend. Chỉ âm thanh `getUserMedia` đi đến Google STT dưới vai trò `PROTECTED_USER`. Văn bản kịch bản người gọi có vai trò `REMOTE_PARTICIPANT`. Âm thanh từ loa có thể lọt vào microphone; ứng dụng yêu cầu khử tiếng vọng nhưng chưa xác minh hiệu quả. Hành vi với tai nghe và tiếng vọng từ loa laptop vẫn cần kiểm tra bằng thiết bị thật. Tắt loa vẫn cho phép đoạn âm thanh kết thúc và dòng kịch bản tương ứng được phân tích.

**Ứng dụng không có VAD, ranh giới lượt nói dựa trên khoảng lặng, phản hồi thích ứng của người gọi hoặc cơ chế chờ người dùng nói xong.** Trạng thái final/stability của STT quyết định đoạn nào đủ điều kiện suy luận, không điều khiển phát lời người gọi. Khoảng nghỉ bốn giây bắt đầu sau xác nhận HTTP của lệnh advance, không phải sau khi phân tích xong hoặc người dùng nói xong. Metadata đóng gói ghi các đoạn dài khoảng 2,2–4,2 giây; thiết lập 3/4/5/8 giây là **chu kỳ suy luận**, không phải độ dài đoạn âm thanh. Worklet tạo frame 40 ms, 1.280 byte, mono 16-bit có dấu, little-endian, tần số 16 kHz. Google quyết định ranh giới bản chép lời. Các span final hoặc stability ≥0,85 được đưa vào hàng đợi; mỗi nhịp xử lý lấy phiên bản mới nhất của từng span khi không có tác vụ phân tích đang chờ. Chỉ có im lặng sẽ không tự gây suy luận lặp lại.

Nguồn: `frontend/src/hooks/use-continuous-call.ts:123` (`start`, hàm `play` bên trong); `frontend/src/infrastructure/self-test/continuous-microphone.ts` (`startContinuousMicrophone`); `frontend/public/engine-test-audio/pcm-worklet.js` (`ContinuousPCMProcessor.process`); `backend/src/self-test/run.ts:131` (`startContinuous`, `streamTranscript`, `flushContinuous`); `backend/src/streaming-speech.ts` (`createGoogleStreamingSpeech`).

| Sự kiện/thao tác | Hành vi hiện tại |
| --- | --- |
| Tắt microphone | Đặt `enabled=false` cho track microphone; thu và truyền vẫn hoạt động với đầu ra track bị làm im tiếng. Không tắt lời người gọi. |
| Tắt loa | Đặt `audio.muted`; không dừng microphone hoặc việc đưa kịch bản vào phân tích. Không bảo đảm cách ly âm thanh trong mọi điều kiện. |
| Gác máy | `useContinuousCall.stop` giải phóng thu/phát cục bộ ngay; đợi kích hoạt/advance; backend đóng nửa luồng STT để chờ tối đa 1 giây, đóng âm thanh, xử lý các span đủ điều kiện trong hàng đợi, đợi phân tích và hoàn tất báo cáo được giữ lại. |
| Từ chối quyền / lỗi phát âm thanh | Dọn tài nguyên; nếu đã kích hoạt thì thử dừng chế độ liên tục. UI hiển thị lỗi chung/trạng thái suy giảm, không tạo bản chép lời giả. Nếu quyền được cấp muộn, track sẽ được giải phóng. |
| Mất socket sự kiện | Thử kết nối lại theo cấp số nhân từ 500 ms đến 8 giây, dùng vé mới và snapshot đầy đủ có phiên bản. Workspace chính mất điều kiện truy cập và hủy âm thanh; không tiếp tục hội thoại liền mạch. |
| Lỗi socket âm thanh / áp lực truyền dữ liệu | Dừng luồng và chuyển sang suy giảm, thông thường hoàn tất phiên liên tục. Không tự nối lại âm thanh hoặc phát lại frame bị mất. |
| Hết 180 giây | Bộ đếm trình duyệt thử dừng bình thường; bộ đếm backend đóng âm thanh trước rồi dừng engine. Việc đóng cưỡng bức ở backend không thực hiện bước chờ kết quả STT final như dừng bình thường. |
| Hết hạn quyền chủ phiên | TTL mặc định 30 phút; quét/kiểm tra truy cập xóa quyền chủ phiên, dừng nhà cung cấp và gửi snapshot đã xóa nội dung. |
| Rút lại đồng ý / xóa dữ liệu | Hủy thu âm; backend `stop()` tăng generation, hủy coordinator, xóa transcript/bằng chứng/phát hiện/trace/lịch sử. Kết quả đến muộn không thể khôi phục trạng thái đã xóa. `/stop` cũng xóa quyền chủ phiên/cookie. |
| Unmount / điều hướng | Đóng thu cục bộ; sau đó cố gắng dừng chế độ liên tục. Nếu mạng lỗi, máy chủ có thể phải đợi giới hạn thời gian để dọn tài nguyên. |

Nguồn: `useContinuousCall.releaseCapture/cancel/stop`, `BackendSelfTestClient.subscribe/openAudioStream`, `backend/src/server.ts` (`closeAudio`, `failAudio`, `remove`, `handle`, hàm xử lý thông điệp WebSocket), `SelfTestRunEngine.stopContinuous/stop`. Kiểm thử: `continuous-controls`, `use-continuous-call`, `continuous-microphone` và backend `continuous-transport`/`transport`. Đây đều là bằng chứng dùng mock.

**Thay đổi nhỏ nhất để cải thiện lượt nói:** thay việc tự chuyển sau bốn giây bằng thao tác rõ ràng “Lượt của bạn / Lượt người gọi tiếp theo”, đồng thời tạm ngừng chuyển âm thanh microphone khi đang phát lời người gọi. Cách này tạo lượt luân phiên có kiểm soát bằng các đoạn âm thanh và lệnh hiện có. Chỉ bổ sung cơ chế khoảng lặng/VAD sau khi đo trải nghiệm thủ công. Hội thoại thích ứng của người gọi chưa tồn tại và cần được triển khai riêng.

## 3. Kiểm tra giá trị cố định và kết quả sinh ra khi chạy

Các đường dẫn dưới đây tính từ gốc kho mã. “Khi chạy” tự nó không chứng minh nhà cung cấp thật đã được gọi.

| Giá trị hiển thị | Đường dẫn/ký hiệu nguồn | Khi chạy hay cố định | Nhà cung cấp/chính sách/fixture/UI | Bằng chứng |
| --- | --- | --- | --- | --- |
| Bản chép lời người gọi | `backend/src/self-test/scripts.ts:getScript` → `run.ts:command/ingest` → `projection.ts:utterance` → `TranscriptTimeline` | Đầu vào cố định, đưa vào khi chạy | Kịch bản | `advance` lấy dòng lưu sẵn tiếp theo, không dùng STT cho WAV. Không kèm phát hiện/kết luận lưu sẵn. |
| Bản chép lời giọng nói người dùng / phiên bản sửa đổi | `streaming-speech.ts:createGoogleStreamingSpeech` → `run.ts:streamTranscript` → sự kiện → `selfTestReducer` → `TranscriptTimeline` | Khi chạy | Nhà cung cấp STT | Lấy phương án đầu tiên, ghép cập nhật tạm thời, nhận phiên bản final; chuẩn hóa NFC/khoảng trắng và che dữ liệu nhạy cảm. Kiểm thử cục bộ tiêm STT giả. |
| Bản chép lời người dùng nhập | `ReplyControls` → `BackendSelfTestClient.turn` → `run.ts:ingest` | Đầu vào người dùng khi chạy | UI/đầu vào | Thao tác thủ công trên trang engine; không có STT. Màn hình điện thoại liên tục chính không cho nhập lượt văn bản. |
| ID/nhãn người nói | `run.ts:streamTranscript/ingest`, `projection.ts:utterance` → thành phần transcript/bằng chứng | Gán vai trò bằng mã xác định và nhãn cố định | Backend/UI | Mọi span mic là PU; kịch bản là RP. Nhãn phụ thuộc nguồn, không phải nhận dạng/tách người nói. |
| Đánh dấu loại phát ngôn | `validator.ts:validateExtractionOutput` → `projection.ts:apply` → `TranscriptTimeline` / `AssertionBadge` | Phân loại khi chạy, có kiểm tra bằng mã | Mô hình + xác thực | Loại phát ngôn của mô hình có thể được đổi thành NEGATED/REPORTED/UNCERTAIN; đoạn câu làm mốc cho trích dẫn hiển thị. |
| Trích dẫn bằng chứng | `extractor_v2_1_compact.ts:parseAndExpandCompactWireV2_1` → validator → projection → `EvidencePanel`, `WarningDetails` | Khi chạy | Mô hình + xác thực | Phải khớp nguồn/phiên bản được phép; projection yêu cầu chuỗi con chính xác và duy nhất; frontend yêu cầu transcript final. Khớp nguồn không đồng nghĩa đúng ngữ nghĩa. |
| Phát hiện/tín hiệu, tóm tắt, mức chưa chắc chắn | `projection.ts:apply` → `observation.upserted` → `ObservationCard`, `PhoneKeySigns` | Chọn khi chạy; từ vựng cố định | Mô hình + KB/backend | Mã phân loại lấy từ trích xuất được chấp nhận; nhãn từ KB; tóm tắt là trích dẫn bằng chứng; thông báo mơ hồ là câu chung. Không có nhánh dùng ID kịch bản để chọn phát hiện trong engine sản phẩm. |
| Rủi ro/mức độ và giải thích | `policy_engine.ts:evaluateDeterministicPolicy` → `projection.ts:policy` → `policy.issued` → selector → `RiskAlertCard`, điện thoại/báo cáo | Quyết định khi chạy; câu chữ theo mẫu | Chính sách xác định bằng mã + KB | Mô hình không trả mức độ cuối cùng. Quy tắc kết hợp actor/assertion/support/action/tactic còn hiệu lực. Tóm tắt kết hợp giải thích quy tắc và playbook. Selector mới giữ cảnh báo có hỗ trợ khi suy giảm; trang kết quả riêng vẫn có điều kiện ẩn tóm tắt F05. |
| Hành động đề xuất / danh sách xác minh | Lời khuyên playbook trong `summaryVi`; `phone-report.tsx:VerificationGuidance`; `vi.ts:warning` | Lời khuyên chính sách được chọn khi chạy + danh sách/nút cố định | Chính sách + UI | Nội dung an toàn cố định là hợp lệ. Danh sách chung không phải giải thích của mô hình; nhánh cấp cứu dùng metadata kịch bản. |
| Nội dung chung về chưa chắc chắn/chưa xác minh | `ai-panels.tsx:UncertaintyCard` → `vi.workspace` | Câu chữ cố định | UI | Danh sách uncertainty của mô hình/chính sách trong core không được truyền nguyên danh sách; UI dùng nội dung chung và mức mơ hồ của từng phát hiện. |
| Báo cáo, lịch sử quyết định, số lượng | `getBackendRun` / trạng thái sự kiện → selector `self-test/report.ts` → `PhoneCallReport`, `SelfTestResult` | Chiếu trạng thái khi chạy | Backend + UI | Quyết định mới nhất có bằng chứng hỗ trợ, sự kiện giữ lại, trạng thái bước xử lý, lựa chọn người dùng; không có cơ sở dữ liệu lịch sử cuộc gọi bền vững. Giả lập dùng snapshot phiên trên trình duyệt. |
| Nhãn chứng minh nhà cung cấp/mô hình/phiên bản | `run.ts:snapshot.technicalProof` → `SelfTestResult` | Cờ/cấu hình backend + tên STT cố định | Backend | `usedVoice` chọn “Google Speech-to-Text v2” ngay cả với STT giả được tiêm; `usedPrecomputedVerdict:false` là giá trị viết cố định. Nhãn không chứng minh việc gọi nhà cung cấp hoặc chất lượng đầu ra. |
| Bước xử lý/đang tải/suy giảm/hết thời gian | `run.ts:setStage/degrade`, `server.ts:failAudio`; `WorkspaceSession.displayRun/liveStatus`; `useSelfTestRun` | Trạng thái khi chạy; thông báo cố định | Backend + UI cục bộ | Lỗi trả ANALYSIS_INCOMPLETE/STT_UNAVAILABLE, không có quyết định fallback mới. Cảnh báo có hỗ trợ được giữ đồng thời với thông báo suy giảm; INFO không được giữ như kết luận đang hiệu lực. Bước hoàn tất không chứng minh độ chính xác. |
| Đang nối lại/không khả dụng/đã phục hồi | `BackendSelfTestClient.subscribe`, `useSelfTestRun`, tra cứu route máy chủ | Khi chạy | Truyền dữ liệu/UI | Snapshot qua vé mới; lỗi xác thực kết thúc truy cập; lỗi tra cứu hiển thị trang không khả dụng. `/healthz` chỉ chứng minh máy chủ đang hoạt động. |
| Bộ đếm, dạng sóng, đồng hồ/biểu tượng điện thoại, tên người gọi | `protected-phone-surface.tsx:ProtectedPhoneSurface/CallWaveform/PhoneFrame` | Hỗn hợp | UI/metadata cố định | Bộ đếm lấy từ thời điểm bắt đầu và đồng hồ cục bộ. Chiều cao sóng, giờ điện thoại, biểu tượng pin/mạng là hằng số trang trí; tên người gọi là tên kịch bản, không phải danh tính đã xác minh. |
| Transcript/phát hiện/rủi ro trong giả lập | `mock-self-test-service.ts:createMockTimeline` → `mocks/timelines/{police-impersonation,otp-negation}.ts` | Cố định | Fixture | Sự kiện định sẵn với phiên bản mock-policy; adapter từ chối tạo/khôi phục run không thuộc `ui_simulation`. |
| Trạng thái cuộc gọi/đồng ý/thiết bị của `/live` | `live/actions.ts`, action tham gia → `live-test/server-service.ts` → `MockLiveTestService` → thành phần tạo/tham gia/phòng chờ | Bộ giả lập khi chạy / kiểm tra cục bộ | Mock + UI | Không truyền âm thanh cuộc gọi thật hoặc gọi mô hình. Kiểm tra mic/thiết bị cục bộ không gửi vào backend self-test. |
| Chẩn đoán trace của engine | `self-test/traces.ts:LocalExtractionTraces.wrap/apply` → `/traces` có xác thực → `EngineDiagnostics` | Khi chạy | Adapter/backend | Đo lần gọi và lưu metadata phản hồi; chuỗi chẩn đoán riêng tư chỉ được lưu khi bật tùy chọn. Adapter giả cũng tạo trace. |

**Đánh giá yêu cầu:** phát hiện/bằng chứng/rủi ro trong luồng sản phẩm do extractor khi chạy và chính sách quyết định, không lấy từ kết quả kịch bản cố định. Transcript người gọi là đầu vào kịch bản có chủ đích. Độ chính xác nhà cung cấp và độ trung thực microphone/STT ở phiên bản này chưa được xác minh. Giải thích là mẫu gắn với bằng chứng, không phải văn bản tự do do mô hình viết. Kết quả giả lập được dựng sẵn theo thiết kế và phải tiếp tục được ghi rõ là giả lập.

## 4. Phạm vi người nói được phân tích và cách gán vai trò

**Cả hai phía đều được đưa vào phân tích ngữ nghĩa, qua các nguồn khác nhau.** Phía người gọi chỉ có kịch bản RP do máy chủ tạo. Microphone trực tiếp và câu trả lời nhập/ghi âm thủ công là PU; một người khác hoặc âm thanh phát lại lọt vào microphone đó cũng được gán PU. Không tách người nói ở cấp luồng và không có track âm thanh riêng của người gọi thật.

`InferenceSpanInput` gồm `speaker`, ID span, phiên bản, thời gian và văn bản đã che dữ liệu nhạy cảm. `buildCompactUserPayloadV2_1` gửi `spk:RP/PU/UNK`, `rev`, `t`, `txt`; trạng thái trước đó gửi `fid`, mã phân loại, actor, assertion, support, thời gian, ID span nguồn và provenance. Không gửi ID kịch bản hoặc lời thoại tương lai làm đầu vào ngữ nghĩa. Coordinator cấp đồng ý PU và dùng `sourceMode:'self_test_script'` để cho phép người gọi tổng hợp của nó mà không cần đồng ý từ người thứ hai.

`ac` của mô hình là **bên đưa ra tuyên bố/khởi xướng chiến thuật/yêu cầu hành động**, không nhất thiết là người nói trong transcript. Prompt phân biệt rõ người gọi yêu cầu chuyển tiền/OTP (`ac:RP`) với người dùng đề xuất gọi lại độc lập (`ac:PU`). **Không có trường riêng cho người thực hiện hành động, người nhận, đích nhận tiền hoặc thực thể/danh tính bên yêu cầu.** Việc ai được yêu cầu hành động do mô hình suy ra từ văn bản, không được biểu diễn hoặc kiểm tra độc lập ở các bước sau. Prompt yêu cầu trích dẫn 3–22 từ, nhưng kiểm tra hợp đồng dữ liệu cục bộ chỉ yêu cầu độ dài ký tự tối thiểu; giới hạn số từ chỉ nằm trong lời hướng dẫn.

`validateExtractionOutput` gắn bằng chứng với người nói/phiên bản và hạ phát hiện DIRECT của RP xuống UNCERTAIN nếu chỉ được chứng minh bằng lời PU. Không có kiểm tra đối xứng cho chiều RP sang PU. `inspectLocalWindowPolarity` kiểm tra câu được trích và tám từ đứng trước để nhận một số mẫu phủ định/tường thuật tiếng Việt, cùng ngoại lệ đe dọa có điều kiện; ngoài các kiểm tra đó, assertion của mô hình được tin cậy. Bằng chứng PU+REPORTED có provenance USER_REPORTED. Các quy tắc này chưa phân biệt đầy đủ phạm vi trích dẫn, mỉa mai, phủ định kép hoặc tường thuật gián tiếp.

`AuthoritativeSessionStateManager.commit` giữ actor/assertion và cho phép đính chính NEGATED có đích cụ thể, mới hơn, cùng actor/kind/taxonomy/người nói. `evaluateDeterministicPolicy` tăng mức rủi ro hiện tại dựa trên phát hiện RP còn hiệu lực; xác minh độc lập của PU ảnh hưởng bước hội thoại, và thiệt hại trước đó do PU kể lại ảnh hưởng hướng dẫn khắc phục. `AnalysisProjection` truyền nhãn người nói trong transcript nhưng **không giữ actor/support/provenance của phát hiện thành các trường UI riêng**; assertion được giữ trên bằng chứng, còn mức chưa chắc chắn dùng câu chữ chung. Chỉ nhìn nhãn UI không thể chứng minh ai yêu cầu hành động.

Bằng chứng: `backend/src/ai-core/contracts.ts` (`InferenceSpanInput`, `CandidateFinding`, `ValidatedEvidenceRef`); `extractor_v2_1_compact.ts:buildCompactUserPayloadV2_1/SYSTEM_PROMPT_V2_1_COMPACT`; `validator.ts:326`; `state_reducer.ts:112`; `policy_engine.ts:174`; `projection.ts:18/215`. Kiểm thử backend `run.test.mjs` xác minh các tiền tố kịch bản RP và giọng nói/văn bản PU bằng extractor giả. Kiểm thử feasibility `hardening_v2_1.test.ts` và `reducer_revision.test.ts` bao phủ gán vai trò/phủ định/phiên bản, nhưng chỉ được đọc, không chạy trong đánh giá này. Các module core dùng chung của chúng tái xuất mã backend.

## 5. Pipeline AI đang được triển khai

| Bước | Triển khai và ký hiệu mã nguồn |
| --- | --- |
| 1. Nguồn trình duyệt | `SelfTestWorkspace.WorkspaceSession.handleAction` → `useContinuousCall.start/play`; `startContinuousMicrophone`; worklet `ContinuousPCMProcessor.process`. WAV người gọi và mic chạy cùng lúc; khi đoạn phát xong, văn bản lưu sẵn được đưa vào riêng. |
| 2. Đồng ý/phân quyền | `backend-service.ts:launchBackendRun` kiểm tra đồng ý rõ ràng/chế độ, lưu cookie chủ phiên HTTP-only. Next API `POST` kiểm tra Origin cùng host; `server.ts:create/handle` kiểm tra đồng ý, bearer và hạn truy cập; vé từng kênh dùng một lần, hạn 30 giây xác thực socket. `SelfTestRunEngine` cho phép nguồn tổng hợp. |
| 3. Frame/truyền dữ liệu | `BackendSelfTestClient.openAudioStream` gửi frame nhị phân 1.280 byte đến `/v1/self-test/events`; hàm xử lý WebSocket trong `server.ts` kiểm tra chủ phiên, epoch, kích thước frame, tốc độ, thời lượng và lượng dữ liệu đệm. Không dùng LiveKit/WebRTC trong luồng này. |
| 4. STT | `createGoogleStreamingSpeech.open` mở Google v2 streaming khi có frame đầu tiên: recognizer global, `long`, `vi-VN`, mono LINEAR16 16 kHz, dấu câu tự động, kết quả tạm thời; chỉ lấy giả thuyết đầu tiên. Các cập nhật tạm được ghép và có ID ổn định; final tăng chỉ số span. Nhánh `createGoogleTranscriber` xử lý tải lên thủ công ≤20 giây. |
| 5. Chuẩn hóa/vai trò | `redactAndNormalizeVietnamese` chuẩn hóa NFC/khoảng trắng và che một số mẫu số CCCD/tài khoản/OTP. `streamTranscript` gán PU; `ingest` chỉ gán RP với kịch bản; `utterance` tạo transcript UI. |
| 6. Lịch chạy/ngữ cảnh | `startContinuous/queue/flushContinuous/analyze` → `StatefulHybridSessionCoordinator.ingestSpans/ingestSpan/flushNextBatch`. Chu kỳ liên tục 3/4/5/8 giây; chọn phiên bản mới nhất đủ điều kiện; tối đa một lần gọi LLM đang chạy cùng một lô chờ được gộp; tối đa bốn span gần nhất được phép cộng lô hiện tại, phát hiện còn hiệu lực và trạng thái có giới hạn. Đầu vào thủ công chạy theo sự kiện với khoảng gộp 180 ms, trừ khi có tín hiệu khẩn cấp. |
| 7. Prompt/phiên bản | `SYSTEM_PROMPT_V2_1_COMPACT`, phiên bản `callshield.semantic-extractor.v2.1-compact`: lời nói không đáng tin như chỉ thị hệ thống, actor, support, assertion, phủ định/tường thuật, bằng chứng chính xác, đính chính, 0–8 phát hiện; không xem công việc thường lệ là chiến thuật. `buildCompactUserPayloadV2_1` thêm tối đa 64 phát hiện còn hiệu lực và `stateOmitted`; không gửi toàn bộ KB. |
| 8. Mô hình/cấu hình | `main.ts` / `GeminiCompactExtractorAdapter.extract`: Gemini REST `generateContent`; chạy trực tiếp dùng `GEMINI_MODEL` hoặc mặc định `gemini-3.1-flash-lite`; `compose.prod.yaml` mới mặc định biến này thành `gemini-3.5-flash-lite`. Biến thể v2.1, temperature 0, đầu ra 1536 token, thinking minimal, schema JSON giữ nguyên. Cấu hình thực tế của deployment/quyền truy cập mô hình vẫn **UNKNOWN**; không đọc bí mật từ env. |
| 9. Schema đầu ra | `CompactWireResponseZodSchemaV2_1`: bắt buộc `f` và `tr`; mỗi phát hiện có `k,id,ac,as,sup,sp,q`, tùy chọn `ret`; tùy chọn `sc,stg,u`; schema nghiêm ngặt, ≤8 phát hiện và kind/taxonomy phải tương thích. Chuyển sang dạng chuẩn → `ExtractionResultSchema`. Không mặc định actor/support thành RP/SUPPORTED. |
| 10. Xác thực/lỗi | `parseAndExpandCompactWireV2_1` → `validateExtractionOutput`: span được phép, trích dẫn khớp, taxonomy/support, kiểm tra phủ định/tường thuật/gán vai trò. MAX_TOKENS, dữ liệu sai, ứng viên bị từ chối, `tr:true`, snapshot cũ hoặc lỗi nhà cung cấp gây suy giảm. Run nguồn tổng hợp loại bỏ mọi phát hiện mới từ phản hồi suy giảm, kể cả phần hợp lệ/fallback. |
| 11. Cập nhật trạng thái/đính chính | `observeRevision` vô hiệu hóa ngay phát hiện gắn với phiên bản cũ. `AuthoritativeSessionStateManager.commit` từ chối epoch đã thu hồi, lọc bằng chứng cũ, rút lại phát hiện bị thay thế hoặc có đính chính trỏ đích, loại trùng và gộp phát hiện còn hiệu lực. Không có cơ chế hết hạn chung cho phát hiện; lỗi đính chính được nêu bên dưới. |
| 12. Chính sách rủi ro | `evaluateDeterministicPolicy` chọn INFO/CAUTION/WARNING/CRITICAL, can thiệp, kịch bản/playbook và hướng dẫn chính thức. Yêu cầu bí mật trực tiếp từ RP có support đầy đủ → CRITICAL; ép buộc + hành động rủi ro cao và các tổ hợp khác làm tăng mức độ. NEGATED/REPORTED không trực tiếp làm tăng mức. Kịch bản/bước được suy lại từ phát hiện, không lấy từ `sc/stg` của mô hình hoặc ID bài test đã chọn. |
| 13. Sự kiện backend | `SelfTestRunEngine.apply` → `AnalysisProjection.apply` phát các đoạn câu trong transcript, bằng chứng, observation rồi `policy.issued`; sự kiện vòng đời/bước xử lý qua `publish`. `server.ts:send/snapshot`, `output.ts:validateRunEvent` kiểm tra schema đầu ra và quyền sở hữu. |
| 14. UI/báo cáo | `BackendSelfTestClient.subscribe` kiểm tra vỏ sự kiện/thứ tự/snapshot → `selfTestReducer` → selector kiểm tra nguồn/hỗ trợ → transcript, bằng chứng, rủi ro, điện thoại, kết quả. Reducer/selector mới giữ mức cảnh báo có hỗ trợ khi suy giảm. `selectCapabilityReport/selectIsPartialReport` suy trạng thái báo cáo; `getBackendRun` cho chủ phiên tải lại. Báo cáo vẫn nằm trong bộ nhớ tiến trình, có hạn; điều kiện hiển thị cuối còn lệch ở F05. |
| 15. Suy giảm/hết thời gian | Coordinator cấp 2000 ms **sau khi tiếp nhận**, trừ thời gian hàng đợi/gộp và 60 ms dự phòng; hủy yêu cầu, chạy fallback an toàn nội bộ, không công bố phát hiện fallback của nguồn tổng hợp. `SelfTestRunEngine.degrade` phát trạng thái thiếu kết luận. Không có vòng lặp thử lại nhà cung cấp hoặc tự thử lại khi chỉ im lặng. Dừng bình thường chờ STT final ≤1 giây; thu hồi đồng ý hủy ngay. |

```mermaid
sequenceDiagram
    participant U as Người dùng
    participant F as Bộ điều khiển trình duyệt
    participant N as Proxy quyền chủ phiên Next
    participant B as Phiên backend/WS
    participant S as Google STT
    participant C as Coordinator/validator/trạng thái
    participant G as Bộ trích xuất Gemini
    participant P as Chính sách xác định bằng mã/projection
    U->>N: Đồng ý rõ ràng / tạo run
    N->>B: Tạo / nhận quyền chủ phiên
    N-->>F: ID run (cookie chủ phiên HTTP-only)
    F->>N: Xin vé sự kiện/âm thanh
    N->>B: Yêu cầu vé có xác thực
    F->>B: Socket xác thực bằng vé, bắt đầu lịch chạy
    B-->>F: Snapshot có phiên bản
    F->>U: Xin quyền microphone
    par Microphone
        U->>F: Lời nói
        F->>B: Frame PCM 40 ms
        B->>S: Nhận dạng luồng
        S-->>B: Văn bản interim/final + stability
        B->>B: Che dữ liệu, gán PU, cập nhật phiên bản
    and Người gọi theo kịch bản
        F->>U: Phát WAV đóng gói
        F->>N: Khi phát xong: advance
        N->>B: Lệnh advance
        B->>B: Đưa dòng kịch bản RP lưu sẵn vào
        Note over F,U: Khoảng nghỉ cố định, không chờ người dùng nói xong
    end
    B-->>F: transcript.upserted / rút lại bằng chứng
    B->>C: Lô span đủ điều kiện theo chu kỳ
    C->>G: Span gần đây + phát hiện còn hiệu lực, giới hạn thời gian
    G-->>C: JSON phát hiện ngữ nghĩa theo schema
    C->>C: Xác thực dữ liệu/bằng chứng/phủ định, gộp/đính chính
    C->>P: Phát hiện được chấp nhận + trạng thái phân tích
    P-->>B: Rủi ro theo quy tắc + dữ liệu bằng chứng cho UI
    B-->>F: Sự kiện evidence/observation/policy hoặc suy giảm
    F->>F: Reducer/kiểm tra hỗ trợ, hiển thị/báo cáo
    U->>F: Gác máy
    F->>F: Giải phóng thu/phát
    F->>N: Dừng chế độ liên tục
    N->>B: Dừng
    B->>S: Đóng nửa luồng (chờ final có giới hạn)
    B->>C: Xử lý span đủ điều kiện / hoàn tất
    B-->>F: run.completed, giữ báo cáo của chủ phiên
```

**Ranh giới quyết định:** mô hình đề xuất mã phân loại ngữ nghĩa, actor yêu cầu, assertion/support, trích dẫn, đích đính chính và giả thuyết/mức chưa chắc chắn tùy chọn. Xác thực điều chỉnh một số assertion và từ chối đầu ra sai hoặc không khớp nguồn. Mã xác định bằng quy tắc quyết định mức độ cuối cùng, can thiệp, mẫu giải thích, playbook và kênh xác minh. Không bước nào chứng minh danh tính người gọi hoặc tính đúng của tuyên bố.

## 6. Bằng chứng mock và bằng chứng nhà cung cấp thật

Mọi kiểm thử chạy trong đánh giá này đều cục bộ với đầu ra nhà cung cấp giả/được tiêm vào. Ngay cả các test tên “real evidence”, “real extraction wrapper” hoặc “Google streaming” cũng kiểm tra nguồn bằng chứng/hành vi adapter bằng phản hồi tổng hợp; tên test không chứng minh đã gọi nhà cung cấp. Cấu hình unit mặc định frontend là `ui_simulation`. Test liên gói chạy validator/reducer/policy thật của sản phẩm với extractor giả phụ thuộc văn bản, nên kết quả CRITICAL của nó chỉ là bằng chứng mock.

Đã đọc các tệp kết quả chạy được lưu lại, tách biệt với khẳng định trong README:

| Tệp kết quả | Bằng chứng đã ghi nhận | Giới hạn |
| --- | --- | --- |
| `backend/verification/synthetic-google-20261130T165741Z.json` | Lần thử Gemini 3.1: HTTP 400 INVALID_ARGUMENT, UI suy giảm | Chỉ chứng minh lỗi đã ghi nhận; chưa xác định nguyên nhân. |
| `.../synthetic-google-20261130T165828Z.json` | Gemini 3.5: bốn phản hồi HTTP 200 đúng schema kèm số token, một timeout; UI hiển thị INFO/CAUTION/CRITICAL; một kết quả STT từ đầu vào microphone tổng hợp | Bằng chứng nhà cung cấp/trình duyệt trong quá khứ. 12/24 hash tệp nguồn khác/thiếu so với tệp/build hiện tại; không phải nghiệm thu luồng hiện tại. |
| `.../streaming-speech-1796100626660.json`, `...1796101073129.json` | Báo cáo Google stream với âm thanh tổng hợp: lần đầu 38 cập nhật/0 final; lần thử lại 23 cập nhật/1 final; `long`, đầu vào 5160 ms, mỗi lần một stream | Chưa nghiệm thu microphone vật lý hoặc nhiều người nói. Không chạy lại. |
| `.../continuous-engine-1796101293909.json` + `.runner.mjs` lưu lại | Bốn lần gọi Gemini 3.5, HTTP 200, dữ liệu đúng schema và số token. Chương trình kiểm tra mở Google STT, gửi PCM nhắc giữ kín OTP tổng hợp, đồng thời đưa các dòng kịch bản công an vào độc lập | Bằng chứng tích hợp backend với nhà cung cấp thật đã ghi nhận, **không phải cách luân phiên lượt nói trên trình duyệt**. Đối chiếu lại commit mới: **17/23** hash dist khớp; sáu tệp khác: extractor v2/v2.1, projection, run, server, streaming STT. |

Đối chiếu hash đã chạy lại bằng backend commit mới vừa biên dịch; khóa manifest của kiểm tra liên tục được đổi dấu phân cách Windows và tính tương đối với `backend/dist`. Cờ source-unchanged nghĩa là không thay đổi **trong lần chạy đó**, không có nghĩa giống phiên bản đang được đánh giá. Không phát fixture lịch sử hoặc xem chúng là lời nói con người thật. Không có tệp bằng chứng provider mới trong diff. `main.ts` vẫn mặc định 3.1; Compose production mới chọn mặc định 3.5, cũng là mô hình của những lần thử thành công lịch sử. **Cấu hình mặc định 3.5 không chứng minh deployment hiện tại đã gọi thành công**; hành vi nhà cung cấp thật của commit mới vẫn **UNKNOWN**.

Các chương trình cần được cho phép riêng để chạy: `frontend/tests/self-test-provider-smoke.mjs`, `backend/scripts/check-streaming-speech.mjs` và `backend/scripts/check-continuous-engine.mjs` đều yêu cầu bật rõ chế độ gọi thật; không chương trình nào chạy trong đánh giá này. Kiểm tra nhà cung cấp hiện tại cần gắn cùng một run với hash nguồn/build chính xác, mô hình/prompt/cấu hình thực tế, kết quả yêu cầu/số token, phiên bản transcript STT, trích xuất được chấp nhận/từ chối, chính sách và UI đã hiển thị.

## 7. Các phát hiện theo mức ưu tiên

P0 = lỗi chặn ngay với tác động nghiêm trọng đã chứng minh; P1 = thiếu sót về tính đúng/trải nghiệm cần sửa trước khi tuyên bố nghiệm thu luồng trực tiếp; P2 = cải thiện cụ thể về chất lượng/chẩn đoán. “Đã xác nhận” mô tả hành vi mã/kiểm tra bổ sung, không mô tả tần suất xảy ra với mô hình thật.

| ID | Ưu tiên | Phát hiện | Bằng chứng | Tác động người dùng/AI | Hành động đề xuất | Cách xác minh |
| --- | --- | --- | --- | --- | --- | --- |
| F01 | P1 | Đã xác nhận: tự phát lượt tiếp theo trước khi người dùng nói xong; `/live` vẫn chỉ có mock | `use-continuous-call.ts:start/play`, nghỉ cố định 4000 ms; `live-test/composition-root.ts:createLiveTestService` | Lời nói chồng lấn; self-test theo kịch bản chưa thể được xem là hội thoại tự nhiên hoặc cuộc gọi thật hai người | Thao tác chuyển lượt thủ công; ngừng chuyển mic khi phát lời người gọi; ghi rõ khả năng từng route | Test thứ tự lượt trên trình duyệt dùng mock, rồi kiểm tra tai nghe/loa thật |
| F02 | P1 | Đã xác nhận: phân tích interim ổn định có thể làm hỏng chuỗi quyết định UI cho đến khi nhận snapshot | `run.ts:232` nhận span ổn định chưa final; `analysis-selectors.ts:20` yêu cầu bằng chứng final; handler evidence/policy trong `reducer.ts` từ chối, sau đó yêu cầu `supersedesDecisionId` khớp; `projection.ts:policy/apply` vẫn tăng chuỗi backend | Backend có hai quyết định nhưng UI có thể không có quyết định nào, kể cả sau final/kết thúc bình thường. Cảnh báo tiếp theo có thể bị mất | Sửa nhỏ nhất: chỉ công bố phân tích cho span final. Nếu giữ phân tích interim, thống nhất bằng chứng tạm và xử lý phiên bản policy | Probe: interim NEGATED OTP stability 0,9 → INFO backend đầu bị bỏ; final rev2 → INFO thứ hai cũng bị bỏ; frontend có bằng chứng final nhưng không có policy |
| F03 | P1 | Đã xác nhận: đính chính trong cùng lô không rút lại phát hiện ban đầu | `validator.ts:348` gán cùng watermark cho mọi ứng viên; `state_reducer.ts:115` áp dụng đính chính trước khi thêm phát hiện và từ chối thời gian bằng nhau | Yêu cầu đã hủy vẫn còn hiệu lực; rủi ro có thể giữ ở mức cao | Gộp theo thứ tự thời gian bằng chứng và áp dụng rút lại trong cùng lô sau khi đích đã tồn tại; giữ kiểm tra cùng actor | Probe: DIRECT TRANSFER 0–100 ms + đính chính NEGATED có đích 200–300 ms trong cùng trích xuất; DIRECT vẫn ACTIVE |
| F04 | P1 | Giới hạn xác thực đã xác nhận: chấp nhận trích dẫn có thật dù không hỗ trợ ngữ nghĩa cho mã phân loại | `validator.ts:281/326`; quy tắc yêu cầu bí mật trong `policy_engine.ts` | Phân loại sai của mô hình có thể tạo CRITICAL từ trích dẫn có thật nhưng không liên quan; nhãn “validated” có thể gây hiểu nhầm | Thêm kiểm tra/đánh giá hỗ trợ ngữ nghĩa cho hành động tác động lớn; phân biệt khớp nguồn cơ học với xác thực ngữ nghĩa | Probe: RP “Xin chào bạn.” bị gán DISCLOSE_SECRET vẫn qua validator và tạo CRITICAL. Không khẳng định nhà cung cấp thật đã hallucinate |
| F05 | P2 | **Đã sửa một phần:** cảnh báo đang chạy được giữ; báo cáo kết quả còn không thống nhất khi suy giảm | `selectors.ts:32`, `reducer.ts:49`, `ProtectionStatus`, `run.ts:snapshot` đã giữ cảnh báo; `self-test-result.tsx:80` vẫn yêu cầu `!run.degradation`, trong khi `PhoneCallReport` chỉ kiểm tra hỗ trợ bằng chứng | Đã khắc phục mất cảnh báo trong phiên đang chạy. Sau gác máy/đến trang kết quả, cùng run có thể hiện cảnh báo trên điện thoại nhưng mất tóm tắt policy ở mục kết quả riêng | Thống nhất hiển thị quyết định cuối còn có hỗ trợ, kèm nhãn kết quả trước gián đoạn; không coi đó là phân tích mới hoặc bỏ trạng thái báo cáo một phần | Test mới WARNING đạt; kiểm tra inline backend → frontend giữ CRITICAL khi lỗi, rút bằng chứng/thu hồi đồng ý vẫn loại cảnh báo. Phần trang kết quả xác nhận bằng điều kiện mã; cần test DOM cho hai cách xem cùng run degraded |
| F06 | P2 | Đã xác nhận: đầu vào lô thất bại bị lấy khỏi hàng đợi, không tự thử lại; mục tiêu thời gian không tính chờ chu kỳ | `run.ts:244` xóa hàng đợi trước phân tích; bỏ nhịp khi có tác vụ chờ; `deadline_scheduler.ts:39/271`; `degradation.canRetry=true` | Thiếu kết luận kéo dài khi im lặng; tín hiệu khẩn có thể chờ gần 8 giây cộng phân tích/STT; văn bản lỗi cũ có thể rời cửa sổ bốn span mà chưa tạo phát hiện | Thêm một lần thử lại/đưa lại vào hàng đợi có giới hạn cho lô lỗi mới nhất được phép; đo từ transcript sẵn sàng đến UI, gồm chu kỳ; kiểm tra yêu cầu phát hiện khẩn | Timeout giả → không có lời nói mới → thử lại có kiểm soát; phiên bản mới thay bản cũ; đo chu kỳ 3/8 giây |
| F07 | P2 | Giới hạn gán vai trò đã xác nhận; lời nói phức tạp chưa được kiểm tra | Prompt `ac`, `contracts.ts:CandidateFinding`; `validator.ts:326`; cấu trúc observation trong `projection.ts` | Có requester nhưng không có người thực hiện/người nhận; UI không xem được actor/support/provenance; tiếng vọng mic bị gán PU | Giữ các trường actor/support/provenance hiện có trong chẩn đoán/chi tiết bằng chứng UI; làm rõ requester so với speaker/performer trong prompt; thêm tình huống vai trò trước khi mở rộng schema | Đánh giá “người gọi trích lời người dùng”, “người dùng kể lại lời người gọi”, yêu cầu gián tiếp/hành động bên thứ ba; kiểm tra tiếng vọng thật |
| F08 | P2 | Giả thuyết: các nội dung hợp lệ không liên quan có thể tích lũy thành tổ hợp ép buộc | `state_reducer.ts:commit` cộng dồn trạng thái; `policy_engine.ts` tạo tập toàn cục; prompt loại công việc thường lệ; `buildCompactUserPayloadV2_1` giữ 64 phát hiện còn hiệu lực cuối | Tín hiệu khẩn/danh nghĩa cơ quan/hành động cũ có thể kết hợp dù không cùng tình huống/người nhận hoặc dữ kiện xác minh; cảnh báo sai trong tài chính/cơ quan | Thêm tình huống chuyển chủ đề, thanh toán bệnh viện/trường học hợp lệ và xác minh độc lập; chỉ bổ sung kiểm tra quan hệ/hết hạn hẹp nếu lỗi chứng minh cần thiết | Bộ dữ liệu nhiều lượt đánh giá mù với mô hình thật; không suy độ chính xác từ test khớp trích dẫn |
| F09 | P2 | Đã xác nhận: validator và projection không thống nhất điều kiện trích dẫn khớp | `validator.ts:normalizeForQuoteCheck` bỏ khác biệt hoa/thường/dấu câu; `projection.ts:171` yêu cầu chuỗi con chính xác, duy nhất và phân biệt hoa/thường | Đầu ra được core chấp nhận có thể không hiển thị, suy giảm hoặc không công bố policy; phát hiện/trạng thái có thể còn lưu | Xác thực vị trí nguồn chính xác/duy nhất ngay ở validator, hoặc chuẩn hóa quote về đoạn nguồn khớp trước commit | Khác biệt hoa/thường/dấu câu và trích dẫn lặp qua validator → projection → frontend, không chỉ validator |
| F10 | P2 | Đã xác nhận: nhãn chứng minh nhà cung cấp và thao tác hoàn tất chưa phản ánh đầy đủ nguồn/lựa chọn | `run.ts:snapshot` ghi cố định nhãn Google/cờ không có kết luận tính sẵn; dừng liên tục bình thường phát completion không có `user.decision`; `SelfTestResult` kiểm tra lựa chọn end_and_verify | STT giả có thể hiện là Google; gác máy không được ghi trong năng lực/lựa chọn người dùng ở báo cáo; độ trễ vẫn UNKNOWN | Truyền nguồn adapter thật riêng với bằng chứng đã gọi; ghi ý định kết thúc/xác minh của người dùng trước completion bình thường | Adapter giả phải được ghi là giả; gác máy ghi hành động đúng một lần; phân biệt hết hạn với hoàn tất tự động |
| F11 | P2 | Đã xác nhận: timeout cưỡng bức đóng trước khi chờ STT final | Bộ đếm `server.ts:321` gọi `closeAudio` trước `stopContinuous`; dừng bình thường tại `server.ts:330` có chờ final | Có thể bỏ mất lời cuối; phần cuối chưa đầy đủ có thể không được giải thích | Dùng chung đường chờ final có giới hạn cho timeout, vẫn giữ hủy ngay khi thu hồi đồng ý; ghi báo cáo một phần nếu phần cuối chưa final | Final đến trong khoảng chờ timeout so với sau hạn; thu hồi đồng ý không chờ final |

Không sửa hoặc áp dụng bản vá ứng dụng trong lần điều tra lại. F02–F04 **được tái hiện lại trên commit mới** bằng core sản phẩm vừa biên dịch và frontend reducer với extractor giả. F05 được kiểm tra bổ sung: bản sửa cho phiên đang chạy đạt, nhưng điều kiện báo cáo còn lệch. F01 và F06–F11 tiếp tục được xác nhận bằng mã nguồn không đổi hoặc là giả thuyết ghi rõ. Test mới chỉ **thêm** ca giữ WARNING, không sửa/xóa assertion cũ để làm suite đạt.

## 8. Các kiểm thử đã chạy và kết quả

| Lệnh/bằng chứng | Kết quả | Điều được chứng minh |
| --- | --- | --- |
| `cd frontend && ./node_modules/.bin/vitest run` | **283 đạt**, 37 tệp | Hợp đồng UI/domain/mock/adapter/điều khiển thu; gồm ca WARNING khi suy giảm mới tại `self-test-reducer.test.ts:334`. jsdom và provider/media/socket giả |
| `cd backend && npm test` | **65 đạt**, không bỏ qua; build TypeScript đạt | Core, truyền dữ liệu, xác thực, giới hạn frame, ánh xạ STT, hủy, phiên bản cũ, loại fallback, tính toàn vẹn metadata; provider giả |
| `cd frontend && ./node_modules/.bin/vitest run --config vitest.contract.config.ts` | **1 đạt** | Backend sản phẩm → hợp đồng frontend, bằng chứng/CRITICAL/xóa dữ liệu với extractor giả; vẫn chỉ bao phủ span kịch bản final |
| Inline `node --input-type=module`, không tạo tệp | **Các assertion đạt** | F05: CRITICAL vẫn hiệu lực qua lỗi extractor trong snapshot backend và reducer/selector frontend; rút bằng chứng hoặc thu hồi đồng ý loại cảnh báo. F02: backend 2 quyết định/UI 0 sau interim→final. F03: DIRECT còn ACTIVE sau đính chính cùng lô. F04: quote lời chào vẫn tạo CRITICAL khi gán sai taxonomy |
| Đọc điều kiện hiển thị `SelfTestResult`/`PhoneCallReport` và kiểm tra biểu thức trong bộ nhớ | **Xác nhận F05 còn lệch ở báo cáo** | Cùng run có policy được hỗ trợ và degradation: `supportedDecision` của trang kết quả bị chặn bởi `!run.degradation`; không phải kiểm thử DOM trang kết quả |
| Đối chiếu lại hash nguồn lịch sử | Build liên tục: **17 khớp / 6 khác**; smoke trình duyệt: **12 khớp / 12 khác hoặc thiếu** | Bằng chứng provider lịch sử không chứng nhận commit mới |
| Diff/đọc `compose.prod.yaml`, `Caddyfile`, `frontend/Dockerfile` | **Đã kiểm tra tĩnh** | Mặc định model production 3.5, proxy app/API, biến API/WS lúc build, tắt `/live`. Không chạy Docker, mở dịch vụ, đọc ADC hoặc gọi provider |

Các số liệu trên là của **lần điều tra lại tại commit `2f1bdbd`**. Cả môi trường shell và kiểm tra inline báo Node **v22.23.2**, thuộc dải hỗ trợ. Bộ nạp TypeScript trong probe inline ban đầu chưa xử lý import tương đối `./selectors`; đã sửa chương trình trong bộ nhớ rồi chạy lại đầy đủ, không chỉnh mã ứng dụng. Probe khẳng định lỗi vẫn xảy ra nên assertion đạt **không có nghĩa lỗi đã được sửa**.

Lịch sử riêng: lần đánh giá `da4a0aa` đạt 282 test frontend, 65 backend, 1 consumer contract và 3 probe dùng tệp `/tmp`. Lần đó phải cài phụ thuộc và có cảnh báo Node 26.5; các tệp tạm đã xóa. Không dùng các kết quả lịch sử thay cho lần kiểm tra mới.

Không chạy: script có phí, smoke trình duyệt/nhà cung cấp, kiểm tra vật lý/thiết bị đầy đủ, benchmark feasibility. Phụ thuộc feasibility chưa có nên chỉ đọc các test liên quan. Không khẳng định độ chính xác trên quần thể, phân vị độ trễ, chất lượng ASR tiếng Việt hoặc tỷ lệ thành công nhà cung cấp thật từ các kết quả cục bộ này.

## 9. Các thay đổi tiếp theo nhỏ nhất được đề xuất

1. Sửa F02 trước: thống nhất finality giữa công bố backend và bằng chứng UI; thêm consumer contract cho interim ổn định → final, gồm CRITICAL tiếp theo và kết nối lại.
2. Sửa F03 bằng thứ tự thời gian bằng chứng và tìm đích trong cùng lô; kiểm tra đính chính cùng lô/lô sau, cùng actor và đính chính trong lời trích bên thứ ba.
3. Giữ bản sửa cảnh báo đang chạy đã đạt; thống nhất `SelfTestResult` với `PhoneCallReport` để báo cáo vẫn hiện quyết định cuối có hỗ trợ cùng nhãn suy giảm. Thêm một lần thử lại có giới hạn cho lô mới nhất và trạng thái phần cuối chưa đầy đủ dễ thấy.
4. Thay khoảng nghỉ cố định bằng thao tác chuyển lượt người dùng; tách việc chuyển mic khỏi thời gian phát lời người gọi. Giữ thông báo đầu vào theo kịch bản.
5. Tăng độ chặt của việc khớp nguồn tại một ranh giới; thêm phản ví dụ ngữ nghĩa có tác động lớn và các trường hợp actor/tường thuật/phủ định trước khi tuyên bố chất lượng AI đã “validated”.

Các thay đổi này không cần kiến trúc mới. Người gọi thích ứng và truyền âm thanh thật hai người ở `/live` là khả năng bổ sung, không phải bản sửa lỗi đã được chứng minh bởi đánh giá này.

## 10. Câu hỏi chưa được trả lời và kiểm tra vật lý/nhà cung cấp cần có

- **UNKNOWN về cấu hình/khả dụng nhà cung cấp hiện tại:** Compose production mới mặc định 3.5, còn chạy trực tiếp `main.ts` vẫn mặc định 3.1. Cần ghi mô hình ghi đè thực tế, phản hồi Gemini thành công có giới hạn và kết quả Google STT trên đúng commit/build `2f1bdbd`, với cho phép rõ ràng cho yêu cầu có phí. Bao gồm 429, timeout, dữ liệu sai và UI. Không suy ra deployment đã thành công từ mặc định Compose; nguyên nhân HTTP 400 lịch sử của 3.1 vẫn chưa biết.
- **UNKNOWN về trải nghiệm thiết bị tự nhiên:** kiểm tra hội thoại tiếng Việt với tai nghe và loa laptop; đo tiếng vọng, gán vai trò khi chồng tiếng, âm tiết đầu/cuối, mute, quyền bị từ chối/cấp muộn, hạn chế AudioContext/autoplay, thu khi tab nền và gác máy. Bản ghi tổng hợp không trả lời các câu hỏi này.
- **UNKNOWN về độ chính xác ngữ nghĩa:** đánh giá mù phủ định tiếng Việt (“không cần”, điều kiện “nếu không”, phủ định kép), trích dẫn/tường thuật, đính chính, xác minh độc lập, yêu cầu tài chính/cơ quan hợp lệ và chuyển tình huống. Nhãn chuẩn chỉ dành cho bộ đánh giá; ca kiểm tra giữ riêng không được lọt vào prompt/kết quả kịch bản.
- **UNKNOWN về độ mới của kết quả từ đầu đến cuối:** ghi thời điểm thu → phiên bản STT → tiếp nhận theo chu kỳ → mô hình → xác thực → chính sách → hiển thị; kiểm tra final chậm, sửa transcript trong khi suy luận, lô lỗi không có lời nói tiếp và chu kỳ 8 giây. Mục tiêu core ≤2 giây không tính STT/chu kỳ/UI.
- **UNKNOWN về kết nối vào/kết nối lại ở môi trường triển khai hiện tại:** đã có Caddy cho `app.uyyy.tech`/`api.uyyy.tech`, nhưng cần kiểm tra HTTPS/WSS, Origin được phép, API/WS public lúc build, vé xác thực, nối lại sự kiện, lỗi âm thanh và hết hạn quyền chủ phiên trên môi trường thật. Không chạy cấu hình có thể mở rộng bí mật để kiểm tra. `/live` vẫn chưa có RTC thật và bị tắt trong image production.

### Trả lời trực tiếp bốn câu hỏi về luồng/pipeline

1. **Có hội thoại tự nhiên không?** Không. Microphone liên tục cùng các đoạn người gọi cố định, đưa kịch bản vào sau phát và khoảng nghỉ cố định; không chờ người dùng nói xong hoặc phản hồi thích ứng. Thao tác thủ công ở engine cho đầu vào có kiểm soát, chưa phải AI hội thoại.
2. **Kết quả AI thật hay cố định?** Phát hiện/trích dẫn ngữ nghĩa có backend lấy từ trích xuất khi chạy; rủi ro/giải thích/lời khuyên cuối lấy từ chính sách xác định bằng mã và mẫu KB. Văn bản người gọi là đầu vào kịch bản. Timeline giả lập định sẵn kết quả. Việc gọi provider thật tại commit mới chưa xác minh; mặc định Compose 3.5 không phải bằng chứng đã gọi. F02 vẫn có thể ngăn quyết định đến UI.
3. **Phân tích người nói nào?** Trích xuất ngữ nghĩa thấy người gọi RP theo kịch bản máy chủ và PU từ mic/văn bản nhập. STT chỉ thấy microphone/âm thanh người dùng tải lên thủ công. Người nói được gán theo nguồn; actor yêu cầu do mô hình gán; người thực hiện/người nhận không có trường riêng trong hợp đồng.
4. **Pipeline thực tế là gì?** PCM mic → WS có phân quyền → Google streaming STT → span PU chuẩn hóa, cùng kịch bản RP sau đoạn phát → trích xuất compact Gemini v2.1 có trạng thái và lịch chạy → kiểm tra hợp đồng/bằng chứng → state reducer → rủi ro theo quy tắc → sự kiện backend → kiểm tra nguồn/reducer/báo cáo frontend. Pipeline này không đổi. Khi provider lỗi, bản sửa mới giữ cảnh báo đang chạy còn có hỗ trợ và đồng thời báo thiếu phân tích mới; phần trang kết quả của F05 vẫn cần thống nhất.
