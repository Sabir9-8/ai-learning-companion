"use client";

import { useState } from "react";
import { BookOpen, ChevronDown, ChevronUp } from "lucide-react";
import { CONCEPT_CARD } from "@/lib/conceptCard";

export function ConceptCardPanel() {
  const [expanded, setExpanded] = useState(false);

  return (
    <section
      aria-labelledby="concept-card-heading"
      className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between px-5 py-3.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
      >
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="concept-card-heading"
              className="text-sm font-semibold text-slate-900"
            >
              Concept Card: Binary Search Notes
            </h2>
            <p className="text-xs text-slate-500">
              Reference rules, formula, and complexity
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="h-4 w-4 text-slate-500" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-slate-100 px-5 py-4 space-y-4 text-xs text-slate-700 leading-relaxed">
          <div>
            <h3 className="font-semibold text-slate-900">Learning Objective</h3>
            <p className="mt-1 text-slate-600">{CONCEPT_CARD.learningObjective}</p>
          </div>

          <div>
            <h3 className="font-semibold text-slate-900">How It Works</h3>
            <p className="mt-1 text-slate-600">{CONCEPT_CARD.summaryDefinition}</p>
            <ol className="mt-2 list-decimal pl-4 space-y-1 text-slate-600">
              {CONCEPT_CARD.howItWorks.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </div>

          <div>
            <h3 className="font-semibold text-slate-900">Important Points</h3>
            <ul className="mt-1.5 list-disc pl-4 space-y-1 text-slate-600">
              {CONCEPT_CARD.importantPoints.map((pt, idx) => (
                <li key={idx}>{pt}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
