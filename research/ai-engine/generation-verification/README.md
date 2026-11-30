# Reproduce the resumed generation research

Read [the report](../10_generation_verification.md). All source is research-only. No application changes, billing changes or hidden capture. Synthetic fixtures only. Human annotation review remains outstanding.

## Offline

From the isolated research worktree root:

```powershell
Push-Location feasibility-tests
node --import tsx --test ../research/ai-engine/generation-verification/*.test.ts
node node_modules/typescript/bin/tsc -p ../research/ai-engine/generation-verification/tsconfig.json --noEmit
node --import tsx ../research/ai-engine/generation-verification/replay_historical.ts
Pop-Location
python research/ai-engine/generation-verification/analyze.py research/ai-engine/generation-verification/results/1796026861056
python research/ai-engine/generation-verification/analyze.py research/ai-engine/generation-verification/results/1796027082564
```

## Live — consumes quota and potentially paid credit

Do not repeat automatically. These commands create new timestamped raw artifacts. Existing32+8 requests are complete. Current runner supports both stages; the original first-stage runner bytes are archived under its results/source directory. Check current source/fixtures before claiming exact reproduction of an older run.

```powershell
$env:CALLSHIELD_ENV_FILE='C:/LEARNING/fintech-hackathon-research/feasibility-tests/.env'
Push-Location feasibility-tests
# 32-request K0/K3 stage:
node --import tsx ../research/ai-engine/generation-verification/run.ts
# Separate 8-request adaptive memory stage:
node --import tsx ../research/ai-engine/generation-verification/run.ts --memory-followup
Pop-Location
```

The key is loaded externally and is never archived. Each run snapshots loaded runtime, core, package lock, KB, input dataset, prior state and reviewed annotations, then records request bodies and raw responses. No gold labels enter the request. Hash checks fail if any source changes while running. Never edit a benchmark while it is in flight. Model3.5, minimal thinking, temperature0,1536output allowance,12s diagnostic timeout,5s spacing, no retries; stop on400/401/402/403/429.

Interpret metrics with the report: successful structured output is not semantic correctness; accepted subfindings in a rejected response are not delivered; empty positive outputs are misses. Historical semicolon replay success is distinct from zero adapter changes on new outputs. Actual billing is not available through this test harness.
