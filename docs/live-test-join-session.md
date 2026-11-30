# Second-device Join Session

The /live/join/[inviteToken] route validates a one-time invitation through LiveTestService. Generated QR/link invitations now target this route using the human-readable code; the service also accepts its opaque invitation token. Existing /live?invite=<code> links and the short-code entry form redirect to it.

Validation is non-consuming. The page shows a loading status, then only the short code, participant count, second-device role, and the next required action. Server actions project full service responses into public invite summaries and actor-scoped joined summaries; other participant identifiers, transcripts, observations, evidence, policy and authorization data are omitted. Metadata does not include invitation credentials or session details.

“Kiểm tra thiết bị” explicitly claims the second slot and opens the existing simulated preparation checklist. Neither loading nor this action requests microphone permission or starts AI. Browser capability detection checks API availability without calling media APIs. The page omits the generic simulation badge and explains independent consent before AI. Device checks stay unverified.

The guest's join idempotency key is saved before claiming. Tab-scoped storage retains only that key and actor credentials, allowing reload or a lost response to recover the same participant from the service. It does not independently store participant state. Validation and actor summaries refresh from the service every two seconds. A fresh browser cannot reuse another guest's redeemed invite. “Rời phiên” leaves the guest without cancelling the creator's session. The authority retains two stable identities; a third cannot replace a departed guest through the same invitation.

| Error                          | Primary recovery                                                        |
| ------------------------------ | ----------------------------------------------------------------------- |
| Expired invitation             | Enter a new invitation on /live                                         |
| Redeemed invitation            | Enter a new invitation on /live                                         |
| Full room                      | Create a different session                                              |
| Invalid or replaced invitation | Re-enter the short code                                                 |
| Cancelled session              | Create a new session                                                    |
| Service busy                   | Retry validation or actor restoration                                   |
| Unsupported environment        | Copy the link for a supported browser, with a manual selection fallback |
| Offline                        | Reconnect and retry; online events also restore validation              |

All errors have a clear title, a one-sentence explanation and a secondary exit. Invitation errors never generate risk observations or policy decisions. An expired invitation and a cancelled session are distinguished by the service; cancellation takes precedence over expiry. Invite validation remains independent of AI health. Guest departure also works after a temporary disconnection, preserving the already-invalidated consent epoch.

The shared shell, feedback EmptyState, Card, Badge, Button, Skeleton, execution badge and device summary provide the layout. Unit tests cover all eight error variants, non-consuming validation, explicit and duplicate claims, reload/lost-response recovery, expiry, safe summaries, guest departure and browser capability checks. Browser tests cover 390px and desktop layout, loading, keyboard activation, concurrent claims, redeemed/invalid/cancelled invites, offline recovery and absence of media access. Output stays under .cache/.

The in-memory mock authority remains scoped to one server process. Restarting it invalidates saved invitations and credentials. Calls, real microphone capture and consent collection are subsequent features.

The shared preparation checklist is now [Device and Audio Check](live-device-check.md), with simulated permission/input, a local output cue and actor-scoped readiness persistence.
