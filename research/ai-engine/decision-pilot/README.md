# Gemini Decision 1 versus Gemini 3.5 Flash-Lite

Research-only bounded comparison authorized by the user. Read REPORT.md for measured findings and the limitations. Production code, thresholds, extractor and application are untouched.

## Local verification (no provider calls)

From the isolated worktree root:

```powershell
Push-Location feasibility-tests
node --import tsx --test ../research/ai-engine/decision-pilot/pilot.test.ts
node node_modules/typescript/bin/tsc -p ../research/ai-engine/decision-pilot/tsconfig.json --noEmit
Pop-Location
python research/ai-engine/decision-pilot/analyze.py research/ai-engine/decision-pilot/results/1796025393992
```

## Live reproduction — consumes quota and potentially paid credit

Do not rerun automatically. Every invocation makes up to40 fresh calls and creates a timestamped directory, with stop on billing/quota/auth/config errors and no retries.

```powershell
$env:CALLSHIELD_ENV_FILE='C:/LEARNING/fintech-hackathon-research/feasibility-tests/.env'
Push-Location feasibility-tests
node --import tsx ../research/ai-engine/decision-pilot/run.ts
Pop-Location
```

The API key stays outside the archive. `results/<timestamp>/source/` holds the exact loaded scripts, independent labels, plan and source datasets. `inputs.json` holds the exact fictional prefixes. `raw.json` holds request bodies and responses without credentials, including failures; `manifest.json` holds hashes/configuration. Additional recent-window annotation was independently prepared before that reviewer examined outputs, separately from the pre-request frozen annotation, and is archived with the analysis.

Decision uses POST `https://generativelanguage.googleapis.com/v1beta/decisions`. Flash uses `generateContent`, minimal thinking and a JSON schema for the same answer map. API instructions: https://aistudio.google.com/docs/decisions-api . Paid-list estimates use $0.10/M input for Decision; $0.30/M input and $2.50/M output/thinking for Flash. Free-versus-paid project status and actual bill are not established.

No gold fields, case IDs, scenario tags, expected severity or future utterances enter the request. The question bank is deliberately bounded to four concepts and one governing assertion per concept; it is not a full replacement for the production multi-finding contract. All new fixture content is fictional; no private conversations were processed.
