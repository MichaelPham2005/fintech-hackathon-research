# Verified winning project benchmarks

Research cutoff is 26 November 2026. Eleven projects below have award evidence. Most won 2024 competitions, with Chrome results announced after submissions closed. MirrorHR and Casso-payOS are older benchmarks retained for lived-user research and Vietnamese fintech execution. Award labels preserve the source wording.

## Verification method and coverage

Google's official 21 November 2024 announcement verifies seven selected Gemini API competition projects. Official platform articles provide deeper implementation details for three of them. Chrome's organizer-managed Devpost announcement verifies the two selected Chrome awards, corroborated by each project page and repository. Microsoft directly verifies MirrorHR's grand prize. Nhân Dân independently reports Casso-payOS's first prize and names the organizers. [Google announcement](https://developers.googleblog.com/announcing-the-winners-of-the-gemini-api-developer-competition/), [Chrome results](https://googlechromeai.devpost.com/updates/32899-and-the-winner-is), [Microsoft](https://news.microsoft.com/source/features/innovation/a-way-to-bring-peace-of-mind-and-sleep-to-parents-whose-children-suffer-seizures-wins-microsoft-hackathon/), [Nhân Dân](https://nhandan.vn/trao-giai-cuoc-thi-digitrans-smart-city-nam-2023-post784489.html)

LinkedIn content search and the BrowseGraph creator's profile were attempted as discovery routes, returning HTTP 403 and 999. They did not yield usable participant-post evidence. Google Solution Challenge's old winners URLs redirect to a community homepage. Its June 2024 article identifies finalists before judging and therefore does not verify winners. The September 2026 Google AI Agents Challenge engineering article anonymizes teams and cannot verify named awards. These entries are excluded from the eleven-project count. [LinkedIn discovery attempt](https://www.linkedin.com/search/results/content/?keywords=Gemini%20API%20Developer%20Competition%20winner), [finalist-only article](https://developers.googleblog.com/5-years-of-innovation-student-developers-solving-real-world-problems-using-google-tech/), [anonymized 2026 analysis](https://developers.googleblog.com/4-engineering-patterns-behind-the-strongest-ai-agents-challenge-submissions/)

AWS and OpenAI official discovery pages, MLH, GitHub search and YouTube were also investigated. No additional named top award from those routes was verified to the same standard. GitHub searches returned unrelated products named Prospera and a later Jayu project. Name similarity was insufficient to link them to the winners. Public demos are linked below. The analysis uses published workflows and technical descriptions, with video-only behavior unverified.

## Award and learning matrix

| Winning project | Competition and exact award | Problem | AI innovation | Differentiator and lesson | Award evidence |
|---|---|---|---|---|---|
| Jayu | Gemini API Developer Competition 2024, Best Overall App | Users must operate across many computer applications | Visual understanding and application interaction | Connect context to an observable action | [Google](https://developers.googleblog.com/announcing-the-winners-of-the-gemini-api-developer-competition/) |
| Vite Vere / Real Lives | Same competition, Most Impactful App and People's Choice Award | People with cognitive disabilities need support completing daily tasks | Visual context and personalized step-by-step prompting | Assistance supports user independence | [Google](https://developers.googleblog.com/announcing-the-winners-of-the-gemini-api-developer-competition/) |
| Prospera | Same competition, Most Useful App and Best Flutter App | Sales representatives need feedback during calls | Gemini audio analysis and coaching | Fits a real professional workflow | [Google](https://developers.googleblog.com/announcing-the-winners-of-the-gemini-api-developer-competition/), [Flutter](https://medium.com/flutter/71377810fd26) |
| Gaze Link | Same competition, Best Android App | People with ALS face severe communication barriers | Gemini 1.5 Flash reconstructs a sentence from a few words and context | Demonstrates a large reduction in input effort | [Android](https://android-developers.googleblog.com/2024/11/gaze-link-wins-best-android-app-gemini-api-developer-competition.html) |
| Trippy | Same competition, Best Firebase App | Travel planning and in-trip information are fragmented | Contextual Gemini recommendations and receipt processing | An integrated trip context connects inputs and actions | [Firebase](https://firebase.blog/posts/2024/11/gemini-competition-best-firebase-app) |
| ViddyScribe | Same competition, Best Web App | Visually impaired users need useful video descriptions | Gemini 1.5 Pro video analysis and timed descriptions | Real user research shapes the output format | [Chrome](https://developer.chrome.com/blog/video-accessibility-gemini-competition) |
| Outdraw AI | Same competition, Most Creative App | Players seek a distinctive social drawing experience | AI visual recognition participates in game mechanics | AI's contribution is immediately legible in a demo | [Google](https://developers.googleblog.com/announcing-the-winners-of-the-gemini-api-developer-competition/) |
| Mochi | Google Chrome Built-in AI Challenge 2024, Best ‘Real-World’ App, Chrome Extension | Reading disabilities, ADHD and dyslexia create reading friction | Local Gemini Nano text adaptation | Privacy and controls are embodied in the workflow | [Organizer](https://googlechromeai.devpost.com/updates/32899-and-the-winner-is), [project](https://devpost.com/software/mochi-6i7vuk) |
| BrowseGraph | Same Chrome challenge, Best Hybrid AI App, Chrome Extension | Browsing history is hard to recall and connect | Browser summarization, retrieval and cloud graph transformation | Persistent context enables repeated use | [Organizer](https://googlechromeai.devpost.com/updates/32899-and-the-winner-is), [project](https://devpost.com/software/browsegraph) |
| Casso-payOS | DigiTrans Smart City 2023, First Prize | Businesses need integrated payment operations | Award source does not establish an AI component | Vietnamese business value and working finance workflows matter | [Nhân Dân, 25 November 2023](https://nhandan.vn/trao-giai-cuoc-thi-digitrans-smart-city-nam-2023-post784489.html) |
| MirrorHR | Microsoft Global Hackathon 2019, Grand Prize | Parents lose sleep monitoring a child for seizures | Anomaly alerts and an evolving ML/data-insight approach | A first-hand problem and concrete benefit anchor the story | [Microsoft, 11 September 2019](https://news.microsoft.com/source/features/innovation/a-way-to-bring-peace-of-mind-and-sleep-to-parents-whose-children-suffer-seizures-wins-microsoft-hackathon/) |

## Reverse engineering the selected projects

### 1. Jayu

**User and problem.** A computer user moves among browsers, editors, music and other applications to complete tasks.

**Verified concept and workflow.** Google describes a personal assistant interpreting visual information, interacting with application interfaces and translating in real time. The Gemini API is documented. Exact Gemini version, operating-system automation framework, permission model, repository and deployment architecture remain unverified because historical project pages now redirect.

**Architecture reconstruction, interpretation.** Screen/application context feeds a visual model, which proposes interface actions. An automation layer applies actions and the user sees the changed application. That decomposition is an inferred architecture from the described behavior.

**Demo lesson.** Show one cross-application task reaching completion. For fintech, expose the human confirmation required before an action with financial consequences. General computer control creates unnecessary risk for our bounded MVP. [Award and description](https://developers.googleblog.com/announcing-the-winners-of-the-gemini-api-developer-competition/), [officially linked demo](https://www.youtube.com/watch?v=shnW3VerkiM)

### 2. Vite Vere / Real Lives

**User and problem.** People with cognitive disabilities need help performing ordinary tasks while building independence.

**Verified workflow and technology.** Visual understanding and prompting produce personalized step-by-step guidance through the Gemini API. The official announcement supports that behavior. Model version, backend, repository, evaluation sample and clinical outcomes were not verified.

**Architecture reconstruction, interpretation.** Visual/task input and user context lead to one actionable instruction, followed by further guidance as the task progresses.

**Demo lesson.** Make the user's next action clear and manageable. A payment reviewer similarly needs an exact conflict and a trusted verification step. Avoid assuming that an awarded accessibility app has proven clinical efficacy. [Announcement](https://developers.googleblog.com/announcing-the-winners-of-the-gemini-api-developer-competition/), [demo](https://www.youtube.com/watch?v=yul0L5YWBp0)

### 3. Prospera

**User and problem.** Sales representatives often receive coaching after an interaction, when the chance to improve that call has passed.

**Verified implementation.** A Flutter desktop interface integrates phone calls through Dart FFI, ffigen and the PJSIP C library. Snippets of audio feed the Gemini Python SDK, which returns coaching during and after calls. The official Flutter account identifies these components. Exact model version and measured revenue uplift are unverified.

**Architecture.** Call audio capture → backend/model audio analysis → feedback to the representative → post-call report. Flutter provides the interface and native call integration.

**Demo lesson.** Place assistance at the decision moment in an existing job. For our product, reviewing the supplier request just before approval provides the same temporal relevance. Real-time telephony would add major integration and consent dependencies to a short fintech build. [Technical account](https://medium.com/flutter/71377810fd26), [demo](https://www.youtube.com/watch?v=ZTFKbhmGcUo)

### 4. Gaze Link

**User and problem.** A person with ALS may have very limited motor and verbal communication.

**Verified implementation.** Android and ML Kit Face Detection support eye-based input. Gemini 1.5 Flash uses a caretaker's question and a few input words to generate an intended sentence. The example “hot AC two” becomes a full request to lower the air-conditioning temperature. English, Spanish and Chinese were documented at publication.

**Architecture.** Eye-derived keywords + conversation context → Gemini sentence proposal → communication interface. The precise eye-tracking algorithm and clinical evaluation remain unverified.

**Demo lesson.** Measure reduced user effort on a recognizable task. In finance, model-generated text must remain a proposal when meaning could affect an authorization. [Official model and workflow](https://android-developers.googleblog.com/2024/11/gaze-link-wins-best-android-app-gemini-api-developer-competition.html), [demo](https://www.youtube.com/watch?v=y_U1vkEC9PA)

### 5. Trippy

**User and problem.** Travelers coordinate plans, accommodation, events, receipts and destination information across tools.

**Verified implementation.** Firebase Auth, Firestore, Cloud Storage, Cloud Functions and FCM are documented alongside Gemini. The article names Maps, Eventbrite, Amadeus, Booking.com, OpenExchangeRates, HenleyPassportIndex and REST Countries integrations. This records the organizer's description of the submitted project. It does not establish those APIs' current access or our eligibility.

**Architecture.** An authenticated active-trip record contextualizes recommendations, chat, uploaded receipts and third-party data. The exact Gemini version and credentials/access arrangements were not disclosed.

**Demo lesson.** Shared context makes multiple steps feel like one product. Our equivalent is a single payment case linking request, invoice, supplier record, verification and decision. Broad travel feature count provides little guidance for a 48-hour scope. [Technical account](https://firebase.blog/posts/2024/11/gemini-competition-best-firebase-app), [demo](https://www.youtube.com/watch?v=Rbh7CWsF1C8)

### 6. ViddyScribe

**User and problem.** Visually impaired viewers need timely, useful audio descriptions. Existing output formats can miss their needs.

**Verified implementation.** Users select a sample or upload a video, limited at publication to 100 MB and two minutes. Gemini 1.5 Pro generates context-sensitive descriptions and reformats timestamps and descriptions consistently. Google's article explicitly states that the creators worked with people with disabilities.

**Architecture.** Video upload → multimodal analysis → description/timestamp formatting → accessible output. Speech generation and deployment specifics were not fully documented.

**Demo lesson.** A specific audience and polished result can differentiate an existing category. Use an evidence card whose wording and source locations have been tested with actual finance employees. [Official review](https://developer.chrome.com/blog/video-accessibility-gemini-competition), [demo](https://www.youtube.com/watch?v=MsN_YbwviUU)

### 7. Outdraw AI

**User and problem.** Social-game players want an engaging drawing challenge.

**Verified concept.** Players draw something fellow humans can recognize while trying to confuse AI visual recognition. Gemini participates in the central game mechanic. Exact model version, runtime architecture and award-time repository were not verified.

**Architecture reconstruction, interpretation.** Drawing input → human guesses and AI recognition → game result.

**Demo lesson.** Make AI's contribution visible in seconds. Our equivalent is extracting a beneficiary from a screenshot and showing the exact discrepancy against the established record. Entertainment mechanics do not establish fraud-detection credibility. [Award and workflow](https://developers.googleblog.com/announcing-the-winners-of-the-gemini-api-developer-competition/), [demo](https://www.youtube.com/watch?v=e16IQA1GGw4)

### 8. Mochi

**User and problem.** Readers with different cognitive needs struggle with complex web content and rigid presentation.

**Verified implementation.** The project describes a JavaScript/HTML/CSS extension using Gemini Nano and Chrome's Prompt API to chunk and adapt content. Controls offer different simplification levels, spacing, font and presentation modes. The public repository includes content, popup and background scripts. The inspected background script contains mode-specific system prompts. Claims of model fine-tuning were not supported by the inspected files.

**Architecture.** User-selected webpage content and adaptation settings → local model prompting → transformed page presentation. The historical installation guide requires experimental browser setup and substantial model storage, illustrating deployment friction. Current browser requirements require fresh documentation.

**Demo lesson.** Embed the interaction where the problem occurs and make user control visible. In our MVP, a browser upload page is more dependable than an experimental on-device deployment. [Project and award](https://devpost.com/software/mochi-6i7vuk), [repository](https://github.com/tanhanwei/mochi), [inspected source](https://github.com/tanhanwei/mochi/blob/main/background.js)

### 9. BrowseGraph

**User and problem.** Knowledge workers lose track of information across browsing history and tabs.

**Verified implementation.** The project uses pglite/pgvector for local storage, Gemini Nano for local classification/summarization, ReactFlow for graph visualization and cmdk for search. The repository's sequence diagram also includes a cloud graph transformer. The inspected page-graph-transformer calls a Gemini Flash wrapper using structured generation and a schema. Exact wrapper model version remains unverified.

**Architecture.** Page content → local relevance/summarization → local index → cloud graph transformation → local graph storage and display. The README contains broad locality language alongside a cloud stage. Its claim that exported data is non-sensitive is not established by a technical privacy audit.

**Demo lesson.** Persistent records create context that an empty chatbot lacks. Describe every external data flow accurately and make cloud processing visible in finance. Our supplier master data should use deterministic relationships, with vector retrieval added only if needed. [Organizer award](https://googlechromeai.devpost.com/updates/32899-and-the-winner-is), [project](https://devpost.com/software/browsegraph), [repository](https://github.com/talperetz/browsegraph), [inspected transformer](https://github.com/talperetz/browsegraph/blob/main/src/lib/agents/page-graph-transformer.ts)

### 10. Casso-payOS

**User and problem.** Businesses need payment processes linked to everyday financial operations.

**Verified award and concept.** Nhân Dân reports the project won first prize at DigiTrans Smart City on 25 November 2023, with the organizers named and a VND50 million prize. The article identifies the concept as a payment operating system. Current payOS and Casso documentation show payment links, business finance workflows and automation, but these current capabilities cannot all be attributed to the 2023 submission.

**Architecture.** The award-time architecture and AI component remain unverified. Current public payment documentation describes application-created payment links and payment-status/webhook integration.

**Demo lesson.** Vietnamese judges can recognize concrete payment-operation value and a commercial path. PayOS is also a current adjacent competitor. Learning from its workflow requires a distinct supplier-verification problem. [Award evidence](https://nhandan.vn/trao-giai-cuoc-thi-digitrans-smart-city-nam-2023-post784489.html), [current payOS](https://payos.vn/), [documentation](https://payos.vn/docs/)

### 11. MirrorHR

**User and problem.** Parents monitor a child for seizure risk through the night, affecting their sleep and confidence. The founding family experienced this directly.

**Verified implementation.** Microsoft describes wearable-to-mobile anomaly alerts, an Azure FHIR server for biometric data and video logs, and Power BI visualization. The article mentions ML techniques and plans to generate stronger insights as data accumulates. It does not disclose the exact anomaly model or clinical accuracy.

**Architecture.** Wearable observations → mobile alert → parent response, with longitudinal data retained for clinician/parent insight.

**Feasibility lesson.** The source says 29 participants worked for about three months. Its human-centered research is relevant, while its build resources exceed our planning assumption. A finance demo should show one person's task becoming safer and easier, without presenting simulated outcomes as proven loss prevention. [Microsoft award and account](https://news.microsoft.com/source/features/innovation/a-way-to-bring-peace-of-mind-and-sleep-to-parents-whose-children-suffer-seizures-wins-microsoft-hackathon/)

## Winning patterns and their application

These patterns are interpretations of selected winners, with selection bias toward publicly documented Google competitions. The sample does not prove causal determinants of winning.

| Pattern | Supporting projects | Application to our challenge | Verification during our build |
|---|---|---|---|
| A precise user and task make value understandable | ViddyScribe, Gaze Link, MirrorHR | One finance employee reviewing one supplier payment | User can explain the problem and intended result in one sentence |
| Context changes AI from generic advice into task assistance | Prospera, Trippy, BrowseGraph | Use the actual request, invoice, prior supplier record and approval context | Remove prior records and measure what capability is lost |
| AI has an observable input-to-output contribution | Outdraw, Gaze Link, ViddyScribe | Extract facts from varied Vietnamese evidence and point to their source | Compare model extraction with a manual and rules-only baseline |
| The result fits the user's existing workflow | Prospera, Mochi, Casso-payOS | Review, independent verification and owner approval in one case | Complete the full case without copying answers among tools |
| Output format and controls matter as much as model capability | Vite Vere, ViddyScribe, Mochi | Concise evidence and a human-controlled next step | Users correctly distinguish unresolved, rejected and approved cases |
| Privacy claims must match actual architecture | Mochi, BrowseGraph | Disclose which document data reaches a model provider | Inspect network calls and storage against the notice |
| A complete narrow flow supports a compelling demonstration | Jayu, Prospera, Casso-payOS | Request arrives, conflict appears, verifier resolves, owner decides | Run the flow live plus an ordinary legitimate example |

The 2026 Google engineering article reinforces bounded tool access, concurrent independent work, uniform fallback validation and inexpensive deterministic checks before model calls. It supplies contemporary architecture lessons without adding named winners to this benchmark. [2026 engineering analysis](https://developers.googleblog.com/4-engineering-patterns-behind-the-strongest-ai-agents-challenge-submissions/)

## Phase III closeout

**Findings.** Eleven awards are verified. Relevant winners connect a specific user's context to a visible task outcome. Most sources lack independent quantitative impact evaluation.

**Implications.** Choose an opportunity with a clear input, evidence comparison, human action and completed result. Include a legitimate case and a failure path.

**Unanswered questions.** Our formal judging rubric and sponsor-access requirements remain unknown. No benchmark predicts a Champion award.

**Assumptions.** A 3–5 minute demo with measured task performance and clear provenance will make the proposed value assessable.

**Next phase.** Score the remaining problem spaces and select one, accounting for incumbent overlap and local validation gaps.
