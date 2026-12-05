export interface TraceStep {
  iteration: number;
  low: number;
  high: number;
  mid: number;
  arrayMid: number;
  decision: string;
}

export const CONCEPT_CARD = {
  title: "Binary Search",
  learningObjective:
    "By the end of the learning interaction, the learner should be able to explain how Binary Search works on a sorted array, trace the changes to its search boundaries, and identify the position of a target element.",
  summaryDefinition:
    "Binary Search is an efficient searching algorithm used to find an element in a sorted collection. Instead of checking every element one by one, it repeatedly divides the search range into two halves.",
  howItWorks: [
    "Initialise low to the first index and high to the last index.",
    "Calculate the middle index: mid = floor((low + high) / 2).",
    "Compare the middle element with the target: if equal, the element is found; if smaller than the target, update low = mid + 1; if greater than the target, update high = mid - 1.",
    "Repeat while low <= high.",
    "If low > high, the target is not present.",
  ],
  importantPoints: [
    "The input must be sorted in ascending order.",
    "Array indexing starts from zero.",
    "Each iteration eliminates approximately half of the remaining search range.",
    "Time complexity: O(log n).",
    "Auxiliary space for the iterative approach: O(1).",
    "This card assumes that all array elements are distinct.",
  ],
  practiceProblem: {
    array: [3, 8, 12, 17, 23, 31, 38, 42, 56] as const,
    target: 31,
    taskChecklist: [
      "The initial values of low and high.",
      "The mid index and corresponding array element in every iteration.",
      "How low or high changes after each comparison.",
      "The final index at which the target is found.",
      "The number of middle elements inspected.",
    ],
  },
  referenceAnswer: {
    iterations: [
      {
        iteration: 1,
        low: 0,
        high: 8,
        mid: 4,
        arrayMid: 23,
        decision: "31 is greater than 23. Set low = 5",
      },
      {
        iteration: 2,
        low: 5,
        high: 8,
        mid: 6,
        arrayMid: 38,
        decision: "31 is smaller than 38. Set high = 5",
      },
      {
        iteration: 3,
        low: 5,
        high: 5,
        mid: 5,
        arrayMid: 31,
        decision: "Target found at index 5",
      },
    ] as readonly TraceStep[],
    finalIndex: 5,
    middleElementsInspected: 3,
    searchSuccessful: true,
    conciseExplanation:
      "Start with low = 0 and high = 8. Iteration 1 checks mid = floor((0 + 8) / 2) = 4 (Array[4] = 23); since 31 > 23, discard the left half by setting low = 5. Iteration 2 checks mid = floor((5 + 8) / 2) = 6 (Array[6] = 38); since 31 < 38, discard the right half by setting high = 5. Iteration 3 checks mid = floor((5 + 5) / 2) = 5 (Array[5] = 31), finding target 31 at index 5 after inspecting 3 middle elements.",
  },
  evaluationCheckpoints: [
    "Why Binary Search requires sorted input.",
    "How the middle index is calculated.",
    "Why one half of the search range can be discarded.",
    "How low and high are updated.",
    "Why the algorithm terminates when the target is found or the search range becomes invalid.",
  ],
  suggestedHints: {
    hint1:
      "Guide the learner to calculate the first middle index using floor((low + high) / 2) and compare Array[mid] with target 31.",
    hint2:
      "Help the learner narrow the remaining search range by updating low or high based on the comparison, without revealing the remaining iterations or final answer.",
  },
  recommendedExtensions: [
    "Trace Binary Search on this same array for an absent target (for example, target 20) to see how low > high signals that the element is not present.",
    "Trace Binary Search on edge-case inputs from the Concept Card, such as a single-element array or searching for the first or last element.",
  ],
} as const;
