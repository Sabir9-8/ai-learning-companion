# The AI Learning Companion — Binary Search (*Teach, Don't Tell*)

An interactive Socratic AI tutor for **Binary Search** that guides learners to discover answers through progressive hints and targeted questioning rather than giving solutions away immediately.

## Purpose
Most learning tools deliver static answers. This companion evaluates a learner's step-by-step reasoning against a single source-of-truth **Binary Search Concept Card** (`[3, 8, 12, 17, 23, 31, 38, 42, 56]`, target `31`), diagnoses misconceptions, provides at most one neutral clarifying question or up to two progressive hints within a strict 3-turn run, and concludes with an evidence-based understanding summary and personalised next-step recommendation.

## Technology Stack
- **Frontend & Backend**: Next.js (App Router), React 19, TypeScript, Tailwind CSS
- **Generative AI**: Google Gemini API (`@google/genai`, `gemini-3.5-flash` with `gemini-3.5-flash-lite` fallback, free tier) via secure server-side Route Handler (`POST /api/tutor`)
- **Validation & Security**: Zod structured output validation, HMAC-SHA256 signed stateless session tokens, deterministic pre-flight & anti-leak guards
- **Testing**: Vitest (`src/__tests__/`)

## Setup Instructions

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment variables**:
   ```bash
   cp .env.example .env.local
   ```
   Set `GEMINI_API_KEY` (from Google AI Studio free tier) and `SESSION_SECRET` in `.env.local`. Never expose `GEMINI_API_KEY` in client code.
3. **Run locally**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).
4. **Run tests & production build**:
   ```bash
   npm test
   npm run lint
   npm run build
   ```

## AI Integration & Prompt Structure
- **Server-Side Only**: All Gemini calls execute inside `src/lib/geminiClient.ts` via `POST /api/tutor`.
- **Concept-Grounded System Prompt (`src/lib/promptBuilder.ts`)**: Embeds the exact Binary Search Concept Card (learning notes, `mid = floor((low + high) / 2)`, update rules, practice array/target, reference trace, and 5 evaluation checkpoints) as the single source of truth.
- **Structured JSON Output (`responseSchema`)**: Gemini classifies the learner's cumulative trace (`CORRECT`, `PARTIALLY_CORRECT`, `INCORRECT`, `MISSING_INFO`, `OFF_TOPIC`, `INJECTION`, `SHOW_SOLUTION`), records boolean checkpoint evidence, and produces a neutral clarifying question, a gap-targeted progressive hint, an evidence-based summary explanation (with no arbitrary mastery percentages), and one Concept-Card-grounded next step.
- **Anti-Leak & Consistency Guards**:
  - `CORRECT` is downgraded to `PARTIALLY_CORRECT` if any required checkpoint evidence flag is `false`.
  - `containsSolutionLeak()` blocks premature answer disclosures inside `CLARIFY`, `HINT_1`, or `HINT_2`.
  - `<learner_input>` is isolated as untrusted data; prompt-injection patterns (`inputGuard.ts`) trigger a turn-consuming redirect and never count as valid `Show Solution` requests.
- **Clearly Labelled Fallback**: Only when `GEMINI_API_KEY` is missing or the Gemini request fails/times out, `src/lib/fallbackTutor.ts` handles the turn and marks `isFallback: true`, displaying a visible `Fallback Mode (AI provider unavailable)` badge in the UI.

## Prescribed Interaction Flow (Application-Enforced FSM)
Enforced deterministically in `src/lib/fsm.ts` and tamper-protected via HMAC-signed `stateToken` (`src/lib/sessionToken.ts`):
- **Max 3 learner turns** per run (every submission counts, including empty, off-topic, and prompt-injection messages).
- **Turn 1**: `CORRECT` → Summary (`Demonstrated Understanding`); `MISSING_INFO` → 1 neutral `CLARIFY` (does not lower understanding level); `INCORRECT`/`PARTIALLY_CORRECT` → `HINT_1`.
- **Turn 2**: `CORRECT` → Summary (`Demonstrated Understanding` if 0 hints, `Developing` if 1 hint); otherwise next applicable hint (`HINT_1` if Turn 1 used `CLARIFY`, or `HINT_2` if Turn 1 used `HINT_1`).
- **Turn 3**: `CORRECT` → Summary (`Demonstrated Understanding` or `Developing`); any non-correct input reveals the worked solution (`Getting Started`).
- **Show Solution**: Button or plain text request reveals the worked solution immediately (`Getting Started`) and ends the run.
- **Start New Run**: Resets turn count, hint count, clarification flag, history, and summary state cleanly.

## Known Limitations
- Scoped strictly to the supplied Binary Search Concept Card (`[3, 8, 12, 17, 23, 31, 38, 42, 56]`, target `31`) without external datasets or multi-topic switching.
- Does not include sandboxed learner code execution (stretch feature omitted to preserve reliability and security).
- Requires a valid `GEMINI_API_KEY` for live Generative AI evaluation; otherwise operates in clearly labelled Fallback Mode.

---

## Project Description (<= 150 words for Submission)
Built with Next.js, TypeScript, and the Google Gemini API, this AI Learning Companion teaches Binary Search through guided discovery rather than giving answers away. The system pairs a Concept-Card-grounded Gemini structured JSON evaluator with a deterministic, application-enforced Finite State Machine backed by HMAC-signed session tokens. Every run strictly enforces a maximum of three learner turns, one neutral Turn-1 clarifying question, two progressive hints (capped at one if clarification was used), prompt-injection resistance, and exact understanding labels (`Demonstrated Understanding`, `Developing`, `Getting Started`) without arbitrary mastery percentages. An accessible split-pane interface keeps the zero-indexed practice array and checklist visible throughout the run, unlocks an interactive post-run trace stepper once completed, and supports instant solution reveal, clearly labelled AI-outage fallback mode, and clean run resets.
