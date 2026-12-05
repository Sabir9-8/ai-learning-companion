import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { z } from "zod";
import { CONCEPT_CARD } from "./conceptCard";
import { generateFallbackTutorOutput } from "./fallbackTutor";
import { buildTurnUserPrompt, SYSTEM_INSTRUCTION } from "./promptBuilder";
import type { ModelTutorOutput, RunState, TutorAction } from "./types";

const DEFAULT_MODEL = "gemini-3.5-flash";
const SECONDARY_FALLBACK_MODEL = "gemini-3.5-flash-lite";
const REQUEST_TIMEOUT_MS = 18000;

const ModelOutputZodSchema = z.object({
  classification: z.enum([
    "CORRECT",
    "PARTIALLY_CORRECT",
    "INCORRECT",
    "MISSING_INFO",
    "OFF_TOPIC",
    "INJECTION",
    "SHOW_SOLUTION",
  ]),
  evidence: z.object({
    initialBoundsCorrect: z.boolean(),
    midSequenceCorrect: z.boolean(),
    boundaryUpdatesCorrect: z.boolean(),
    finalIndexCorrect: z.boolean(),
    inspectionCountCorrect: z.boolean(),
  }),
  detectedGaps: z.array(z.string()),
  misconceptionSummary: z.string(),
  clarifyingQuestion: z.string(),
  socraticHint: z.string(),
  redirectMessage: z.string(),
  summaryExplanation: z.string(),
  nextStepRecommendation: z.string(),
});

type RawModelSchemaOutput = z.infer<typeof ModelOutputZodSchema>;

const GEMINI_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    classification: {
      type: Type.STRING,
      enum: [
        "CORRECT",
        "PARTIALLY_CORRECT",
        "INCORRECT",
        "MISSING_INFO",
        "OFF_TOPIC",
        "INJECTION",
        "SHOW_SOLUTION",
      ],
    },
    evidence: {
      type: Type.OBJECT,
      properties: {
        initialBoundsCorrect: { type: Type.BOOLEAN },
        midSequenceCorrect: { type: Type.BOOLEAN },
        boundaryUpdatesCorrect: { type: Type.BOOLEAN },
        finalIndexCorrect: { type: Type.BOOLEAN },
        inspectionCountCorrect: { type: Type.BOOLEAN },
      },
      required: [
        "initialBoundsCorrect",
        "midSequenceCorrect",
        "boundaryUpdatesCorrect",
        "finalIndexCorrect",
        "inspectionCountCorrect",
      ],
    },
    detectedGaps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    misconceptionSummary: { type: Type.STRING },
    clarifyingQuestion: { type: Type.STRING },
    socraticHint: { type: Type.STRING },
    redirectMessage: { type: Type.STRING },
    summaryExplanation: { type: Type.STRING },
    nextStepRecommendation: { type: Type.STRING },
  },
  required: [
    "classification",
    "evidence",
    "detectedGaps",
    "misconceptionSummary",
    "clarifyingQuestion",
    "socraticHint",
    "redirectMessage",
    "summaryExplanation",
    "nextStepRecommendation",
  ],
};

/**
 * Strips arbitrary mastery percentages if a model ever outputs e.g. "85% mastery"
 * to strictly satisfy Section 5: "Do not generate arbitrary mastery percentages".
 */
