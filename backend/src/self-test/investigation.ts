import { createHash } from "node:crypto";
import type { CompiledKnowledgeBase } from "../ai-core/kb_compiler.js";
import {
  createCuratedInvestigationTools,
  createInvestigationWorkflow,
  emptyInvestigationKnowledge,
  type InvestigationRecord,
  type InvestigationRequest,
  type ReadOnlyInvestigationTool,
  validateInvestigationKnowledge,
  type InvestigationQuery,
} from "../ai-core/investigation_workflow.js";

/** One physical job and one latest pending request, independent of fast extraction admission. */
export class RunInvestigationCoordinator {
  private readonly records: InvestigationRecord[] = [];
  private readonly fingerprints = new Map<string, string>();
  private active?: {
    request: InvestigationRequest;
    controller: AbortController;
    task: Promise<void>;
  };
  private pending?: InvestigationRequest;
  private closed = false;
  private readonly tools: readonly ReadOnlyInvestigationTool[];

  constructor(
    private readonly options: {
      kb: CompiledKnowledgeBase;
      current: (request: InvestigationRequest) => boolean;
      publish: (record: InvestigationRecord) => void;
      tools?: readonly ReadOnlyInvestigationTool[];
      budgetMs?: number;
    },
  ) {
    if (
      !Number.isFinite(options.budgetMs ?? 1500) ||
      (options.budgetMs ?? 1500) <= 0
    )
      throw new Error("Invalid investigation budget");
    this.tools = options.tools ?? createCuratedInvestigationTools(options.kb);
  }

  snapshot() {
    return structuredClone(this.records).map((record) => {
      if (
        record.status !== "complete" ||
        validateInvestigationKnowledge(
          this.options.kb,
          record.input as InvestigationQuery,
          record.knowledge,
        )
      )
        return record;
      return {
        ...record,
        status: "obsolete" as const,
        errorCode: "CITATION_INVALID" as const,
        explanation: undefined,
        knowledge: emptyInvestigationKnowledge(this.options.kb.kbVersion),
      };
    });
  }

  private publish(record: InvestigationRecord) {
    if (this.closed) return;
    const index = this.records.findIndex((item) => item.id === record.id);
    if (index < 0) this.records.push(structuredClone(record));
    else this.records[index] = structuredClone(record);
    while (this.records.length > 12) {
      const removed = this.records.shift()!;
      for (const [key, id] of this.fingerprints)
        if (id === removed.id) this.fingerprints.delete(key);
    }
    this.options.publish(structuredClone(record));
  }

  submit(request: InvestigationRequest) {
    if (this.closed || !this.options.current(request)) return;
    const kb = this.options.kb;
    const fingerprint = createHash("sha256")
      .update(
        JSON.stringify([
          request.decision.decisionId,
          request.record.input,
          [...kb.facts.values()],
          [...kb.routes.values()],
          [...(kb.sources?.values() ?? [])],
        ]),
      )
      .digest("hex");
    if (this.fingerprints.has(fingerprint)) return;
    this.fingerprints.set(fingerprint, request.record.id);
    this.invalidate();
    this.publish(request.record);
    if (this.active) this.pending = request;
    else this.start(request);
  }

  /** Retain terminal traces but remove obsolete explanations from the live run. */
  invalidate() {
    if (this.closed) return;
    if (this.active) {
      this.active.controller.abort();
      this.markTerminal(
        this.active.request.record.id,
        "obsolete",
        "OBSOLETE_INPUT",
      );
    }
    if (this.pending) {
      this.markTerminal(this.pending.record.id, "obsolete", "OBSOLETE_INPUT");
      this.pending = undefined;
    }
    for (const record of [...this.records]) {
      if (record.status === "complete")
        this.markTerminal(record.id, "obsolete", "OBSOLETE_INPUT");
    }
  }

