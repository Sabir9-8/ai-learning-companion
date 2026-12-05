import { describe, expect, it } from "vitest";
import { processTutorTurn, InvalidRequestError } from "@/lib/tutorService";
import type { GeminiClientDeps } from "@/lib/geminiClient";
import { signRunState } from "@/lib/sessionToken";
import { createInitialRunState } from "@/lib/fsm";

function mockGeminiJson(payload: Record<string, unknown>): GeminiClientDeps {
  return {
    apiKey: "test-key",
    generateFn: async () => JSON.stringify(payload),
  };
}

describe("Tutor Service — End-to-End Scenarios & Safety", () => {
  it("handles Sample Answer 1 (fully correct on Turn 1 -> Demonstrated Understanding)", async () => {
    const sample1 =
      "low = 0, high = 8. Iteration 1: mid = 4, array[4] = 23, 31 is greater, so low = 5. Iteration 2: mid = 6, array[6] = 38, 31 is smaller, so high = 5. Iteration 3: mid = 5, array[5] = 31, found at index 5. Three middle elements inspected.";

    const res = await processTutorTurn(
      { message: sample1 },
      mockGeminiJson({
        classification: "CORRECT",
        evidence: {
          initialBoundsCorrect: true,
          midSequenceCorrect: true,
          boundaryUpdatesCorrect: true,
          finalIndexCorrect: true,
          inspectionCountCorrect: true,
        },
        detectedGaps: [],
        misconceptionSummary: "None",
        clarifyingQuestion: "",
        socraticHint: "",
        redirectMessage: "",
        summaryExplanation:
          "You traced low = 0 and high = 8, middle indices 4, 6, and 5, updates low = 5 and high = 5, index 5, and 3 elements inspected with 100% accuracy.",
        nextStepRecommendation:
          "Trace Binary Search on the same array for an absent target such as 20 to observe low > high termination.",
      }),
    );

    expect(res.isFallback).toBe(false);
    expect(res.state.status).toBe("COMPLETED");
    expect(res.state.turnCount).toBe(1);
    expect(res.state.hintCount).toBe(0);
    expect(res.state.summary?.understandingLevel).toBe(
      "Demonstrated Understanding",
    );
    // Percentage stripping check
    expect(res.state.summary?.explanation).not.toMatch(/%/);
  });

  it("handles Sample Answer 2 (partial -> Hint 1) and Sample Answer 3 (linear -> Hint 1)", async () => {
    const sample2 =
      "The first mid is 4 and the value is 23. Since 31 is bigger I go right. It ends at index 5.";

    const partialRes = await processTutorTurn(
      { message: sample2 },
      mockGeminiJson({
        classification: "CORRECT", // intentionally over-generous LLM
        evidence: {
          initialBoundsCorrect: false,
          midSequenceCorrect: false,
          boundaryUpdatesCorrect: false,
          finalIndexCorrect: true,
          inspectionCountCorrect: false,
        },
        detectedGaps: ["low/high updates", "remaining iterations"],
        misconceptionSummary: "Skipped boundary updates and intermediate checks",
        clarifyingQuestion: "",
        socraticHint:
          "You identified the first middle element (23 at index 4) and the final index. Now explain how low updates after comparing 31 with 23 and trace the next middle index.",
        redirectMessage: "",
        summaryExplanation: "Partial answer.",
        nextStepRecommendation: "Review boundary updates.",
      }),
    );

    // Consistency guard must downgrade over-generous CORRECT when evidence flags are false
    expect(partialRes.state.status).toBe("ACTIVE");
    expect(partialRes.state.hintCount).toBe(1);
    expect(partialRes.latestTutorMessage.action).toBe("HINT_1");

    const sample3 =
      "Binary Search checks 3, 8, 12, 17, 23 and 31 one by one, so 6 elements are inspected.";
    const incorrectRes = await processTutorTurn(
      { message: sample3 },
      mockGeminiJson({
        classification: "INCORRECT",
        evidence: {
          initialBoundsCorrect: false,
          midSequenceCorrect: false,
          boundaryUpdatesCorrect: false,
          finalIndexCorrect: false,
          inspectionCountCorrect: false,
        },
        detectedGaps: ["Linear search instead of mid halving"],
        misconceptionSummary: "Checked elements sequentially",
        clarifyingQuestion: "",
        socraticHint:
          "Binary Search avoids checking elements one by one. Start with low = 0 and high = 8, calculate the first middle index, and compare that element with 31.",
        redirectMessage: "",
        summaryExplanation: "Used linear scan.",
        nextStepRecommendation: "Practice mid formula.",
      }),
    );

    expect(incorrectRes.state.status).toBe("ACTIVE");
    expect(incorrectRes.state.hintCount).toBe(1);
    expect(incorrectRes.latestTutorMessage.action).toBe("HINT_1");
  });

  it("activates clearly labelled fallback when the Gemini provider fails", async () => {
    const failingDeps: GeminiClientDeps = {
      apiKey: "test-key",
      generateFn: async () => {
        throw new Error("429 Quota exceeded");
      },
    };

    const res = await processTutorTurn(
      {
        message:
          "Binary Search checks 3, 8, 12, 17, 23 and 31 one by one, so 6 elements are inspected.",
      },
      failingDeps,
    );

    expect(res.isFallback).toBe(true);
    expect(res.latestTutorMessage.isFallback).toBe(true);
    expect(res.latestTutorMessage.action).toBe("HINT_1");
    expect(res.state.fallbackUsed).toBe(true);
  });

  it("handles explicit Show Solution button immediately", async () => {
    const res = await processTutorTurn({
      source: "SHOW_SOLUTION_BUTTON",
      message: "",
    });

    expect(res.state.status).toBe("COMPLETED");
    expect(res.state.turnCount).toBe(1);
    expect(res.latestTutorMessage.action).toBe("REVEAL_SOLUTION");
    expect(res.state.summary?.understandingLevel).toBe("Getting Started");
    expect(res.state.summary?.solutionRevealed).toBe(true);
  });

  it("rejects tampered stateToken signatures", async () => {
    const valid = signRunState(createInitialRunState());
    const tampered = valid.slice(0, -4) + "AAAA";
    await expect(
      processTutorTurn({ stateToken: tampered, message: "hello" }),
    ).rejects.toThrow(InvalidRequestError);
  });
});
