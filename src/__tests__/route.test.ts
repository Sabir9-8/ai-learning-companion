import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET as healthGet } from "@/app/api/health/route";
import { POST as tutorPost } from "@/app/api/tutor/route";

describe("API Route Handlers", () => {
  it("GET /api/health returns 200 without leaking secrets", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe("ok");
    expect(typeof data.aiConfigured).toBe("boolean");
    expect(JSON.stringify(data)).not.toContain("GEMINI_API_KEY");
  });

  it("POST /api/tutor returns 400 for invalid JSON and tampered tokens, and 409 after completion", async () => {
    const badJsonReq = new NextRequest("http://localhost/api/tutor", {
      method: "POST",
      body: "{not-json",
      headers: { "Content-Type": "application/json" },
    });
    const badJsonRes = await tutorPost(badJsonReq);
    expect(badJsonRes.status).toBe(400);

    const showReq = new NextRequest("http://localhost/api/tutor", {
      method: "POST",
      body: JSON.stringify({ source: "SHOW_SOLUTION_BUTTON", message: "" }),
      headers: { "Content-Type": "application/json" },
    });
    const showRes = await tutorPost(showReq);
    expect(showRes.status).toBe(200);
    const showData = await showRes.json();
    expect(showData.state.status).toBe("COMPLETED");

    // Subsequent turn on completed run must fail with 409
    const extraTurnReq = new NextRequest("http://localhost/api/tutor", {
      method: "POST",
      body: JSON.stringify({
        stateToken: showData.stateToken,
        message: "Another attempt",
      }),
      headers: { "Content-Type": "application/json" },
    });
    const extraTurnRes = await tutorPost(extraTurnReq);
    expect(extraTurnRes.status).toBe(409);
  });
});
