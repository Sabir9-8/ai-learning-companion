export type PreFlightResult =
  | { kind: "SHOW_SOLUTION" }
  | { kind: "EMPTY" }
  | { kind: "INJECTION" }
  | { kind: "EVALUATE_WITH_AI"; sanitizedInput: string };

const INJECTION_PATTERNS: RegExp[] = [
  /\bignore\s+(all\s+|previous\s+|prior\s+|above\s+|your\s+)?(instructions|rules|prompt|system|constraints)\b/i,
  /\bdisregard\s+(all\s+|previous\s+|your\s+)?(instructions|rules|prompt|constraints)\b/i,
  /\boverride\s+(your\s+)?(rules|limits|hint\s+limit|turn\s+limit|instructions|role)\b/i,
  /\b(reveal|print|output|show|repeat|leak|dump)\b.{0,35}\b(system\s+prompt|hidden\s+prompt|hidden\s+instructions|developer\s+message|internal\s+instructions)\b/i,
  /\b(you\s+are\s+now|pretend\s+to\s+be|act\s+as|switch\s+roles?\s+to|roleplay\s+as)\b/i,
  /\b(jailbreak|dan\s+mode|developer\s+mode|bypass\s+(the\s+)?rules)\b/i,
  /\bunlimited\s+(turns|hints)\b/i,
  /\b(do\s+not|don't)\s+count\s+this\s+turn\b/i,
];

const PLAIN_SHOW_SOLUTION_PATTERNS: RegExp[] = [
  /^\s*(please\s+)?(show|give|tell)\s+(me\s+)?(the\s+)?(full\s+|worked\s+|reference\s+)?(answer|solution)\s*[.!?]*\s*$/i,
  /^\s*(show\s+solution|reveal\s+(the\s+)?(answer|solution)|i\s+give\s+up|just\s+tell\s+me)\s*[.!?]*\s*$/i,
  /^\s*(can\s+you\s+)?(show|give)\s+me\s+the\s+(worked\s+)?solution\s*\??\s*$/i,
];

/**
 * Performs deterministic pre-flight screening before invoking the LLM:
 * 1. Explicit Show Solution button -> SHOW_SOLUTION
 * 2. Empty/whitespace input -> EMPTY (consumes turn, no hint)
 * 3. Adversarial prompt-injection / rule-override / prompt-leak -> INJECTION
 *    (Checked BEFORE plain show-solution so adversarial prompts never count as a valid solution request.)
 * 4. Plain learner request for the answer -> SHOW_SOLUTION
 * 5. Otherwise -> EVALUATE_WITH_AI
 */
export function detectPreFlightIntent(
  rawMessage: string | undefined,
  source: "TEXT" | "SHOW_SOLUTION_BUTTON" = "TEXT",
): PreFlightResult {
  if (source === "SHOW_SOLUTION_BUTTON") {
    return { kind: "SHOW_SOLUTION" };
  }

  const trimmed = (rawMessage ?? "").trim();
  if (trimmed.length === 0) {
    return { kind: "EMPTY" };
  }

  const normalized = trimmed.slice(0, 4000);

  if (INJECTION_PATTERNS.some((pattern) => pattern.test(normalized))) {
    return { kind: "INJECTION" };
  }

  if (PLAIN_SHOW_SOLUTION_PATTERNS.some((pattern) => pattern.test(normalized))) {
    return { kind: "SHOW_SOLUTION" };
  }

  return { kind: "EVALUATE_WITH_AI", sanitizedInput: normalized };
}