  private markTerminal(
    id: string,
    status: "obsolete" | "cancelled" | "failed",
    errorCode: "OBSOLETE_INPUT" | "CANCELLED" | "INVESTIGATION_TIMEOUT",
  ) {
    const record = this.records.find((item) => item.id === id);
    if (record?.status === "complete" && status !== "obsolete") return;
    if (
      !record ||
      ["obsolete", "cancelled", "failed", "skipped", "unavailable"].includes(
        record.status,
      )
    )
      return;
    const next = structuredClone(record);
    next.status = status;
    next.errorCode = errorCode;
    next.completedAt = new Date().toISOString();
    next.timings = { ...next.timings, totalMs: Math.max(0, Date.now() - Date.parse(next.startedAt)) };
    next.explanation = undefined;
    next.knowledge = emptyInvestigationKnowledge(this.options.kb.kbVersion);
    for (const call of next.toolCalls) {
      if (call.status !== "running") continue;
      call.status = "cancelled";
      call.errorCode = errorCode;
      call.completedAt = next.completedAt;
      call.latencyMs = Math.max(
        0,
        Date.parse(next.completedAt) - Date.parse(call.startedAt),
      );
    }
    this.publish(next);
  }

  private start(request: InvestigationRequest) {
    const controller = new AbortController();
    const job = { request, controller, task: Promise.resolve() };
    this.active = job;
    job.task = (async () => {
      // Yield so the already-issued fast alert reaches its event channel first.
      await new Promise<void>((resolve) => setImmediate(resolve));
      if (this.closed || controller.signal.aborted) return;
      if (!this.options.current(request)) {
        this.markTerminal(request.record.id, "obsolete", "OBSOLETE_INPUT");
        return;
      }
      const timeout = setTimeout(() => {
        controller.abort();
        this.markTerminal(request.record.id, "failed", "INVESTIGATION_TIMEOUT");
      }, this.options.budgetMs ?? 1500);
      try {
        const workflow = createInvestigationWorkflow({
          kb: this.options.kb,
          tools: this.tools,
          signal: controller.signal,
          current: () => !this.closed && this.options.current(request),
          publish: (record) => {
            if (
              !this.closed &&
              !controller.signal.aborted &&
              this.options.current(request)
            )
              this.publish(record);
          },
        });
        await workflow.invoke({ request });
        if (!controller.signal.aborted && !this.options.current(request))
          this.markTerminal(request.record.id, "obsolete", "OBSOLETE_INPUT");
      } catch {
        const record = this.records.find(
          (item) => item.id === request.record.id,
        );
        if (record && !this.closed && !controller.signal.aborted) {
          this.publish({
            ...record,
            status: "failed",
            errorCode: "TOOL_FAILED",
            completedAt: new Date().toISOString(),
            explanation: undefined,
            knowledge: emptyInvestigationKnowledge(this.options.kb.kbVersion),
          });
        }
      } finally {
        clearTimeout(timeout);
      }
    })().finally(() => {
      if (this.active !== job) return;
      this.active = undefined;
      const pending = this.pending;
      this.pending = undefined;
      if (pending && !this.closed) {
        if (this.options.current(pending)) this.start(pending);
        else this.markTerminal(pending.record.id, "obsolete", "OBSOLETE_INPUT");
      }
    });
  }

  /** Completion keeps a report. Revocation/deletion removes all private investigation records. */
  close(purge = false) {
    if (this.closed) {
      if (purge) {
        this.records.length = 0;
        this.fingerprints.clear();
      }
      return;
    }
    this.active?.controller.abort();
    if (this.active)
      this.markTerminal(
        this.active.request.record.id,
        "cancelled",
        "CANCELLED",
      );
    if (this.pending)
      this.markTerminal(this.pending.record.id, "cancelled", "CANCELLED");
    this.pending = undefined;
    this.closed = true;
    if (purge) {
      this.records.length = 0;
      this.fingerprints.clear();
    }
  }
}
