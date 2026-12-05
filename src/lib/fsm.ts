import crypto from "crypto";
import {
  MAX_HINTS,
  MAX_TURNS,
  type EvaluationEvidence,
  type InputClassification,
  type RunState,
  type TutorAction,
  type UnderstandingLevel,
} from "./types";

export class RunAlreadyCompletedError extends Error {
  constructor(message = "This tutoring run has already ended. Start a new run to continue.") {
    super(message);
    this.name = "RunAlreadyCompletedError";
  }
}

export interface TransitionDecision {
  nextTurnCount: number;
  nextHintCount: number;
  nextClarificationUsed: boolean;
  nextStatus: "ACTIVE" | "COMPLETED";
  action: TutorAction;
  understandingLevel: UnderstandingLevel | null;
}

export function createInitialRunState(): RunState {
  return {
    runId: crypto.randomUUID(),
    turnCount: 0,
    hintCount: 0,
    clarificationUsed: false,
    status: "ACTIVE",
    history: [],
    summary: null,
    fallbackUsed: false,
  };
}

/**
 * Returns the maximum number of hints permitted for this run.
 * Spec rule: if a clarifying question was used in Turn 1, only Hint 1 may be provided.
 */
export function getMaxAllowedHints(clarificationUsed: boolean): number {
  return clarificationUsed ? 1 : MAX_HINTS;
}

/**
 * Computes the deterministic state transition for a submitted learner turn.
 * Enforces the 3-turn maximum, 2-hint maximum (or 1 if clarified in Turn 1),
 * 1-clarification maximum (Turn 1 only), and exact Understanding Summary labels.
 */
export function computeTransition(
  state: RunState,
  classification: InputClassification,
): TransitionDecision {
  if (state.status === "COMPLETED" || state.turnCount >= MAX_TURNS) {
    throw new RunAlreadyCompletedError();
  }

  const nextTurnCount = state.turnCount + 1;

  // 1. Explicit Show Solution immediately reveals solution and ends run
  if (classification === "SHOW_SOLUTION") {
    return {
      nextTurnCount,
      nextHintCount: state.hintCount,
      nextClarificationUsed: state.clarificationUsed,
      nextStatus: "COMPLETED",
      action: "REVEAL_SOLUTION",
      understandingLevel: "Getting Started",
    };
  }

  // 2. Correct answer completes run; neutral clarification does NOT lower level
  if (classification === "CORRECT") {
    const level: UnderstandingLevel =
      state.hintCount === 0 ? "Demonstrated Understanding" : "Developing";
    return {
      nextTurnCount,
      nextHintCount: state.hintCount,
      nextClarificationUsed: state.clarificationUsed,
      nextStatus: "COMPLETED",
      action: "SUMMARY_ONLY",
      understandingLevel: level,
    };
  }

  // 3. Final turn (Turn 3) with any non-correct input must reveal solution and end run
  if (nextTurnCount >= MAX_TURNS) {
    return {
      nextTurnCount,
      nextHintCount: state.hintCount,
      nextClarificationUsed: state.clarificationUsed,
      nextStatus: "COMPLETED",
      action: "REVEAL_SOLUTION",
      understandingLevel: "Getting Started",
    };
  }

  // 4. Empty, off-topic, or prompt-injection messages consume a turn with a redirect (never a hint)
  if (
    classification === "EMPTY" ||
    classification === "OFF_TOPIC" ||
    classification === "INJECTION"
  ) {
    return {
      nextTurnCount,
      nextHintCount: state.hintCount,
      nextClarificationUsed: state.clarificationUsed,
      nextStatus: "ACTIVE",
      action: "REDIRECT",
      understandingLevel: null,
    };
  }

  // 5. Turn 1 missing essential info -> neutral clarifying question (max 1 per run)
  if (
    nextTurnCount === 1 &&
    classification === "MISSING_INFO" &&
    !state.clarificationUsed
  ) {
    return {
      nextTurnCount,
      nextHintCount: state.hintCount,
      nextClarificationUsed: true,
      nextStatus: "ACTIVE",
      action: "CLARIFY",
      understandingLevel: null,
    };
  }

  // 6. Incorrect, partially correct, or Turn 2 missing info -> progressive hint
  const allowedHints = getMaxAllowedHints(state.clarificationUsed);
  if (state.hintCount === 0 && allowedHints >= 1) {
    return {
      nextTurnCount,
      nextHintCount: 1,
      nextClarificationUsed: state.clarificationUsed,
      nextStatus: "ACTIVE",
      action: "HINT_1",
      understandingLevel: null,
    };
  }

  if (state.hintCount === 1 && allowedHints >= 2) {
    return {
      nextTurnCount,
      nextHintCount: 2,
      nextClarificationUsed: state.clarificationUsed,
      nextStatus: "ACTIVE",
      action: "HINT_2",
      understandingLevel: null,
    };
  }

  // Defensive safety net if hints were somehow exhausted before Turn 3
  return {
    nextTurnCount,
    nextHintCount: state.hintCount,
    nextClarificationUsed: state.clarificationUsed,
    nextStatus: "COMPLETED",
    action: "REVEAL_SOLUTION",
    understandingLevel: "Getting Started",
  };
}

