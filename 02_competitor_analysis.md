# Competitor intelligence

Research cutoff is 26 November 2026. Current Vietnamese product pages and 2026 announcements receive priority. Product availability was checked through public documentation. No account-level product trials were performed.

## Competitive structure

Wallets compete for consumer payment and financial engagement. Merchant software competes for financial operations. Bank security protects account access and transaction authorization. Dedicated B2B payment-security vendors compete directly with supplier verification. International payment networks provide infrastructure and possible distribution. These relationships determine which capabilities our opportunity must exceed.

## Vietnamese products

### MoMo

**Positioning and target users.** MoMo describes itself as an AI financial assistant serving consumers and businesses. Its current website offers transfers, bills, spending management, group funds, credit products from partners, and financial services. A user typically links a bank, completes identity verification, chooses a task, and authorizes it within MoMo. [Current product](https://www.momo.vn/), [AI positioning](https://www.momo.vn/tro-thu-tai-chinh)

**What it built.** The AI page describes chat-based expense recording, spending monitoring, invoice-image extraction, merchant promotion suggestions, and AI-assisted lending from partners. Its security help describes historical transaction analysis and blocking abnormal transactions. The 9 July 2026 announcement names real-time risk scoring, FlashMark with eKYC, and graph analysis linking accounts, devices, and IP addresses. These are provider-documented capabilities. [AI workflows](https://www.momo.vn/tro-thu-tai-chinh), [security help](https://www.momo.vn/hoi-dap/momo-co-nhung-co-che-gi-de-phong-chong-lua-dao-va-lay-cap-tai-khoan), [2026 security announcement](https://www.momo.vn/tin-tuc/thong-bao/momo-va-bo-cong-an-dong-hop-tac-day-lui-lua-dao-8893)

**Strengths and gaps.** Payment distribution, first-party history, and institutional cooperation are substantial advantages. The July announcement explicitly describes financial transactions as the late stage of manipulation originating in messages and calls. The sources reviewed do not demonstrate a supplier-specific review that compares a new invoice beneficiary against an SME's previously verified master record and resolves that change through independent approval. This is a documentation gap and a candidate workflow gap. MoMo's advertised accuracy and algorithm counts lack a published independent test protocol, so they are excluded from our efficacy comparison. [MoMo's account of the context gap](https://www.momo.vn/tin-tuc/thong-bao/momo-va-bo-cong-an-dong-hop-tac-day-lui-lua-dao-8893)

**Lesson.** Expense chat, invoice extraction, and anomaly alerts have incumbent overlap. Differentiation must join evidence into a specific decision and complete its verification workflow.

### Zalopay

**Positioning and workflow.** Zalopay emphasizes reward-based payment, transfers inside Zalo chat, bills, QR acceptance, and partner financial products. Users can discuss and transfer within an established messaging interface. Its merchant workflow supports payment receipt and confirmation. [Official product](https://zalopay.vn/)

**2026 capabilities.** Zalopay Box, described on 20 May 2026, announces received payments at checkout to reduce phone checking and confusion. From 1 March 2026 the company describes app protection that stops operation on unsafe devices, including root/jailbreak and other forms of interference. Its 13 April 2026 warning covers impersonation and psychological manipulation. Public integration documentation describes merchant payments, callbacks, and payment-status queries. [Box](https://zalopay.vn/loa-bao-nhan-tien-zalopay-box-giai-phap-cho-tieu-thuong-8389), [device controls](https://zalopay.vn/thong-bao-zalopay-nang-cap-bao-mat-theo-thong-tu-77-8302), [scam warning](https://zalopay.vn/khuyen-cao-zalopay-canh-bao-lua-dao-tai-chinh-nhan-dien-nhanh-phong-tranh-hieu-qua-8356), [developer documentation](https://docs.zalopay.vn/)

**Strengths and gaps.** Messaging distribution, merchant acceptance, and point-of-sale confirmation are strengths. AI models for the proposed supplier-request workflow were not documented in the reviewed material. The reviewed Box workflow confirms money received. It does not document the provenance review of an outgoing supplier instruction. Verification friction, transaction search, and support experiences appear in public feedback, with limited representativeness.

**Lesson.** Treat chat payments and payment speakers as existing alternatives. A future product should attach its review to a business decision that precedes transfer.

### Other domestic competitors and partners

| Product and positioning | Target user, problem, and documented workflow | Technology/AI documented | Strength and remaining question | Lesson and relationship | Evidence |
|---|---|---|---|---|---|
| VNPAY, payment and banking technology provider | Consumers, banks, merchants. QR, online gateway, POS/SoftPOS, transaction speakers, invoicing and digital documents | Payment infrastructure and NFC are public. Supplier-context AI is unverified | Broad acceptance and bank app distribution. Supplier bank-change approval is not established by this source | Indirect competitor and potential distributor. Routine acceptance is crowded | [VNPAY](https://vnpay.vn/) |
| Viettel Money, digital financial ecosystem | Consumers and merchants, including Mobile Money users. eKYC, transfers, bills, gateway, agent-assisted access | eKYC and payment tools documented. Relevant LLM or supplier-verification AI unverified | Telecom and physical-agent workflow. Product-specific coverage and 2026 access conditions require account checks | Indirect competitor. Design for users with varying digital access | [Viettel Money](https://viettelmoney.vn/) |
| ShopeePay, commerce-linked wallet | Shoppers and merchants. QR, Shopee commerce, essential bills, SPayLater | Wallet workflows documented. Relevant AI details unverified | Embedded commerce and rewards. Independent supplier approval workflow unverified | Indirect competitor. Users favor tasks within their commerce context | [ShopeePay](https://shopeepay.vn/) |
| Banking applications and SIMO | Payment customers. Warn before sending to accounts reported as suspicious. User chooses whether to proceed | Shared suspicious-account data. This source does not establish an LLM component | Banks own authorization and recipient information. Coverage snapshot was 12 banks on 25 May 2026. A newly used account may lack historical flags | Essential complementary protection. Direct SIMO access is unverified | [SBV briefing coverage](https://vietnamnet.vn/en/vietnam-anti-fraud-banking-system-blocks-177-million-in-suspicious-transfers-2519899.html) |
| nTrust, NCA anti-scam application | Individual users. Check/filter suspicious phone numbers and harmful websites | Current landing page is sparse. NCA survey coverage documents threat databases and reporting | Community threat intelligence. API access, coverage, and supplier-record comparison unverified | Contextual scam triage must exceed lookup and education | [nTrust](https://ntrust.vn/), [NCA coverage](https://vietnamnews.vn/society/1689079/online-frauds-caused-744-million-in-damages-in-2024.html) |
| SePay, merchant payment infrastructure and AI tools | Businesses, accountants, developers. Bank events, payment gateways, order confirmation, virtual accounts, Vietnamese financial queries | MCP, CLI, Skills, scoped permissions, sandbox payment simulation, read tools and logs documented | Combines bank data and workflows. Generic financial queries and matching are already provided. Independent supplier-change verification is not demonstrated on reviewed pages | Close adjacent competitor and possible integration partner | [SePay](https://sepay.vn/), [agents](https://sepay.vn/agents), [API index](https://developer.sepay.vn/llms.txt) |
| Casso/payOS, business finance automation | SMEs and enterprises. Incoming/outgoing workflows, multi-bank data, AI cash-flow reports, budgets and approvals, invoice automation | Casso Table is labelled beta AI reporting. Casso Xpense is beta. Several ERP/paperless tools are labelled forthcoming | Finance workflow and bank data distribution. Specific supplier provenance control must be tested in account-level trials | Close adjacent competitor. A report-chat concept has weak whitespace | [Current Casso portfolio](https://casso.vn/) |

A product labelled beta or forthcoming is not counted as generally available. Undated live pages are recorded as observed on the research cutoff and are not assigned invented launch dates.

## Global benchmarks and direct B2B competition

| Company/product | Positioning, users, pain, and workflow | Public technology and strengths | Limitation or unanswered question | Lesson | Evidence |
|---|---|---|---|---|---|
| Ant International / Alipay+ | Wallet and merchant infrastructure. Partner wallets connect to merchant acceptance, cross-border services and wallet tools | Public menu includes GenAI Cockpit, financial-grade AI PaaS, Trust Score, and Agentic Mobile Protocol. These are partner products | Alipay+ and domestic Alipay have different offerings. Vietnamese access and deployment for our use case are unverified | Network scale and partner intelligence are powerful. Avoid assigning Alipay+ capabilities to every Alipay deployment | [Alipay+](https://www.alipayplus.com/), [GenAI Cockpit](https://www.alipayplus.com/wallet-tech/genai-cockpit/), [Trust Score](https://www.alipayplus.com/trust-score/) |
| Stripe Radar | Merchants and platforms. Payment/account risk evaluation, rules, review and dispute tools | AI/network signals and APIs documented. Current page describes use with other processors and account fraud | Does not establish access to Vietnamese domestic bank beneficiary records or our supplier history | Compare using today's broad Radar scope. Payment scores alone cannot authenticate a supplier instruction | [Radar](https://stripe.com/radar), [docs](https://docs.stripe.com/radar) |
| PayPal Fraud Protection | Merchants using advanced credit/debit checkout. Enable filters in business account, simulate impact, review recommendations | Adaptive ML, real-time filters, dashboards. Documentation updated 17 August 2026 | Described eligibility depends on checkout integration/account. Vietnam-specific access was not tested | Simulate policy impact before enabling controls | [Official docs](https://developer.paypal.com/docs/checkout/advanced/customize/fraud-protection/) |
| Wise | Cross-border financial service and marketplace seller payouts. Receive local Amazon payouts and convert/manage currencies | Documented currency/payout workflow. Relevant supplier-fraud AI unverified | Receiving account availability and country eligibility vary. Two guessed security URLs resolved to unrelated help articles and were excluded from security claims | Cross-border transfer functionality is adjacent to verification, with different access constraints | [Wise](https://wise.com/), [Amazon payouts](https://wise.com/help/articles/2968914/how-do-i-receive-money-from-amazon-with-wise) |
| Revolut | Candidate global banking/scam-protection benchmark | Official news and help pages returned HTTP 403 in this session | Specific product workflow and current AI capabilities could not be verified. Excluded from capability scoring | A well-known brand is insufficient evidence for a feature claim | [Attempted official news](https://www.revolut.com/news/revolut_introduces_ai_powered_feature_to_protect_customers_from_card_scams/) |
| Trustmi | Direct competitor for business payment security. Combines vendors, email, documents, ERP/AP and payment flows before execution | Describes behavioral AI, agentic diligence, native integrations, vendor management, fraud/error detection and a payment safety brake | Its broad capabilities overlap our candidate. Vietnamese SME coverage, exact local bank validation, pricing and onboarding were not verified | Cross-system payment verification already exists globally. Local workflow and delivery model must establish value | [Trustmi](https://www.trustmi.ai/) |
| nsKnox PaymentKnox | Direct competitor for AP/AR and bank payment protection, with SMB positioning also present | Global/adaptive account validation, master-data protection, payment scanning, certificates, multilingual AI Agent Caller | Authoritative validation and automated callbacks are stronger than a basic document checker. Specific Vietnamese availability and cost unverified | Preserve master-data integrity and independent verification. Automated callback is not a unique differentiator | [nsKnox](https://nsknox.net/) |
| Eftsure | Candidate direct payment-verification competitor | Website retrieval failed certificate validation | Current features and Vietnam coverage remain unverified and are excluded from the matrix | Record the failed verification. Obtain documentation before making a product comparison | [Attempted website](https://eftsure.com/) |

## Public user experience research

We read the first 50 most-recent reviews in each Vietnamese App Store feed, 100 entries total, and the three displayed review excerpts on each English-language Google Play listing. App Store feed dates span a very short recent window. Google Play excerpts are algorithm-selected and the page locale was English/United States. Neither sample estimates population prevalence. Reviews describe users' allegations and perceptions. Accounts, transaction outcomes, and support resolutions were not independently verified. [MoMo App Store feed](https://itunes.apple.com/vn/rss/customerreviews/id=918751511/sortby=mostrecent/json), [Zalopay App Store feed](https://itunes.apple.com/vn/rss/customerreviews/id=1112407590/sortby=mostrecent/json), [MoMo Google Play](https://play.google.com/store/apps/details?id=com.mservice.momotransfer&hl=en), [Zalopay Google Play](https://play.google.com/store/apps/details?id=vn.com.vng.zalopay&hl=en)

| Theme | Concrete public observations | Classification and evidence weight | Implication |
|---|---|---|---|
| Reliability during a payment | MoMo Google Play, 8 November 2026, reports inconsistent operation while others wait in line. App Store entry titled “Tệ”, 23 November, reports lag, heat and app exit during payment | Functional/usability. Recurs in this small cross-platform sample | Display durable task state, timeout recovery and a manual path. [Play](https://play.google.com/store/apps/details?id=com.mservice.momotransfer&hl=en), [App Store](https://itunes.apple.com/vn/rss/customerreviews/id=918751511/sortby=mostrecent/json) |
| Verification friction | MoMo “Phiền”, 23 November 2026, complains about repeated facial verification on a VND10,000 transfer. Zalopay Play, 19 June 2026, complains about national-ID limitations and support | Usability/access. Different situations. Does not prove controls are technically unnecessary | Add review friction where facts justify it and explain the reason. [MoMo feed](https://itunes.apple.com/vn/rss/customerreviews/id=918751511/sortby=mostrecent/json), [Zalopay Play](https://play.google.com/store/apps/details?id=vn.com.vng.zalopay&hl=en) |
| Support and unresolved status | MoMo “Chặn giao dịch”, 23 November 2026, describes a suspected-transfer block and unsuccessful phone verification. Zalopay “x”, 23 November, says a request remains processing after a year. Zalopay June Play excerpt mentions long waits | Trust/support. Recurring complaint class within the sample, outcomes unverified | A review should produce evidence, a named next action and a visible resolution state. [MoMo feed](https://itunes.apple.com/vn/rss/customerreviews/id=918751511/sortby=mostrecent/json), [Zalopay feed](https://itunes.apple.com/vn/rss/customerreviews/id=1112407590/sortby=mostrecent/json), [Play](https://play.google.com/store/apps/details?id=vn.com.vng.zalopay&hl=en) |
| Payment/refund uncertainty | MoMo 22 November entries describe an uncredited top-up and installment liability after cancellation | Functional/financial risk. Separate isolated issues | Maintain an auditable record. Insufficient evidence to rank a widespread refund opportunity. [Feed](https://itunes.apple.com/vn/rss/customerreviews/id=918751511/sortby=mostrecent/json) |
| Transaction search | Zalopay Play, 31 July 2026, praises overall use but complains about transaction-history search | Usability. One detailed observation | Search is a research question, with low standalone validation. [Play](https://play.google.com/store/apps/details?id=vn.com.vng.zalopay&hl=en) |
| Convenience and satisfaction | Most entries in both short App Store samples praise transfers, features, promotions or usability. Detailed positive MoMo review on 23 November describes smooth transfers | Positive counterevidence. Short comments contain little task detail | Preserve fast routine workflows when adding verification. [MoMo feed](https://itunes.apple.com/vn/rss/customerreviews/id=918751511/sortby=mostrecent/json), [Zalopay feed](https://itunes.apple.com/vn/rss/customerreviews/id=1112407590/sortby=mostrecent/json) |

Text was coded by meaning rather than star rating. One MoMo complaint was rated five stars. A one-line accusation without details was excluded from pain validation. No representative evidence of inadequate personalization or missing supplier checks was found in these consumer reviews. They support interaction design requirements, while the supplier problem relies on incident evidence and requires SME research.

Reddit discovery links were found during initial search. Recent Vietnamese discussions with sufficient detail were not successfully verified. Facebook groups were discoverable but no authenticated public conversation sample was obtained. Vietnamese primary provider pages and news incident coverage supplemented the review sample. These limitations remain in the source register.

## Feature gap matrix

**D** means documented in reviewed sources. **P** means partial or adjacent support. **B** means beta/forthcoming as labelled. **U** means unverified in reviewed sources. U is not evidence of absence. Every column refers to the official sources above.

| Capability | MoMo | Zalopay | Bank/SIMO | SePay | Casso | Trustmi | nsKnox | Candidate opportunity |
|---|---|---|---|---|---|---|---|---|
| Payment execution/receipt infrastructure | D | D | D | D | D | P | P | Integrate through established providers later |
| Expense entry or financial AI queries | D | U | U | D | B | P | U | Substantial incumbent overlap |
| Automatic merchant payment confirmation | P | D | P | D | D | P | P | Weak standalone whitespace |
| Device/identity protection | D | D | D | P | U | P | P | Complement existing controls |
| Historical recipient/transaction risk | D | U | D | P | U | D | D | Retain useful external warnings when access is proven |
| Invoice/document processing | D | U | U | P | D/B | D | P | Extraction alone is insufficient |
| Cross-system supplier payment investigation | U | U | U | U | U | D | D | Global competition exists |
| Protect supplier master bank records | U | U | U | U | U | D | D | Versioned local record and approval evidence |
| Independent vendor callback workflow | U | U | U | U | U | P | D | Human recorded verification first |
| Vietnamese screenshot/invoice review tied to SME approval | U | U | U | U | U | U | U | Candidate local delivery gap to test |
| Hackathon-accessible payment simulation | U | D in docs | U | D | D for payOS documentation requires follow-up | U | U | Simulation is sufficient for a review demo |

## Competitive gaps and consequences

1. **Supplier-instruction context in local finance work.** Vietnamese sources demonstrate payment and finance tools, while a combined supplier-history review remains unverified. Pursue account-level tests before claiming feature absence.
2. **Vietnamese SME onboarding and evidence formats.** A concise upload/review flow may suit organizations with sparse master data and informal messages. Pricing advantage, local coverage advantage and adoption are hypotheses.
3. **Actionable uncertainty.** A review can identify an exact conflicting account and require independent verification while preserving ordinary processing. This is a measurable workflow proposition.
4. **Evidence continuity across handoffs.** Preserve source spans, master-data version, verifier and approver. Consumer complaints motivate clearer status but do not validate SME willingness to pay.

## Phase II closeout

**Findings.** Generic financial chat, receipt confirmation, and recipient risk are well represented. Direct global vendors already solve cross-system payment fraud and supplier bank validation.

**Implications.** The candidate advantage must be Vietnamese SME workflow fit, rapid setup, precise evidence and measured review outcomes. Technical novelty and a durable moat are unproven at prototype stage.

**Unanswered questions.** Do Casso and SePay account-level workflows already handle the selected exception? Do Trustmi/nsKnox offer suitable Vietnamese SME access? What independent verification can local SMEs maintain?

**Assumptions.** A focused demonstrator can establish feasibility and user value without live bank access. It cannot establish market demand or broad fraud efficacy.

**Next phase.** Use verified competition winners to choose demo and trust patterns, then score product opportunities using these competitive findings.