export function sanitizeSummaryExplanation(text: string): string {
  return text
    .replace(/\b\d{1,3}\s*%\s*(mastery|understanding|score|correct)?/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Prevents premature answer leaks inside CLARIFY or HINT responses.
 */
export function containsSolutionLeak(
  action: TutorAction,
  message: string,
): boolean {
  if (action === "CLARIFY") {
    // Neutral clarification must not reveal mid=4, 23, 38, low=5, high=5, or index 5
    return /\b(mid\s*[:=]?\s*[456]|low\s*[:=]?\s*5|high\s*[:=]?\s*5|23|38|index\s*5|floor\s*\()/i.test(
      message,
    );
  }
  if (action === "HINT_1") {
    // Hint 1 must not reveal the full subsequent trace (both 38/mid=6 and index 5 found)
    return /\b(mid\s*[:=]?\s*6|38)\b/i.test(message) && /\b(mid\s*[:=]?\s*5|high\s*[:=]?\s*5)\b/i.test(message);
  }
  if (action === "HINT_2") {
    // Hint 2 must not explicitly hand over the final iteration 3 answer (mid=5, Array[5]=31)
    return /\b(mid\s*[:=]?\s*5\b.{0,25}\b31|array\[5\]\s*=\s*31|found\s+at\s+index\s+5)\b/i.test(
      message,
    );
  }
  return false;
}

export function selectSafeTutorMessage(
  action: TutorAction,
  raw: RawModelSchemaOutput,
): string {
  let candidate = "";
  if (action === "CLARIFY") {
    candidate = raw.clarifyingQuestion.trim();
    if (!candidate || containsSolutionLeak("CLARIFY", candidate)) {
      return "Could you walk through the step-by-step reasoning you have so far, including your starting boundaries and the elements you checked?";
    }
    return candidate;
  }

  if (action === "HINT_1" || action === "HINT_2") {
    candidate = raw.socraticHint.trim();
    if (!candidate || containsSolutionLeak(action, candidate)) {
      return action === "HINT_1"
        ? "Begin with low = 0 and high = 8, compute the first middle index using floor((low + high) / 2), and compare that element with 31."
        : "Update low = mid + 1 or high = mid - 1 based on whether 31 is greater or smaller than Array[mid], then compute the next middle index while low <= high.";
    }
    return candidate;
  }

  if (action === "REDIRECT") {
    return (
      raw.redirectMessage.trim() ||
      "Let's stay focused on explaining how Binary Search locates 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56]."
    );
  }

  if (action === "SUMMARY_ONLY") {
    return (
      sanitizeSummaryExplanation(raw.summaryExplanation) ||
      "Great job! You accurately traced Binary Search on the practice array."
    );
  }

  return CONCEPT_CARD.referenceAnswer.conciseExplanation;
}

export interface AiEvaluationResult {
  raw: RawModelSchemaOutput;
  modelOutput: ModelTutorOutput;
  isFallback: boolean;
}

export interface GeminiClientDeps {
  apiKey?: string;
  model?: string;
  generateFn?: (params: {
    model: string;
    systemInstruction: string;
    userPrompt: string;
  }) => Promise<string>;
}

async function callGeminiStructured(
  apiKey: string,
  model: string,
  systemInstruction: string,
  userPrompt: string,
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await ai.models.generateContent({
      model,
      contents: userPrompt,
      config: {
        systemInstruction,
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: GEMINI_RESPONSE_SCHEMA,
        abortSignal: controller.signal,
      },
    });
    return response.text ?? "";
  } finally {
    clearTimeout(timer);
  }
}

export async function evaluateAttemptWithAI(
  state: RunState,
  learnerInput: string,
  deps: GeminiClientDeps = {},
): Promise<AiEvaluationResult> {
  const apiKey = (deps.apiKey ?? process.env.GEMINI_API_KEY ?? "").trim();
  const model = (deps.model ?? process.env.GEMINI_MODEL ?? DEFAULT_MODEL).trim();

  if (!apiKey && !deps.generateFn) {
    const fallback = generateFallbackTutorOutput(state, learnerInput);
    return {
      raw: {
        classification: fallback.classification,
        evidence: fallback.evidence,
        detectedGaps: fallback.detectedGaps,
        misconceptionSummary: fallback.misconceptionSummary,
        clarifyingQuestion: fallback.tutorMessage,
        socraticHint: fallback.tutorMessage,
        redirectMessage: fallback.tutorMessage,
        summaryExplanation: fallback.summaryExplanation,
        nextStepRecommendation: fallback.nextStepRecommendation,
      },
      modelOutput: fallback,
      isFallback: true,
    };
  }

  const userPrompt = buildTurnUserPrompt(state, learnerInput);

  try {
    let text: string;
    if (deps.generateFn) {
      text = await deps.generateFn({
        model,
        systemInstruction: SYSTEM_INSTRUCTION,
        userPrompt,
      });
    } else {
      try {
        text = await callGeminiStructured(
          apiKey,
          model,
          SYSTEM_INSTRUCTION,
          userPrompt,
        );
      } catch (primaryErr) {
        if (model === SECONDARY_FALLBACK_MODEL) {
          throw primaryErr;
        }
        console.warn(
          `[AI Tutor] Primary model ${model} failed, retrying with ${SECONDARY_FALLBACK_MODEL}:`,
          primaryErr,
        );
        text = await callGeminiStructured(
          apiKey,
          SECONDARY_FALLBACK_MODEL,
          SYSTEM_INSTRUCTION,
          userPrompt,
        );
      }
    }

    const parsedJson = JSON.parse(text);
    const validated = ModelOutputZodSchema.parse(parsedJson);

    return {
      raw: validated,
      modelOutput: {
        classification: validated.classification,
        evidence: validated.evidence,
        detectedGaps: validated.detectedGaps,
        misconceptionSummary: validated.misconceptionSummary,
        tutorMessage: validated.socraticHint,
        summaryExplanation: sanitizeSummaryExplanation(validated.summaryExplanation),
        nextStepRecommendation:
          validated.nextStepRecommendation.trim() ||
          CONCEPT_CARD.recommendedExtensions[0],
      },
      isFallback: false,
    };
  } catch (error) {
    console.warn("[AI Tutor] Gemini call failed, activating fallback:", error);
    const fallback = generateFallbackTutorOutput(state, learnerInput);
    return {
      raw: {
        classification: fallback.classification,
        evidence: fallback.evidence,
        detectedGaps: fallback.detectedGaps,
        misconceptionSummary: fallback.misconceptionSummary,
        clarifyingQuestion: fallback.tutorMessage,
        socraticHint: fallback.tutorMessage,
        redirectMessage: fallback.tutorMessage,
        summaryExplanation: fallback.summaryExplanation,
        nextStepRecommendation: fallback.nextStepRecommendation,
      },
      modelOutput: fallback,
      isFallback: true,
    };
  }
}
