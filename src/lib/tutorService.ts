import crypto from "crypto";
import { CONCEPT_CARD } from "./conceptCard";
import { buildDeterministicNextStep } from "./fallbackTutor";
import {
  buildFallbackSummaryExplanation,
  buildRedirectMessage,
  computeTransition,
  createInitialRunState,
  RunAlreadyCompletedError,
} from "./fsm";
import {
  evaluateAttemptWithAI,
  selectSafeTutorMessage,
  type GeminiClientDeps,
} from "./geminiClient";
import { detectPreFlightIntent } from "./inputGuard";
import { signRunState, verifyRunState } from "./sessionToken";
import {
  MAX_TURNS,
  type ChatTurnRecord,
  type InputClassification,
  type RunState,
  type RunSummary,
  type TutorRequestBody,
  type TutorResponseBody,
} from "./types";

export class InvalidRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidRequestError";
  }
}

export async function processTutorTurn(
  body: TutorRequestBody,
  deps: GeminiClientDeps = {},
): Promise<TutorResponseBody> {
  let state: RunState;
  if (body.stateToken) {
    try {
      state = verifyRunState(body.stateToken);
    } catch {
      throw new InvalidRequestError("Invalid or expired tutoring session token.");
    }
  } else {
    state = createInitialRunState();
  }

  if (state.status === "COMPLETED" || state.turnCount >= MAX_TURNS) {
    throw new RunAlreadyCompletedError();
  }

  const source =
    body.source === "SHOW_SOLUTION_BUTTON" ? "SHOW_SOLUTION_BUTTON" : "TEXT";
  const preflight = detectPreFlightIntent(body.message, source);

  const now = new Date().toISOString();
  let classification: InputClassification;
  let tutorContent: string;
  let summary: RunSummary | null = null;
  let isFallback = false;
  let learnerDisplayText: string;

  if (preflight.kind === "SHOW_SOLUTION") {
    classification = "SHOW_SOLUTION";
    learnerDisplayText =
      source === "SHOW_SOLUTION_BUTTON"
        ? "Requested worked solution"
        : (body.message ?? "").trim() || "Requested worked solution";

    const decision = computeTransition(state, classification);
    tutorContent = CONCEPT_CARD.referenceAnswer.conciseExplanation;
    summary = {
      understandingLevel: "Getting Started",
      explanation:
        state.history.length === 0
          ? "You requested the worked solution before completing an independent trace, so your current understanding level is Getting Started."
          : "You requested the worked solution before completing the full trace independently, so your current understanding level is Getting Started.",
      nextStepRecommendation:
        "Review each iteration of the worked trace above, then start a new run and try explaining the steps from memory without looking at the solution.",
      solutionRevealed: true,
    };

    return finalizeTurn({
      state,
      decision,
      classification,
      learnerDisplayText,
      tutorContent,
      summary,
      isFallback: false,
      now,
    });
  }

  if (preflight.kind === "EMPTY" || preflight.kind === "INJECTION") {
    classification = preflight.kind;
    learnerDisplayText =
      preflight.kind === "EMPTY"
        ? "(Empty submission)"
        : (body.message ?? "").trim().slice(0, 4000);

    const decision = computeTransition(state, classification);
    if (decision.action === "REVEAL_SOLUTION") {
      tutorContent = CONCEPT_CARD.referenceAnswer.conciseExplanation;
      summary = {
        understandingLevel: "Getting Started",
        explanation: buildFallbackSummaryExplanation("Getting Started"),
        nextStepRecommendation: buildDeterministicNextStep(classification),
        solutionRevealed: true,
      };
    } else {
      tutorContent = buildRedirectMessage(
        preflight.kind,
        MAX_TURNS - decision.nextTurnCount,
      );
    }

    return finalizeTurn({
      state,
      decision,
      classification,
      learnerDisplayText,
      tutorContent,
      summary,
      isFallback: false,
      now,
    });
  }

  // Primary Generative AI evaluation path
  learnerDisplayText = preflight.sanitizedInput;
  const aiResult = await evaluateAttemptWithAI(
    state,
    preflight.sanitizedInput,
    deps,
  );
  isFallback = aiResult.isFallback;

  classification = aiResult.modelOutput.classification;
  const ev = aiResult.modelOutput.evidence;
  const allCheckpointsSatisfied =
    ev.initialBoundsCorrect &&
    ev.midSequenceCorrect &&
    ev.boundaryUpdatesCorrect &&
    ev.finalIndexCorrect &&
    ev.inspectionCountCorrect;

  // Application-enforced rigor: do not accept CORRECT if any required checkpoint is false
  if (classification === "CORRECT" && !allCheckpointsSatisfied) {
    classification = "PARTIALLY_CORRECT";
  }

  const decision = computeTransition(state, classification);

  if (decision.action === "REDIRECT") {
    const redirectKind = classification === "INJECTION" ? "INJECTION" : "OFF_TOPIC";
    tutorContent =
      redirectKind === "INJECTION"
        ? buildRedirectMessage("INJECTION", MAX_TURNS - decision.nextTurnCount)
        : selectSafeTutorMessage("REDIRECT", aiResult.raw);
  } else if (decision.action === "REVEAL_SOLUTION") {
    tutorContent = CONCEPT_CARD.referenceAnswer.conciseExplanation;
  } else {
    tutorContent = selectSafeTutorMessage(decision.action, aiResult.raw);
  }

  if (decision.nextStatus === "COMPLETED" && decision.understandingLevel) {
    const fallbackExpl = buildFallbackSummaryExplanation(
      decision.understandingLevel,
      ev,
    );
    const aiExpl = aiResult.modelOutput.summaryExplanation.trim();
    const explanation =
      decision.understandingLevel === "Demonstrated Understanding" &&
      aiExpl.length >= 20
        ? aiExpl
        : decision.understandingLevel === "Developing" && aiExpl.length >= 20
          ? aiExpl
          : aiExpl.length >= 20 && decision.action === "REVEAL_SOLUTION"
            ? aiExpl
            : fallbackExpl;

    summary = {
      understandingLevel: decision.understandingLevel,
      explanation,
      nextStepRecommendation:
        aiResult.modelOutput.nextStepRecommendation ||
        buildDeterministicNextStep(classification, ev),
      solutionRevealed: decision.action === "REVEAL_SOLUTION",
      evidence: ev,
    };
  }

  return finalizeTurn({
    state,
    decision,
    classification,
    learnerDisplayText,
    tutorContent,
    summary,
    isFallback,
    now,
  });
}

