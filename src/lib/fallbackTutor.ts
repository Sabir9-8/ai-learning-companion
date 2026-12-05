import { CONCEPT_CARD } from "./conceptCard";
import { buildFallbackSummaryExplanation, getMaxAllowedHints } from "./fsm";
import type {
  EvaluationEvidence,
  InputClassification,
  ModelTutorOutput,
  RunState,
} from "./types";

function extractCombinedLearnerText(state: RunState, latestInput: string): string {
  const priorLearnerMessages = state.history
    .filter((h) => h.role === "learner")
    .map((h) => h.content);
  return [...priorLearnerMessages, latestInput].join("\n").toLowerCase();
}

function evaluateTraceHeuristically(text: string): {
  evidence: EvaluationEvidence;
  detectedGaps: string[];
  isLinearMisconception: boolean;
  isOffTopic: boolean;
  isTooBriefForDiagnosis: boolean;
} {
  const isLinearMisconception =
    /\b(one by one|linear|sequential|checks?\s+3\s*,\s*8|6 elements|check every element)\b/i.test(
      text,
    );

  const hasBinaryTerms =
    /\b(low|high|mid|middle|binary|half|halves|31|23|38|index|indices|array|sorted)\b/i.test(
      text,
    );
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;

  const initialBoundsCorrect =
    /\blow\s*[:=]?\s*0\b/.test(text) && /\bhigh\s*[:=]?\s*8\b/.test(text);

  const hasMid4 = /\bmid\s*(?:index|is|=|:)?\s*4\b/.test(text) || /\b23\b/.test(text);
  const hasMid6 = /\bmid\s*(?:index|is|=|:)?\s*6\b/.test(text) || /\b38\b/.test(text);
  const hasMid5 =
    /\bmid\s*(?:index|is|=|:)?\s*5\b/.test(text) ||
    /\barray\[5\]\s*=\s*31\b/.test(text);
  const midSequenceCorrect = hasMid4 && hasMid6 && hasMid5;

  const boundaryUpdatesCorrect =
    /\blow\s*[:=]?\s*5\b/.test(text) && /\bhigh\s*[:=]?\s*5\b/.test(text);

  const finalIndexCorrect =
    /\b(?:index|at|position)\s*(?:is|=|:)?\s*5\b/.test(text) ||
    /\bmid\s*[:=]?\s*5\b/.test(text);

  const inspectionCountCorrect =
    /\b(3|three)\s+(?:middle\s+)?(?:elements?|iterations?|checks?|steps?|inspections?)\b/.test(
      text,
    ) || /\binspected\s*[:=]?\s*3\b/.test(text);

  const detectedGaps: string[] = [];
  if (!initialBoundsCorrect) detectedGaps.push("Initial values of low = 0 and high = 8");
  if (!midSequenceCorrect)
    detectedGaps.push("Complete mid index sequence (4 -> 6 -> 5) and Array[mid] values");
  if (!boundaryUpdatesCorrect)
    detectedGaps.push("Boundary updates (low = mid + 1 = 5, high = mid - 1 = 5)");
  if (!finalIndexCorrect) detectedGaps.push("Final target index (5)");
  if (!inspectionCountCorrect)
    detectedGaps.push("Total count of middle elements inspected (3)");

  const isOffTopic = !hasBinaryTerms && wordCount >= 2;
  const isTooBriefForDiagnosis =
    hasBinaryTerms &&
    wordCount <= 6 &&
    !isLinearMisconception &&
    !initialBoundsCorrect &&
    !hasMid4;

  return {
    evidence: {
      initialBoundsCorrect,
      midSequenceCorrect,
      boundaryUpdatesCorrect,
      finalIndexCorrect,
      inspectionCountCorrect,
    },
    detectedGaps,
    isLinearMisconception,
    isOffTopic,
    isTooBriefForDiagnosis,
  };
}

/**
 * Deterministic fallback evaluator used ONLY when the Generative AI provider
 * fails or is unavailable. Always clearly labelled in the response & UI.
 */
