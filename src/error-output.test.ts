import { afterEach, describe, expect, spyOn, test } from "bun:test";

import { printError } from "./error-output.ts";
import { ConfigError } from "./errors.ts";

const consoleError = spyOn(console, "error").mockImplementation(() => undefined);

afterEach(() => {
  consoleError.mockClear();
});

describe("error output", () => {
  test("gives every JSON error a stable code", () => {
    expect(printError(new ConfigError("config missing", { hint: "Run setup." }), ["setup"])).toBe(
      3,
    );
    expect(JSON.parse(String(consoleError.mock.calls[0]?.[0]))).toMatchObject({
      code: "CONFIGURATION",
      error: "config missing",
      exitCode: 3,
      hint: "Run setup.",
    });

    consoleError.mockClear();
    printError(new AggregateError([new Error("bad args")]), ["comment", "list"]);
    expect(JSON.parse(String(consoleError.mock.calls[0]?.[0])).code).toBe("INVALID_INPUT");

    consoleError.mockClear();
    printError(new Error("unexpected"), ["comment", "list"]);
    expect(JSON.parse(String(consoleError.mock.calls[0]?.[0])).code).toBe("UNEXPECTED");
  });
});
