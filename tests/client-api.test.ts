import { it, expect, vi, afterEach } from "vitest";
import { api } from "../src/api";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it("sends an empty DELETE without declaring a nonexistent JSON body", async () => {
  const fetcher = vi.fn(
    async (_url: string, _options: RequestInit) =>
      new Response(null, { status: 204 }),
  );
  vi.stubGlobal("fetch", fetcher);
  await api("/api/programs/test", { method: "DELETE" });
  const options = fetcher.mock.calls[0][1] as RequestInit;
  expect(new Headers(options.headers).has("Content-Type")).toBe(false);
  expect(options.body).toBeUndefined();
});
it("preserves server recovery messages and explains an unreachable local server", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({ error: "Restore this program from Trash." }),
          { status: 409 },
        ),
    ),
  );
  await expect(
    api("/api/programs/test", { method: "PUT", body: "{}" }),
  ).rejects.toThrow("Restore this program from Trash.");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new TypeError("fetch failed");
    }),
  );
  await expect(api("/api/programs")).rejects.toThrow(
    "Check your Wi-Fi connection",
  );
});
it("times out a stalled request and cleans up its pending timer", async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (_url: string, options: RequestInit) =>
        new Promise((_resolve, reject) =>
          options.signal?.addEventListener(
            "abort",
            () => reject(new DOMException("Aborted", "AbortError")),
            { once: true },
          ),
        ),
    ),
  );
  const result = expect(api("/api/programs")).rejects.toThrow(
    "The server took too long",
  );
  await vi.advanceTimersByTimeAsync(12001);
  await result;
  expect(vi.getTimerCount()).toBe(0);
});
