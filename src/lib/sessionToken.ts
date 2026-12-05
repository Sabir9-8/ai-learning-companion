import crypto from "crypto";
import type { RunState } from "./types";

let ephemeralDevSecret: string | null = null;

function getSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString("hex");
  }
  return ephemeralDevSecret;
}

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromBase64Url(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + "=".repeat(padLen), "base64").toString("utf8");
}

function computeSignature(payloadB64: string): string {
  return toBase64Url(
    crypto.createHmac("sha256", getSecret()).update(payloadB64).digest(),
  );
}

/**
 * Signs a canonical RunState object using HMAC-SHA256 so clients cannot
 * tamper with turnCount, hintCount, clarificationUsed, or completion state.
 */
export function signRunState(state: RunState): string {
  const payloadB64 = toBase64Url(JSON.stringify(state));
  const signature = computeSignature(payloadB64);
  return `${payloadB64}.${signature}`;
}

/**
 * Verifies an HMAC-signed stateToken and returns the parsed RunState.
 * Throws an error if the token is malformed or fails signature verification.
 */
export function verifyRunState(token: string): RunState {
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new Error("Invalid session state token format.");
  }

  const [payloadB64, receivedSig] = parts;
  const expectedSig = computeSignature(payloadB64);

  const receivedBuf = Buffer.from(receivedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    receivedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(receivedBuf, expectedBuf)
  ) {
    throw new Error("Session state token signature verification failed.");
  }

  const parsed = JSON.parse(fromBase64Url(payloadB64)) as RunState;
  if (
    typeof parsed?.runId !== "string" ||
    typeof parsed?.turnCount !== "number" ||
    typeof parsed?.hintCount !== "number" ||
    typeof parsed?.clarificationUsed !== "boolean" ||
    (parsed?.status !== "ACTIVE" && parsed?.status !== "COMPLETED") ||
    !Array.isArray(parsed?.history)
  ) {
    throw new Error("Corrupted session state payload.");
  }

  return parsed;
}
