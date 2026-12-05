"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  ListChecks,
  Target,
} from "lucide-react";
import { CONCEPT_CARD } from "@/lib/conceptCard";

interface PracticeProblemCardProps {
  runCompleted: boolean;
  solutionRevealed: boolean;
}

export function PracticeProblemCard({
  runCompleted,
  solutionRevealed,
}: PracticeProblemCardProps) {
  const { array, target, taskChecklist } = CONCEPT_CARD.practiceProblem;
  const iterations = CONCEPT_CARD.referenceAnswer.iterations;
  const [traceStepIndex, setTraceStepIndex] = useState<number>(0);

  const showInteractiveTrace = runCompleted;
  const activeStep = showInteractiveTrace ? iterations[traceStepIndex] : null;

  return (
    <section
      aria-labelledby="practice-problem-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <Target className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="practice-problem-heading"
              className="text-base font-semibold text-slate-900"
            >
              Practice Problem
            </h2>
            <p className="text-xs text-slate-500">
              Sorted array · 0-based indexing
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1.5">
          <span className="text-xs font-medium uppercase tracking-wide text-blue-700">
            Target
          </span>
          <span className="font-mono text-sm font-bold text-blue-900">
            {target}
          </span>
        </div>
      </div>

      {/* Zero-indexed Array Strip (Always Visible Throughout Run) */}
      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-600">
            Array Elements (index 0 to {array.length - 1})
          </span>
          {showInteractiveTrace && (
            <span className="text-[11px] font-medium text-indigo-700">
              Visual Trace Unlocked
            </span>
          )}
        </div>

        <div
          className="grid grid-cols-9 gap-1.5"
          role="group"
          aria-label="Sorted array elements with zero-based indices"
        >
          {array.map((value, idx) => {
            const isOutOfRange =
              activeStep !== null &&
              (idx < activeStep.low || idx > activeStep.high);
            const isMid = activeStep !== null && idx === activeStep.mid;
            const isFound =
              isMid && value === target && activeStep?.iteration === 3;
            const isLow = activeStep !== null && idx === activeStep.low;
            const isHigh = activeStep !== null && idx === activeStep.high;

            let cellStyle =
              "border-slate-200 bg-slate-50 text-slate-900";
            if (isFound) {
              cellStyle =
                "border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-200";
            } else if (isMid) {
              cellStyle =
                "border-amber-500 bg-amber-50 text-amber-950 ring-2 ring-amber-200";
            } else if (isOutOfRange) {
              cellStyle =
                "border-slate-200/70 bg-slate-100/60 text-slate-400 opacity-60";
            } else if (activeStep !== null) {
              cellStyle =
                "border-blue-200 bg-blue-50/40 text-slate-900";
            }

            return (
              <div key={idx} className="flex flex-col items-center gap-1">
                <span className="font-mono text-[11px] font-medium text-slate-500">
                  {idx}
                </span>
                <div
                  className={`flex h-11 w-full items-center justify-center rounded-lg border font-mono text-sm font-semibold transition-all ${cellStyle}`}
                >
                  {value}
                </div>
                {activeStep && (
                  <div className="flex min-h-[16px] flex-wrap items-center justify-center gap-0.5 text-[9px] font-bold uppercase tracking-tight">
                    {isLow && (
                      <span className="rounded bg-blue-100 px-1 text-blue-800">
                        L
                      </span>
                    )}
                    {isMid && (
                      <span
                        className={`rounded px-1 ${
                          isFound
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        M
                      </span>
                    )}
                    {isHigh && (
                      <span className="rounded bg-violet-100 px-1 text-violet-800">
                        H
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Post-run Visual Stepper (Never visible during active tutoring!) */}
        {showInteractiveTrace && activeStep && (
          <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-950">
                <Compass className="h-3.5 w-3.5 text-indigo-600" />
                <span>
                  {solutionRevealed
                    ? "Worked Solution Trace"
                    : "Reference Trace"}
                  : Iteration {activeStep.iteration} of {iterations.length}
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setTraceStepIndex((prev) => Math.max(0, prev - 1))
                  }
                  disabled={traceStepIndex === 0}
                  aria-label="Previous iteration"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTraceStepIndex((prev) =>
                      Math.min(iterations.length - 1, prev + 1),
                    )
                  }
                  disabled={traceStepIndex === iterations.length - 1}
                  aria-label="Next iteration"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-xs text-slate-700">
              <span className="rounded bg-blue-100 px-1.5 py-0.5 text-blue-900">
                low={activeStep.low}
              </span>
              <span className="rounded bg-violet-100 px-1.5 py-0.5 text-violet-900">
                high={activeStep.high}
              </span>
              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900">
                mid={activeStep.mid}
              </span>
              <span className="rounded bg-white px-1.5 py-0.5 border border-slate-200 text-slate-800">
                Array[{activeStep.mid}]={activeStep.arrayMid}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-700">
              {activeStep.decision}
            </p>
          </div>
        )}
      </div>

      {/* Required Task Checklist */}
      <div className="mt-4 border-t border-slate-100 pt-4">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-700">
          <ListChecks className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
          <span>Your Explanation Should Include</span>
        </div>
        <ol className="mt-2.5 space-y-1.5 text-xs text-slate-600">
          {taskChecklist.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <CheckCircle2
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400"
                aria-hidden="true"
              />
              <span>{item}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
