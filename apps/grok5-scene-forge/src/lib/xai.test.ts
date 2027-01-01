import { describe, expect, test } from "bun:test";
import { isModelUnavailableError } from "./xai";

describe("xAI fallback detection", () => {
  test("treats 404 and 403 as model-unavailable for graceful fallback", () => {
    expect(isModelUnavailableError(404, "Not found")).toBe(true);
    expect(isModelUnavailableError(403, "Model access denied")).toBe(true);
  });

  test("treats 400 with model-not-found message as fallbackable, but not generic 401/429", () => {
    expect(isModelUnavailableError(400, '{"error":"Model grok-5-beta does not exist"}')).toBe(true);
    expect(isModelUnavailableError(401, "Invalid API key")).toBe(false);
    expect(isModelUnavailableError(429, "Rate limit exceeded")).toBe(false);
  });
});
