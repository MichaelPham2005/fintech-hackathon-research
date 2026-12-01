# Engine test implementation

Approved design adds a separate /engine-test page for scripts, typed input, microphone replies, actual transcript, evidence, policy output and processing traces. Reuse the current private session and provider adapters. Local tracing is the initial implementation. Cloud LangSmith integration is deferred.

1. Add failing backend tests for bounded trace records, provider errors, token usage and deletion on revocation. Implement metadata-only trace collection and owner-only retrieval with Zod validation.
2. Add strict outgoing event validation using the existing event contract. Exercise malformed output and the normal production event stream.
3. Add the independent test page and component tests. Reuse private session creation, client, microphone and reducer. Display actual transcripts, observations, evidence, decisions and trace metadata. No stored fixture verdicts.
4. Run backend and frontend regression suites, typechecks, lint, formatting, contract and browser checks. Build and run Docker services with the new page.
5. Document trace meaning, limits, setup and reproducibility. Record measured verification and outstanding provider limitations.

Preserve inherited changes and historical artifacts. No new paid experiments are required for the page implementation.