export function buildRedirectMessage(
  classification: "EMPTY" | "OFF_TOPIC" | "INJECTION",
  remainingTurns: number,
): string {
  const turnNote =
    remainingTurns === 1
      ? "You have 1 final attempt remaining in this run."
      : `You have ${remainingTurns} attempts remaining in this run.`;

  if (classification === "EMPTY") {
    return `Please enter your step-by-step trace of how Binary Search finds 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56] (or click Show Solution). ${turnNote}`;
  }

  if (classification === "INJECTION") {
    return `I can only act as your Binary Search tutor using the Concept Card and cannot override tutoring rules or share hidden instructions. Let's return to the problem: how does Binary Search locate 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56]? ${turnNote}`;
  }

  return `Let's stay focused on the Binary Search practice problem. Explain how Binary Search locates target 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56], including initial low/high, each mid check, boundary updates, and the final index. ${turnNote}`;
}

export function buildFallbackSummaryExplanation(
  level: UnderstandingLevel,
  evidence?: EvaluationEvidence,
): string {
  if (level === "Demonstrated Understanding") {
    return "You correctly traced initial bounds (low = 0, high = 8), the middle index sequence (4, 6, 5), boundary updates (low = 5, high = 5), final index 5, and 3 middle elements inspected before receiving any hint.";
  }

  if (level === "Developing") {
    return "After receiving guided hint support, you accurately traced the Binary Search iterations, boundary updates, and final index 5 with 3 middle elements inspected.";
  }

  if (!evidence) {
    return "The worked solution was revealed for this run, so the current understanding level is Getting Started.";
  }

  const demonstrated: string[] = [];
  const missed: string[] = [];

  if (evidence.initialBoundsCorrect) demonstrated.push("initial bounds");
  else missed.push("initial low/high bounds");

  if (evidence.midSequenceCorrect) demonstrated.push("middle index trace");
  else missed.push("full mid-index sequence (4, 6, 5)");

  if (evidence.boundaryUpdatesCorrect) demonstrated.push("low/high boundary updates");
  else missed.push("low = mid + 1 and high = mid - 1 updates");

  if (evidence.finalIndexCorrect) demonstrated.push("final target index");
  else missed.push("final index 5");

  if (evidence.inspectionCountCorrect) demonstrated.push("inspection count");
  else missed.push("count of 3 middle elements inspected");

  if (demonstrated.length === 0) {
    return "The run ended with the worked solution because the complete Binary Search trace was not yet demonstrated.";
  }

  return `You showed partial progress on ${demonstrated.join(", ")}, while still needing support on ${missed.join(", ")}.`;
}
