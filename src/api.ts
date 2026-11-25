/** Same-origin requests have a bounded wait and preserve server recovery messages. */
export async function api<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  const abort = () => controller.abort(options.signal?.reason);
  if (options.signal?.aborted) abort();
  else options.signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 12000);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        ...(options.body !== undefined
          ? { "Content-Type": "application/json" }
          : {}),
        ...options.headers,
      },
    });
    if (!response.ok) {
      let message = "";
      try {
        const body = await response.json();
        if (typeof body.error === "string") message = body.error;
      } catch {}
      throw new Error(
        message ||
          "Sesame Jr. could not finish that request. Please try again.",
      );
    }
    return response.status === 204 ? (undefined as T) : await response.json();
  } catch (error) {
    if (timedOut)
      throw new Error("The server took too long to reply. Please try again.");
    if (options.signal?.aborted) throw error;
    if (error instanceof TypeError)
      throw new Error(
        "Could not reach Sesame Jr. Check your Wi-Fi connection and try again.",
      );
    throw error;
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", abort);
  }
}
