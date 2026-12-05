"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, AlertTriangle } from "lucide-react";
import { ChatFeed } from "@/components/ChatFeed";
import { Composer } from "@/components/Composer";
import { ConceptCardPanel } from "@/components/ConceptCardPanel";
import { PracticeProblemCard } from "@/components/PracticeProblemCard";
import { RunStatusHeader } from "@/components/RunStatusHeader";
import { UnderstandingSummary } from "@/components/UnderstandingSummary";
import type { RunState, TutorResponseBody } from "@/lib/types";

function createFreshClientRunState(): RunState {
  return {
    runId: "pending",
    turnCount: 0,
    hintCount: 0,
    clarificationUsed: false,
    status: "ACTIVE",
    history: [],
    summary: null,
    fallbackUsed: false,
  };
}

export default function Home() {
  const [runState, setRunState] = useState<RunState>(createFreshClientRunState);
  const [stateToken, setStateToken] = useState<string | null>(null);
  const [input, setInput] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);

  const feedBottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { aiConfigured?: boolean } | null) => {
        if (data && typeof data.aiConfigured === "boolean") {
          setAiConfigured(data.aiConfigured);
        }
      })
      .catch(() => {
        // Non-blocking health check
      });
  }, []);

  useEffect(() => {
    feedBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [runState.history.length, runState.summary, isLoading]);

  async function submitTurn(
    source: "TEXT" | "SHOW_SOLUTION_BUTTON",
    messageOverride?: string,
  ) {
    if (isLoading || runState.status === "COMPLETED") return;

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stateToken,
          message: messageOverride ?? input,
          source,
        }),
      });

      const payload = (await res.json()) as TutorResponseBody & {
        error?: string;
      };

      if (!res.ok) {
        setErrorMessage(payload.error || "Unable to process your response.");
        return;
      }

      setStateToken(payload.stateToken);
      setRunState(payload.state);
      if (source === "TEXT") {
        setInput("");
      }
    } catch {
      setErrorMessage(
        "Network error while contacting the tutoring server. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleStartNewRun() {
    setRunState(createFreshClientRunState());
    setStateToken(null);
    setInput("");
    setErrorMessage(null);
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <RunStatusHeader
        runState={runState}
        isLoading={isLoading}
        onShowSolution={() => submitTurn("SHOW_SOLUTION_BUTTON", "")}
        onStartNewRun={handleStartNewRun}
      />

      {aiConfigured === false && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-900">
          <span className="inline-flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              GEMINI_API_KEY is not set on the server — tutoring turns will run
              in clearly labelled Fallback Mode until a valid key is configured.
            </span>
          </span>
        </div>
      )}

      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        {/* Left Context Column: Always-Visible Practice Problem + Concept Card */}
        <aside className="space-y-5 lg:col-span-5 lg:sticky lg:top-6 lg:self-start">
          <PracticeProblemCard
            runCompleted={runState.status === "COMPLETED"}
            solutionRevealed={Boolean(runState.summary?.solutionRevealed)}
          />
          <ConceptCardPanel />
        </aside>

        {/* Right Main Tutoring Workspace */}
        <section
          aria-label="Interactive tutoring workspace"
          className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-100/60 shadow-sm lg:col-span-7 lg:min-h-[640px]"
        >
          <div className="flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
            <ChatFeed history={runState.history} isLoading={isLoading} />

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
                <span>{errorMessage}</span>
              </div>
            )}

            {runState.status === "COMPLETED" && runState.summary && (
              <UnderstandingSummary
                summary={runState.summary}
                onStartNewRun={handleStartNewRun}
              />
            )}

            <div ref={feedBottomRef} />
          </div>

          <Composer
            value={input}
            onChange={setInput}
            onSubmit={() => submitTurn("TEXT")}
            turnCount={runState.turnCount}
            isCompleted={runState.status === "COMPLETED"}
            isLoading={isLoading}
          />
        </section>
      </main>
    </div>
  );
}
