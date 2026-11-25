# Problem discovery and opportunity decision

Research cutoff is 26 November 2026. This decision follows the market, competitor and winner reports. Scores are analyst judgments. They are not survey results or model predictions.

## Evidence synthesis

**Market relevance is established.** Vietnam's 2026 digital economy and payment activity are growing, with substantial local-language AI usage. These trends create a setting for financial-work assistance. They do not determine the size of a supplier-verification software market. [2026 country report](https://services.google.com/fh/files/misc/vietnam_e_conomy_sea_2026_report.pdf)

**The fraud mechanism is established.** A law firm's case account describes a textile importer sending US$280,000 after an attacker impersonated its Vietnamese supplier and changed the requested beneficiary. The firm says identifying details are altered. It is a professional case narrative, without public forensic records or representative frequency data. It supports the account-switch mechanism and relevance to Vietnam-linked trade. Transferability to domestic Vietnamese SME buyers remains a hypothesis. [Case account, published June 2025 and updated November 2026](https://harris-sliwoski.com/blog/the-bank-account-switch-scam-what-to-do-before-and-after-it-happens-to-you/)

**The missing-context mechanism is acknowledged locally.** MoMo's July 2026 announcement describes manipulation occurring through messages and calls before the financial transaction becomes visible. SIMO's 2026 workflow warns on known suspicious recipients. These sources support investigating business context before payment authorization. [MoMo](https://www.momo.vn/tin-tuc/thong-bao/momo-va-bo-cong-an-dong-hop-tac-day-lui-lua-dao-8893), [SIMO](https://vietnamnet.vn/en/vietnam-anti-fraud-banking-system-blocks-177-million-in-suspicious-transfers-2519899.html)

**Competition is substantial.** SePay/Casso already provide finance automation, and Trustmi/nsKnox already provide cross-system payment security or supplier bank validation. The opportunity concerns a local workflow and implementation proposition. Its uniqueness and demand require testing. [SePay](https://sepay.vn/agents), [Casso](https://casso.vn/), [Trustmi](https://www.trustmi.ai/), [nsKnox](https://nsknox.net/)

## Five opportunities

| Opportunity | User and desired outcome | Proposed opportunity boundary | Main evidence and uncertainty |
|---|---|---|---|
| Supplier payment verification | Vietnamese SME finance employee and approving owner | Resolve conflicting supplier payment instructions before authorizing a transfer | Account-switch cases and cross-channel context support the mechanism. Domestic frequency and adoption unknown. [Cases](https://harris-sliwoski.com/blog/the-bank-account-switch-scam-what-to-do-before-and-after-it-happens-to-you/) |
| Consumer scam-request triage | Digital payment user | Interpret an unfamiliar request and establish a safe next step | Local warnings support the threat. Incumbent coverage, mobile friction and false reassurance constrain the opportunity. [Zalopay 2026](https://zalopay.vn/khuyen-cao-zalopay-canh-bao-lua-dao-tai-chinh-nhan-dien-nhanh-phong-tranh-hieu-qua-8356) |
| Merchant payment exception resolution | Multichannel merchant | Resolve underpayments, ambiguous references and disputed orders | Routine matching and financial queries are already available. Exception workload is unmeasured. [SePay](https://sepay.vn/agents), [Casso](https://casso.vn/) |
| Microbusiness cash-flow assistant | Microbusiness owner | Convert financial records into a short-term spending plan | Existing reporting and finance assistants overlap. Sparse data undermines prediction quality. [Casso](https://casso.vn/), [MoMo](https://www.momo.vn/tro-thu-tai-chinh) |
| Fintech support evidence assistant | Support analyst | Gather consistent transaction evidence and reduce dispute-handling effort | Pending-transaction help confirms the workflow. Internal data and labels are inaccessible for a short prototype. [MoMo help](https://www.momo.vn/hoi-dap/tai-khoan-bi-tru-tien-nhung-giao-dich-dang-cho-xu-ly) |

## Scoring method

Each of nine criteria receives 1–5, equally weighted. A score of 5 indicates a strong fit with this hackathon objective, 3 a mixed fit, and 1 a weak fit. Frequency scores consider the underlying user task and observed risk events separately. Competitive-gap scores reflect existing coverage and uncertainty. Feasibility assumes four builders, 48 hours and access to one paid model API, with financial operations simulated.

| Opportunity | Severity | Frequency | Market relevance | Competitive gap | AI necessity | Innovation | Feasibility | Demo potential | Impact | Total /45 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Supplier payment verification | 5 | 3 | 5 | 3 | 4 | 3 | 5 | 5 | 4 | **37** |
| Consumer scam-request triage | 5 | 3 | 5 | 2 | 4 | 3 | 3 | 5 | 4 | **34** |
| Merchant payment exceptions | 3 | 5 | 5 | 2 | 3 | 2 | 5 | 4 | 4 | **33** |
| Microbusiness cash-flow assistant | 3 | 5 | 5 | 2 | 2 | 2 | 4 | 3 | 3 | **29** |
| Support evidence assistant | 3 | 5 | 4 | 3 | 4 | 3 | 2 | 4 | 4 | **32** |

### Rationale for every score

| Criterion | Supplier verification | Consumer triage | Merchant exceptions | Cash flow | Support evidence |
|---|---|---|---|---|---|
| Severity | 5. A diverted supplier payment can be large and difficult to recover | 5. Loss and credential compromise can be severe | 3. Errors affect revenue and service, usually bounded per order | 3. Poor planning creates pressure, with many contributing causes | 3. Delays affect customer confidence and staff effort |
| Frequency | 3. Invoice review recurs. Fraudulent bank changes are less frequent and local incidence is unknown | 3. Suspicious requests recur, but use requires noticing and sharing them | 5. Matching occurs with every paid order. Ambiguous subset unknown | 5. Owners make cash decisions regularly | 5. Support teams handle repeated cases |
| Relevance | 5. 2026 payment growth and cross-channel fraud fit the problem | 5. Current warnings and SIMO confirm relevance | 5. Payment growth increases operational activity | 5. Embedded finance and business tools are active | 4. A real operational task with weaker public local measurement |
| Gap | 3. Local supplier-specific workflow unverified, with strong global alternatives | 2. Wallets, nTrust and banks already protect parts of the journey | 2. SePay/Casso/POS tools cover many cases | 2. Incumbents provide reporting and assistance | 3. Potential internal gaps, with limited visibility |
| AI necessity | 4. Varied Vietnamese messages and scans require flexible extraction and interpretation. Exact comparisons use rules | 4. Contextual language and mixed media resist simple keyword rules | 3. AI helps ambiguity. Standard reference/amount matching is deterministic | 2. Arithmetic and simple forecasts often need conventional methods | 4. Unstructured conversation/evidence summarization is useful |
| Innovation | 3. Local workflow composition, with global overlap | 3. Context-specific action is differentiated if evidenced | 2. Exception assistant is an incremental extension | 2. Established assistant category | 3. Evidence-aware handoff can improve operations |
| Feasibility | 5. Uploads, seeded supplier records and approval state suffice for an end-to-end demo | 3. Native phone access and trusted threat feeds are difficult | 5. Synthetic events and order records suffice | 4. Easy interface, harder reliable financial claims | 2. Synthetic internal tooling is less credible without partner data |
| Demo | 5. Show an ordinary invoice with one consequential bank change and its resolution | 5. A realistic manipulated request is immediately understandable | 4. Exception resolution is clear but familiar | 3. Forecast benefits are less immediate | 4. Time saved is clear with a credible baseline |
| Impact | 4. Faster verified decisions and fewer unsafe approvals are measurable in controlled tasks | 4. Safer decisions measurable, real avoided losses harder to attribute | 4. Task time and completion measurable | 3. Business outcomes require longitudinal observation | 4. Case handling time measurable with real access |

The rationales synthesize the cited evidence in the preceding tables and the competitor matrix. All proposed effectiveness and feasibility values are judgments.

### Sensitivity and decision confidence

Supplier verification leads by three points over consumer triage. Reducing its frequency and gap scores by one point each produces 35, leaving a narrow lead. Reducing severity by one further point creates a tie. Increasing consumer feasibility by two points produces 36. The recommendation is moderately robust for a hackathon and remains sensitive to local workflow validation.

If structured ERP data already identifies every relevant conflict, a conventional approval workflow may provide most of the value. A real test must compare that baseline with AI extraction of varied evidence. If customers cannot supply a trustworthy supplier record, onboarding and independent verification become the core dependency.

## Selected problem

### Target persona

**Linh**, a composite persona for research, works in finance or purchasing at a Vietnamese wholesale, distribution or online retail SME. She receives invoices and payment instructions as email attachments, scans and messages. An owner approves consequential payments. The company retains supplier details in a spreadsheet or business application. These traits are assumptions to recruit against, with no invented interview quotations or transaction volumes.

### Current journey

1. A known supplier sends an invoice or reminder.
2. Linh checks amount, order and due date across messages and records.
3. The request includes payment details, sometimes different from the established record.
4. She decides whether to trust the change, asks a colleague, or contacts the supplier.
5. She prepares the payment for the owner's approval.
6. The authorized person completes the transfer in the banking application.
7. A discrepancy may only surface when the supplier asks for payment again.

This journey is reconstructed from published bank-switch accounts. Its exact prevalence and interfaces in domestic Vietnam need observation. [Case evidence and current safeguards](https://harris-sliwoski.com/blog/the-bank-account-switch-scam-what-to-do-before-and-after-it-happens-to-you/)

### Specific pain and root cause

The employee must decide whether a payment instruction is consistent with an established business relationship while its evidence is scattered across unstructured documents and separate records. A plausible invoice can preserve amount and timing while redirecting the beneficiary. Verification is vulnerable when the employee uses a phone number or email introduced by that same request. [Account-switch mechanism](https://harris-sliwoski.com/blog/the-bank-account-switch-scam-what-to-do-before-and-after-it-happens-to-you/)

The root cause combines fragmented business context, mutable supplier master data, incomplete independent verification and social pressure to pay. AI addresses the unstructured-evidence burden. Deterministic comparison and human authorization address the consequential decision.

### Existing workaround and gap

The employee manually compares invoices and supplier records, calls a previously known contact, pauses the payment, and seeks another approval. These are established safeguards. Bank device protection and known-recipient warnings add complementary controls. Specialized global payment-security tools also address the problem. The remaining candidate gap is a readily usable Vietnamese SME workflow combining evidence comparison, independent verification, and a durable approval record. Local availability, affordability and superiority require trials. [Safeguards](https://harris-sliwoski.com/blog/the-bank-account-switch-scam-what-to-do-before-and-after-it-happens-to-you/), [bank warnings](https://vietnamnet.vn/en/vietnam-anti-fraud-banking-system-blocks-177-million-in-suspicious-transfers-2519899.html), [Trustmi](https://www.trustmi.ai/), [nsKnox](https://nsknox.net/)

### Problem statement

> Vietnamese SME finance employees struggle to verify changed supplier payment instructions because messages, invoices and previously verified beneficiary records sit in separate places, resulting in slow approvals and a risk of misdirected payments. Existing tools reviewed do not establish a readily usable Vietnamese SME workflow that joins those facts and records independent verification before approval.

The final sentence describes an observed documentation gap. It remains a product hypothesis until account-level trials and SME interviews confirm it.

### Desired outcome and primary success metric

The employee obtains a traceable payment decision, with exact conflicting facts, a verification task using a pre-established contact, and owner approval bound to the reviewed beneficiary and amount.

**Primary MVP metric** is the rate of correctly completed payment-review tasks within two minutes, with correct decisions defined by independently prepared case ground truth and mandatory verification for conflicting or missing beneficiary data. Proposed target is at least 90% on a held-out synthetic set.

Pair this with unsafe-approval rate, unnecessary-escalation rate and median time against a manual checklist baseline. Synthetic performance describes controlled task quality. It does not estimate fraud prevented in production. Detailed metric definitions are in [the MVP plan](07_mvp_execution_plan.md).

## Validation plan and evidence limits

| Hypothesis | Smallest credible validation | Proposed go/no-go rule | Current status |
|---|---|---|---|
| The workflow exists in domestic SMEs | Observe recent invoice-payment tasks with five Vietnamese owners/AP employees. Use redacted artifacts | At least three show fragmented evidence or changed/missing supplier details in real work | Pending interviews |
| Verification costs meaningful time or creates avoidable ambiguity | Time the same redacted cases using current tools and a manual checklist | Establish a baseline, then demonstrate at least 40% median reduction with equal decision quality | Pending baseline |
| Trusted contact and bank records can be maintained | Inspect source and update process for supplier data | Every pilot case can identify a pre-established contact or move to initial supplier onboarding | Pending field check |
| AI improves the required evidence intake | Compare manual entry, OCR/rules and model extraction on unseen layouts | Improve critical-field exact match or task time without increasing unsafe approvals | Pending evaluation |
| Local delivery is differentiated | Trial Casso/SePay and request Vietnam-specific documentation from direct security vendors | Demonstrate a specific unmet workflow or integration advantage | Pending account-level comparison |
| A buyer values the product | Show working prototype and conduct pricing discovery | Obtain a concrete pilot commitment and identify the budget owner | Pending customer research |

These thresholds are proposed research gates, with a small directional sample. They are not statistical market validation. No external outreach or messages were sent.

## Phase IV closeout

**Findings.** Supplier payment verification has the strongest combined severity, task coherence, feasible scope and demonstration potential among the five options. AI has a specific role in varied evidence intake.

**Implications.** Build one payment-review workflow. The proposal must make known records, uncertainty and independent verification visible.

**Unanswered questions.** Domestic workflow frequency, trusted-record availability, competitor account-level coverage and willingness to pay remain pending.

**Assumptions.** Four builders and 48 hours. User-provided artifacts and seeded records support the demonstration. Live bank access adds no necessary proof of the core review value.

**Next phase.** Design the complete product around this problem statement, with a small feature set and explicit human authority.
