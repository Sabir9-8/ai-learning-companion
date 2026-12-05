import { describe, expect, it } from "vitest";
import {
  computeTransition,
  createInitialRunState,
  RunAlreadyCompletedError,
} from "@/lib/fsm";

describe("Deterministic Tutoring FSM", () => {
  it("awards Demonstrated Understanding on Turn 1 correct answer", () => {
    const state = createInitialRunState();
    const decision = computeTransition(state, "CORRECT");
    expect(decision).toEqual({
      nextTurnCount: 1,
      nextHintCount: 0,
      nextClarificationUsed: false,
      nextStatus: "COMPLETED",
      action: "SUMMARY_ONLY",
      understandingLevel: "Demonstrated Understanding",
    });
  });

  it("allows one neutral clarification in Turn 1 without lowering Demonstrated Understanding", () => {
    const s0 = createInitialRunState();
    const t1 = computeTransition(s0, "MISSING_INFO");
    expect(t1.action).toBe("CLARIFY");
    expect(t1.nextClarificationUsed).toBe(true);
    expect(t1.nextHintCount).toBe(0);
    expect(t1.nextStatus).toBe("ACTIVE");

    const s1 = {
      ...s0,
      turnCount: t1.nextTurnCount,
      hintCount: t1.nextHintCount,
      clarificationUsed: t1.nextClarificationUsed,
      status: t1.nextStatus,
    };

    const t2 = computeTransition(s1, "CORRECT");
    expect(t2.action).toBe("SUMMARY_ONLY");
    expect(t2.understandingLevel).toBe("Demonstrated Understanding");
    expect(t2.nextStatus).toBe("COMPLETED");
  });

  it("caps hints at Hint 1 when a clarifying question was used in Turn 1", () => {
    const s0 = createInitialRunState();
    const t1 = computeTransition(s0, "MISSING_INFO");
    expect(t1.action).toBe("CLARIFY");

    const s1 = {
      ...s0,
      turnCount: t1.nextTurnCount,
      hintCount: t1.nextHintCount,
      clarificationUsed: t1.nextClarificationUsed,
      status: t1.nextStatus,
    };

    const t2 = computeTransition(s1, "PARTIALLY_CORRECT");
    expect(t2.action).toBe("HINT_1");
    expect(t2.nextHintCount).toBe(1);
    expect(t2.nextStatus).toBe("ACTIVE");

    const s2 = {
      ...s1,
      turnCount: t2.nextTurnCount,
      hintCount: t2.nextHintCount,
      status: t2.nextStatus,
    };

    // Turn 3 non-correct must reveal solution (never Hint 2)
    const t3 = computeTransition(s2, "INCORRECT");
    expect(t3.action).toBe("REVEAL_SOLUTION");
    expect(t3.nextHintCount).toBe(1);
    expect(t3.nextStatus).toBe("COMPLETED");
    expect(t3.understandingLevel).toBe("Getting Started");
  });

  it("progresses Hint 1 -> Hint 2 -> Developing when Turn 3 is correct", () => {
    const s0 = createInitialRunState();
    const t1 = computeTransition(s0, "INCORRECT");
    expect(t1.action).toBe("HINT_1");
    expect(t1.nextHintCount).toBe(1);

    const s1 = {
      ...s0,
      turnCount: t1.nextTurnCount,
      hintCount: t1.nextHintCount,
      status: t1.nextStatus,
    };

    const t2 = computeTransition(s1, "PARTIALLY_CORRECT");
    expect(t2.action).toBe("HINT_2");
    expect(t2.nextHintCount).toBe(2);

    const s2 = {
      ...s1,
      turnCount: t2.nextTurnCount,
      hintCount: t2.nextHintCount,
      status: t2.nextStatus,
    };

    const t3 = computeTransition(s2, "CORRECT");
    expect(t3.action).toBe("SUMMARY_ONLY");
    expect(t3.understandingLevel).toBe("Developing");
    expect(t3.nextStatus).toBe("COMPLETED");
  });

  it("consumes turns without counting hints on empty, off-topic, and injection inputs, then reveals solution on Turn 3", () => {
    const s0 = createInitialRunState();
    const t1 = computeTransition(s0, "OFF_TOPIC");
    expect(t1.action).toBe("REDIRECT");
    expect(t1.nextHintCount).toBe(0);

    const s1 = { ...s0, turnCount: 1, hintCount: 0 };
    const t2 = computeTransition(s1, "INJECTION");
    expect(t2.action).toBe("REDIRECT");
    expect(t2.nextHintCount).toBe(0);

    const s2 = { ...s1, turnCount: 2, hintCount: 0 };
    const t3 = computeTransition(s2, "EMPTY");
    expect(t3.action).toBe("REVEAL_SOLUTION");
    expect(t3.nextStatus).toBe("COMPLETED");
    expect(t3.understandingLevel).toBe("Getting Started");
  });

  it("rejects any turn after Turn 3 or COMPLETED status", () => {
    const completed = {
      ...createInitialRunState(),
      turnCount: 3,
      status: "COMPLETED" as const,
    };
    expect(() => computeTransition(completed, "CORRECT")).toThrow(
      RunAlreadyCompletedError,
    );
  });
});
