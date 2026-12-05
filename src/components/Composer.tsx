"use client";

import type { FormEvent, KeyboardEvent } from "react";
import { Send } from "lucide-react";
import { MAX_TURNS } from "@/lib/types";

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  turnCount: number;
  isCompleted: boolean;
  isLoading: boolean;
}

export function Composer({
  value,
  onChange,
  onSubmit,
  turnCount,
  isCompleted,
  isLoading,
}: ComposerProps) {
  const nextTurn = Math.min(turnCount + 1, MAX_TURNS);

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isCompleted && !isLoading) {
      onSubmit();
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isCompleted && !isLoading) {
        onSubmit();
      }
    }
  }

  return (
    <form
      onSubmit={handleFormSubmit}
      className="border-t border-slate-200 bg-white px-4 py-3.5 sm:px-6"
    >
      {isCompleted ? (
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
          <span>
            This tutoring run has finished ({turnCount}/{MAX_TURNS} turns used).
            Click <strong>Start New Run</strong> to test another attempt.
          </span>
        </div>
      ) : (
        <div className="space-y-2">
          <label htmlFor="learner-response" className="sr-only">
            Your Binary Search explanation (Turn {nextTurn} of {MAX_TURNS})
          </label>
          <div className="flex items-end gap-2.5">
            <textarea
              id="learner-response"
              rows={3}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading}
              placeholder={`Turn ${nextTurn} of ${MAX_TURNS}: Explain low, high, each mid index & value, boundary updates, final index, and middle elements inspected…`}
              className="min-h-[76px] w-full resize-y rounded-xl border border-slate-300 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>Submit</span>
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              Press <kbd className="rounded border border-slate-300 bg-slate-100 px-1 py-0.5 font-mono text-[10px]">Enter</kbd> to submit ·{" "}
              <kbd className="rounded border border-slate-300 bg-slate-100 px-1 py-0.5 font-mono text-[10px]">Shift+Enter</kbd> for newline
            </span>
            <span>
              Attempt {nextTurn} of {MAX_TURNS} · Every submission counts as a turn
            </span>
          </div>
        </div>
      )}
    </form>
  );
}
