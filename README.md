# CallShield VN

This repository keeps the application areas separate:

- [`frontend/`](frontend/) — Next.js application, tests, documentation and POC.
- [Single-browser Self-Test backend](backend/README.md) — fixed caller turns, typed or spoken replies, Gemini findings, and private WebSocket results.
- [Compose configuration](compose.yaml) — builds and starts the frontend and backend as independent services.

To run the frontend, see its [README](frontend/README.md) and run the commands
from the `frontend/` directory. Git metadata and repository-level GitHub Actions
remain at the repository root.
