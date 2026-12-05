import { NextRequest, NextResponse } from "next/server";
import { RunAlreadyCompletedError } from "@/lib/fsm";
import { InvalidRequestError, processTutorTurn } from "@/lib/tutorService";
import type { TutorRequestBody } from "@/lib/types";

export async function POST(request: NextRequest) {
  let body: TutorRequestBody;
  try {
    body = (await request.json()) as TutorRequestBody;
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  try {
    const result = await processTutorTurn(body);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof RunAlreadyCompletedError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof InvalidRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("[/api/tutor] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to process tutoring turn right now." },
      { status: 500 },
    );
  }
}
