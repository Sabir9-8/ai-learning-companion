"use client";

import { useState } from "react";
import {
  ArrowRight,
  Award,
  BookCheck,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { CONCEPT_CARD } from "@/lib/conceptCard";
import type { RunSummary, UnderstandingLevel } from "@/lib/types";

interface UnderstandingSummaryProps {
  summary: RunSummary;
  onStartNewRun: () => void;
}

function getLevelStyle(level: UnderstandingLevel): {
  badge: string;
  border: string;
  description: string;
} {
  switch (level) {
    case "Demonstrated Understanding":
      return {
        badge: "bg-emerald-100 text-emerald-900 border-emerald-300",
        border: "border-emerald-200",
        description: "Correct before receiving any hint",
      };
    case "Developing":
      return {
        badge: "bg-amber-100 text-amber-950 border-amber-300",
        border: "border-amber-200",
        description: "Correct after receiving one or more hints",
      };
    case "Getting Started":
      return {
        badge: "bg-slate-200 text-slate-900 border-slate-300",
        border: "border-slate-300",
        description: "Required the worked solution",
      };
  }
}

export function UnderstandingSummary({
  summary,
  onStartNewRun,
}: UnderstandingSummaryProps) {
  const [showTable, setShowTable] = useState<boolean>(summary.solutionRevealed);
  const style = getLevelStyle(summary.understandingLevel);
  const ref = CONCEPT_CARD.referenceAnswer;

  return (
    <section
      aria-labelledby="understanding-summary-heading"
      className={`rounded-2xl border ${style.border} bg-white p-5 shadow-sm`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Award className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="understanding-summary-heading"
              className="text-base font-bold text-slate-900"
            >
              Understanding Summary
            </h2>
            <p className="text-xs text-slate-500">{style.description}</p>
          </div>
        </div>

        <span
          className={`inline-flex items-center rounded-full border px-3.5 py-1 text-xs font-bold ${style.badge}`}
        >
          {summary.understandingLevel}
        </span>
      </div>

      {/* Evidence-based Explanation */}
      <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3.5">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
          Assessment Evidence
        </h3>
        <p className="mt-1 text-sm leading-relaxed text-slate-800">
          {summary.explanation}
        </p>
      </div>

      {/* Reference Worked Solution Table */}
      <div className="mt-4 rounded-xl border border-slate-200 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowTable((prev) => !prev)}
          aria-expanded={showTable}
          className="flex w-full items-center justify-between bg-slate-50 px-4 py-2.5 text-left text-xs font-semibold text-slate-800 hover:bg-slate-100"
        >
          <span className="flex items-center gap-1.5">
            <BookCheck className="h-3.5 w-3.5 text-indigo-600" />
            <span>Reference Worked Solution (Iterations &amp; Final Result)</span>
          </span>
          {showTable ? (
            <ChevronUp className="h-4 w-4 text-slate-500" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-500" />
          )}
        </button>

        {showTable && (
          <div className="p-4 space-y-3 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Iteration</th>
                    <th className="py-2 px-3 font-semibold">Low</th>
                    <th className="py-2 px-3 font-semibold">High</th>
                    <th className="py-2 px-3 font-semibold">Mid</th>
                    <th className="py-2 px-3 font-semibold">Array[Mid]</th>
                    <th className="py-2 pl-3 font-semibold">Decision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-slate-800">
                  {ref.iterations.map((row) => (
                    <tr key={row.iteration}>
                      <td className="py-2 pr-3">{row.iteration}</td>
                      <td className="py-2 px-3">{row.low}</td>
                      <td className="py-2 px-3">{row.high}</td>
                      <td className="py-2 px-3 font-bold text-blue-700">
                        {row.mid}
                      </td>
                      <td className="py-2 px-3">{row.arrayMid}</td>
                      <td className="py-2 pl-3 font-sans text-slate-700">
                        {row.decision}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                Target: <strong className="font-mono">31</strong>
              </span>
              <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-medium text-emerald-800">
                Found at index:{" "}
                <strong className="font-mono">{ref.finalIndex}</strong>
              </span>
              <span className="rounded-lg bg-blue-50 px-2.5 py-1 font-medium text-blue-800">
                Middle elements inspected:{" "}
                <strong className="font-mono">
                  {ref.middleElementsInspected}
                </strong>
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Personalised Next-Step Recommendation */}
      <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/70 p-4">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-blue-800">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Recommended Next Step</span>
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
          {summary.nextStepRecommendation}
        </p>
      </div>

      {/* Start New Run CTA */}
      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={onStartNewRun}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Start New Run</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
