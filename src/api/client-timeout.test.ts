import { afterEach, expect, spyOn, test } from "bun:test";

import { client, configureClient } from "./client.ts";

afterEach(() => {
  client.setConfig({
    baseUrl: "https://api.figma.com",
    fetch: undefined,
    headers: { "X-Figma-Token": null },
    throwOnError: true,
  });
  client.interceptors.error.clear();
  client.interceptors.response.clear();
});

test.each([
  ["get", "deadline", "UPSTREAM_FAILURE"],
  ["post", "deadline", "OUTCOME_UNKNOWN"],
  ["get", "caller", "UPSTREAM_FAILURE"],
] as const)("a %s response body stops when the %s aborts", async (method, source, code) => {
  const deadline = new AbortController();
  const caller = new AbortController();
  let finish: (() => void) | undefined;
  let requests = 0;
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: () => {
      requests++;
      return new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode("{"));
            finish = () => {
              controller.enqueue(new TextEncoder().encode('"id":"1"}'));
              controller.close();
            };
          },
        }),
        { headers: { "Content-Type": "application/json" } },
      );
    },
  });
  const timeout = spyOn(AbortSignal, "timeout").mockReturnValue(deadline.signal);
  configureClient("figd_test");
  client.setConfig({ baseUrl: server.url.toString() });
  client.interceptors.response.use((response) => {
    if (source === "deadline") {
      deadline.abort(new DOMException("Request timed out.", "TimeoutError"));
    } else {
      caller.abort();
    }
    finish?.();
    return response;
  });

  try {
    await expect(client[method]({ url: "/v1/me", signal: caller.signal })).rejects.toMatchObject({
      code,
    });
    expect(requests).toBe(1);
  } finally {
    timeout.mockRestore();
    await server.stop(true);
  }
});
