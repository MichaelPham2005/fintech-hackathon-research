# Wire the merged phone UI to continuous protection

The owner requested preserving the incoming UI proposal while connecting the already verified continuous backend. The current Git merge is unresolved in two components. Use incoming workspace and phone components as the visual baseline, then integrate runtime behavior explicitly.

1. Preserve the merged phone call/warning/report screens, outer evidence and AI panels, accessibility and responsive CSS. Resolve conflicts with live backend ownership intact.
2. Extract the working continuous engine-test controller into one reusable hook. Use it from the diagnostic page and production phone controls. Keep generated audio, persistent PCM streaming, consent, cancellation and bounded session behavior shared.
3. Wire phone start/end/restart to actual backend sessions. Enable real microphone and caller-audio controls. Consume the existing validated WebSocket run for warnings, quotes, evidence and reports. Unsupported scenarios must never masquerade as live analysis.
4. Keep diagnostics in the diagnostic page or explicit technical detail view. Preserve the merged UI's concise phone reports. Avoid adding debug panels to the phone.
5. Add integration regressions for real-mode start/hangup/restart, warning actions, mic/audio controls and transport failures. Run merged UI unit tests, backend tests, typechecks, lint/format, builds and browser checks.
6. Update documentation and local deployment. Preserve unrelated staged merge changes and the existing untracked handoff folder. Keep Git merge state explicit until commit is requested.