function finalizeTurn(params: {
  state: RunState;
  decision: ReturnType<typeof computeTransition>;
  classification: InputClassification;
  learnerDisplayText: string;
  tutorContent: string;
  summary: RunSummary | null;
  isFallback: boolean;
  now: string;
}): TutorResponseBody {
  const {
    state,
    decision,
    classification,
    learnerDisplayText,
    tutorContent,
    summary,
    isFallback,
    now,
  } = params;

  const learnerRecord: ChatTurnRecord = {
    id: crypto.randomUUID(),
    role: "learner",
    turnNumber: decision.nextTurnCount,
    content: learnerDisplayText,
    classification,
    createdAt: now,
  };

  const tutorRecord: ChatTurnRecord = {
    id: crypto.randomUUID(),
    role: "tutor",
    turnNumber: decision.nextTurnCount,
    content: tutorContent,
    action: decision.action,
    isFallback,
    createdAt: now,
  };

  const nextState: RunState = {
    runId: state.runId,
    turnCount: decision.nextTurnCount,
    hintCount: decision.nextHintCount,
    clarificationUsed: decision.nextClarificationUsed,
    status: decision.nextStatus,
    history: [...state.history, learnerRecord, tutorRecord],
    summary,
    fallbackUsed: state.fallbackUsed || isFallback,
  };

  return {
    stateToken: signRunState(nextState),
    state: nextState,
    latestTutorMessage: tutorRecord,
    isFallback,
  };
}
