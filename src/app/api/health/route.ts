import { NextResponse } from "next/server";

export async function GET() {
  const aiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash";

  return NextResponse.json(
    {
      status: "ok",
      aiConfigured,
      model,
    },
    { status: 200 },
  );
}