export function generateFallbackTutorOutput(
  state: RunState,
  latestInput: string,
): ModelTutorOutput {
  const combined = extractCombinedLearnerText(state, latestInput);
  const analysis = evaluateTraceHeuristically(combined);
  const { evidence, detectedGaps } = analysis;

  let classification: ModelTutorOutput["classification"];

  if (analysis.isOffTopic) {
    classification = "OFF_TOPIC";
  } else if (
    evidence.initialBoundsCorrect &&
    evidence.midSequenceCorrect &&
    evidence.boundaryUpdatesCorrect &&
    evidence.finalIndexCorrect &&
    evidence.inspectionCountCorrect
  ) {
    classification = "CORRECT";
  } else if (state.turnCount === 0 && analysis.isTooBriefForDiagnosis) {
    classification = "MISSING_INFO";
  } else if (
    !analysis.isLinearMisconception &&
    (evidence.initialBoundsCorrect ||
      evidence.midSequenceCorrect ||
      evidence.boundaryUpdatesCorrect ||
      evidence.finalIndexCorrect ||
      /\b23\b|\bmid\s*[:=]?\s*4\b/.test(combined))
  ) {
    classification = "PARTIALLY_CORRECT";
  } else {
    classification = "INCORRECT";
  }

  const nextTurn = state.turnCount + 1;
  const maxHints = getMaxAllowedHints(state.clarificationUsed);
  const nextHintNumber = Math.min(state.hintCount + 1, maxHints);

  let tutorMessage: string;
  if (classification === "CORRECT") {
    tutorMessage =
      "Excellent work! Your explanation accurately traces the initial bounds, middle index calculations, boundary updates, final index 5, and 3 inspected middle elements.";
  } else if (classification === "MISSING_INFO") {
    tutorMessage =
      "Could you walk through your step-by-step reasoning, including what starting values you chose for low and high and which elements you checked along the way?";
  } else if (classification === "OFF_TOPIC") {
    tutorMessage =
      "Let's stay focused on tracing Binary Search for target 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56].";
  } else if (nextTurn >= 3) {
    tutorMessage = CONCEPT_CARD.referenceAnswer.conciseExplanation;
  } else if (nextHintNumber === 1) {
    if (analysis.isLinearMisconception) {
      tutorMessage =
        "Remember that Binary Search does not inspect elements one by one from the left. Instead, start with low = 0 and high = 8, calculate the first middle index using mid = floor((low + high) / 2), and compare Array[mid] with 31.";
    } else if (/\b23\b|\bmid\s*[:=]?\s*4\b/.test(combined)) {
      tutorMessage =
        "You found the first middle element at index 4 (value 23). Now explain explicitly how low or high updates using low = mid + 1 or high = mid - 1, and trace the remaining iterations until 31 is found.";
    } else {
      tutorMessage =
        "Start by setting low = 0 and high = 8 for the 9-element array. Calculate the first middle index with floor((low + high) / 2), compare that element to 31, and explain which half of the search range gets eliminated.";
    }
  } else {
    tutorMessage =
      "After comparing 31 with Array[4] = 23, since 31 is greater, update low = mid + 1 (so low = 5 while high stays 8). Next, compute the new mid = floor((low + high) / 2) for indices 5..8 and trace how high or low updates until the loop finds 31.";
  }

  const hypotheticalLevel =
    classification === "CORRECT"
      ? state.hintCount === 0
        ? "Demonstrated Understanding"
        : "Developing"
      : "Getting Started";

  const nextStepRecommendation =
    classification === "CORRECT"
      ? CONCEPT_CARD.recommendedExtensions[0]
      : !evidence.boundaryUpdatesCorrect
        ? "Practice tracing how low = mid + 1 and high = mid - 1 shrink the search range after each middle-element comparison."
        : !evidence.midSequenceCorrect
          ? "Practice computing mid = floor((low + high) / 2) step-by-step across every iteration until low > high or the target is found."
          : CONCEPT_CARD.recommendedExtensions[1];

  return {
    classification,
    evidence,
    detectedGaps,
    misconceptionSummary: analysis.isLinearMisconception
      ? "Learner described linear search instead of halving via middle index."
      : detectedGaps.join("; ") || "No gaps detected.",
    tutorMessage,
    summaryExplanation: buildFallbackSummaryExplanation(hypotheticalLevel, evidence),
    nextStepRecommendation,
  };
}

export function buildDeterministicNextStep(
  classification: InputClassification,
  evidence?: EvaluationEvidence,
): string {
  if (classification === "CORRECT") {
    return CONCEPT_CARD.recommendedExtensions[0];
  }
  if (evidence && !evidence.boundaryUpdatesCorrect) {
    return "Review how low = mid + 1 and high = mid - 1 discard half the array after each comparison, then re-trace the iterations on paper.";
  }
  if (evidence && !evidence.midSequenceCorrect) {
    return "Practice calculating mid = floor((low + high) / 2) at each iteration and tracking Array[mid] before updating boundaries.";
  }
  return CONCEPT_CARD.recommendedExtensions[0];
}
