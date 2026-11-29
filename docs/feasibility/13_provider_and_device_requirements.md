# Provider and device requirements

Official references checked during this session:

- [Model](https://aistudio.google.com/docs/models/gemini-3.1-flash-lite): selected ID and structured output supported; minimal-thinking requests have returned successful responses.
- [Terms](https://aistudio.google.com/docs/terms): unpaid content can be used for improvement and human review. Do not submit sensitive, personal or confidential content. Paid service does not mean zero retention. Age, region and client eligibility require review before release.
- [Limits](https://aistudio.google.com/docs/rate-limits): limits are project-specific; view active limits in AI Studio. Billing and quotas were not changed.

Gemini is configured locally. Never paste credentials into chat. For replacement use https://aistudio.google.com/apikey and set GEMINI_API_KEY in the ignored feasibility-tests/.env. Verify with npm run check:creds. The bounded 20-case stateful run uses about 111 requests; runner estimated paid cost is approximately $0.041, with unverified pricing assumptions.

LiveKit is not configured. Follow feasibility-tests/docs/feasibility/08_webrtc_feasibility.md, start npm run bench:webrtc, and use two consenting participants with fictional speech. Test speaker, earpiece and headphones separately. Record device, browser, route, n/N noticed, T0/T1/T2/T3a/T3b and clock synchronization uncertainty. Revoke during buffering and inference and verify no late warning. Physical onset requires human observation.

The replay uses full-utterance completion as a T0 proxy; this may underestimate delay from earliest sufficient evidence. It cannot establish the physical product latency gate.
