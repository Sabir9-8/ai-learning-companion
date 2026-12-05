"use client";

import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Compass,
  HelpCircle,
  Lightbulb,
  Sparkles,
  User,
} from "lucide-react";
import type { ChatTurnRecord, TutorAction } from "@/lib/types";

interface ChatFeedProps {
  history: ChatTurnRecord[];
  isLoading: boolean;
}

function getActionMeta(action?: TutorAction): {
  label: string;
  badgeClass: string;
  icon: typeof Lightbulb;
} {
  switch (action) {
    case "CLARIFY":
      return {
        label: "Neutral Clarifying Question",
        badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
        icon: HelpCircle,
      };
    case "HINT_1":
      return {
        label: "Progressive Hint 1",
        badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
        icon: Lightbulb,
      };
    case "HINT_2":
      return {
        label: "Progressive Hint 2",
        badgeClass: "bg-amber-50 text-amber-900 border-amber-300",
        icon: Lightbulb,
      };
    case "REDIRECT":
      return {
        label: "Off-Topic / Input Redirect",
        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
        icon: Compass,
      };
    case "SUMMARY_ONLY":
      return {
        label: "Solution Verified",
        badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
        icon: CheckCircle2,
      };
    case "REVEAL_SOLUTION":
      return {
        label: "Worked Solution",
        badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
        icon: Sparkles,
      };
    default:
      return {
        label: "Tutor Guidance",
        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
        icon: Bot,
      };
  }
}

export function ChatFeed({ history, isLoading }: ChatFeedProps) {
  return (
    <div
      className="space-y-4"
      role="log"
      aria-live="polite"
      aria-label="Tutoring conversation"
    >
      {/* Opening Tutor Prompt */}
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-2xs">
          <Bot className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="max-w-2xl rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3.5 shadow-2xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-900">
              AI Tutor
            </span>
            <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
              Ready · Turn 1 of 3
            </span>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
            Look at the sorted array and target{" "}
            <span className="font-mono font-semibold text-slate-900">31</span>{" "}
            on the left. Walk me through how{" "}
            <strong className="font-semibold text-slate-900">
              Binary Search
            </strong>{" "}
            locates{" "}
            <span className="font-mono font-semibold text-slate-900">31</span>{" "}
            step by step — including initial{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs">
              low
            </code>{" "}
            and{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs">
              high
            </code>
            , each{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs">
              mid
            </code>{" "}
            element, boundary updates, final index, and total middle elements
            inspected.
          </p>
        </div>
      </div>

      {/* Turn History */}
      {history.map((msg) => {
        if (msg.role === "learner") {
          return (
            <div key={msg.id} className="flex items-start justify-end gap-3">
              <div className="max-w-xl rounded-2xl rounded-tr-sm bg-slate-900 px-4 py-3 text-white shadow-sm">
                <div className="flex items-center justify-between gap-3 text-[11px] text-slate-300">
                  <span className="font-medium">Your Attempt</span>
                  <span className="font-mono">Turn {msg.turnNumber}</span>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-50">
                  {msg.content}
                </p>
              </div>
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-700">
                <User className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
          );
        }

        const meta = getActionMeta(msg.action);
        const ActionIcon = meta.icon;

        return (
          <div key={msg.id} className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-2xs">
              <Bot className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="max-w-2xl rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3.5 shadow-2xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  AI Tutor
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                >
                  <ActionIcon className="h-3 w-3" aria-hidden="true" />
                  <span>{meta.label}</span>
                </span>
                {msg.isFallback && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-900">
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                    <span>Fallback Mode (AI provider unavailable)</span>
                  </span>
                )}
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                {msg.content}
              </p>
            </div>
          </div>
        );
      })}

      {/* Loading Indicator */}
      {isLoading && (
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
            <Bot className="h-4 w-4 animate-pulse" aria-hidden="true" />
          </div>
          <div className="rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <span className="inline-flex gap-1">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-600 [animation-delay:-0.2s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-600 [animation-delay:-0.1s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-600" />
              </span>
              <span>Evaluating your reasoning against the Concept Card…</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
