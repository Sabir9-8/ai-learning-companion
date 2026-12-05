"use client";

import { Eye, GraduationCap, RotateCcw } from "lucide-react";
import { getMaxAllowedHints } from "@/lib/fsm";
import { MAX_TURNS, type RunState } from "@/lib/types";

interface RunStatusHeaderProps {
  runState: RunState;
  isLoading: boolean;
  onShowSolution: () => void;
  onStartNewRun: () => void;
}

export function RunStatusHeader({
  runState,
  isLoading,
  onShowSolution,
  onStartNewRun,
}: RunStatusHeaderProps) {
  const maxHints = getMaxAllowedHints(runState.clarificationUsed);
  const isCompleted = runState.status === "COMPLETED";

  return (
    <header className="border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                AI Learning Companion
              </h1>
              <span className="hidden rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 sm:inline-block">
                Teach, Don&apos;t Tell
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Binary Search Socratic Tutor · Guided Discovery
            </p>
          </div>
        </div>

        {/* Live Application-Enforced Limits + Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Turn Progress */}
          <div
            className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
            aria-label={`Turn ${runState.turnCount} of ${MAX_TURNS}`}
          >
            <span className="font-medium text-slate-600">Turns</span>
            <div className="flex items-center gap-1">
              {[1, 2, 3].map((step) => (
                <span
                  key={step}
                  className={`h-2 w-2 rounded-full ${
                    step <= runState.turnCount
                      ? "bg-blue-600"
                      : "bg-slate-300"
                  }`}
                />
              ))}
            </div>
            <span className="font-mono font-semibold text-slate-900">
              {runState.turnCount}/{MAX_TURNS}
            </span>
          </div>

          {/* Hints Used */}
          <div
            className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
            title={
              runState.clarificationUsed
                ? "Because a clarifying question was used in Turn 1, at most 1 hint is allowed."
                : "Up to 2 progressive hints are available."
            }
          >
            <span className="font-medium text-slate-600">Hints</span>
            <span className="font-mono font-semibold text-slate-900">
              {runState.hintCount}/{maxHints}
            </span>
          </div>

          {/* Clarification Indicator */}
          <div className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs md:flex">
            <span className="font-medium text-slate-600">Clarification</span>
            <span
              className={`font-semibold ${
                runState.clarificationUsed
                  ? "text-sky-700"
                  : runState.turnCount >= 1
                    ? "text-slate-400"
                    : "text-slate-800"
              }`}
            >
              {runState.clarificationUsed
                ? "Used"
                : runState.turnCount >= 1
                  ? "Turn 1 only"
                  : "0/1"}
            </span>
          </div>

          {/* Show Solution Button */}
          <button
            type="button"
            onClick={onShowSolution}
            disabled={isCompleted || isLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Show Solution</span>
          </button>

          {/* Start New Run Button */}
          <button
            type="button"
            onClick={onStartNewRun}
            disabled={isLoading}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold shadow-2xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-45 ${
              isCompleted
                ? "bg-blue-600 text-white hover:bg-blue-700"
                : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Start New Run</span>
          </button>
        </div>
      </div>
    </header>
  );
}
