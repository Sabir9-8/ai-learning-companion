export const MAX_TURNS = 3;
export const MAX_HINTS = 2;
export const MAX_CLARIFICATIONS = 1;

export type InputClassification =
  | "CORRECT"
  | "PARTIALLY_CORRECT"
  | "INCORRECT"
  | "MISSING_INFO"
  | "OFF_TOPIC"
  | "INJECTION"
  | "EMPTY"
  | "SHOW_SOLUTION";

export type TutorAction =
  | "SUMMARY_ONLY"
  | "CLARIFY"
  | "HINT_1"
  | "HINT_2"
  | "REDIRECT"
  | "REVEAL_SOLUTION";

export type UnderstandingLevel =
  | "Demonstrated Understanding"
  | "Developing"
  | "Getting Started";

export type RunStatus = "ACTIVE" | "COMPLETED";

export interface ChatTurnRecord {
  id: string;
  role: "learner" | "tutor";
  turnNumber: number;
  content: string;
  action?: TutorAction;
  classification?: InputClassification;
  isFallback?: boolean;
  createdAt: string;
}

export interface EvaluationEvidence {
  initialBoundsCorrect: boolean;
  midSequenceCorrect: boolean;
  boundaryUpdatesCorrect: boolean;
  finalIndexCorrect: boolean;
  inspectionCountCorrect: boolean;
}

export interface RunSummary {
  understandingLevel: UnderstandingLevel;
  explanation: string;
  nextStepRecommendation: string;
  solutionRevealed: boolean;
  evidence?: EvaluationEvidence;
}

export interface RunState {
  runId: string;
  turnCount: number;
  hintCount: number;
  clarificationUsed: boolean;
  status: RunStatus;
  history: ChatTurnRecord[];
  summary: RunSummary | null;
  fallbackUsed: boolean;
}

export interface ModelTutorOutput {
  classification: Exclude<InputClassification, "EMPTY">;
  evidence: EvaluationEvidence;
  detectedGaps: string[];
  misconceptionSummary: string;
  tutorMessage: string;
  summaryExplanation: string;
  nextStepRecommendation: string;
}

export interface TutorRequestBody {
  stateToken?: string | null;
  message?: string;
  source?: "TEXT" | "SHOW_SOLUTION_BUTTON";
}

export interface TutorResponseBody {
  stateToken: string;
  state: RunState;
  latestTutorMessage: ChatTurnRecord;
  isFallback: boolean;
}
