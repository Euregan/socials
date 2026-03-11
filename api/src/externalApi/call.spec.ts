import { describe, it, expect, vi, afterEach } from "vitest";
import { call } from "./call";
import { z } from "zod";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("call", () => {
  it("Parses response with Zod schema", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        status: 200,
        json: () => Promise.resolve({ name: "test", value: 42 }),
      }),
    );

    const result = await call(
      "https://api.example.com/data",
      z.object({ name: z.string(), value: z.number() }),
    );

    expect(result).toEqual({ name: "test", value: 42 });
  });

  it("Throws on 400+ status codes", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        status: 404,
        json: () => Promise.resolve({ error: "Not found" }),
      }),
    );

    await expect(
      call("https://api.example.com/missing", z.object({})),
    ).rejects.toEqual({ error: "Not found" });
  });

  it("Passes options to fetch", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      status: 200,
      json: () => Promise.resolve({ ok: true }),
    });
    vi.stubGlobal("fetch", mockFetch);

    await call("https://api.example.com/post", z.object({ ok: z.boolean() }), {
      method: "POST",
      headers: { Authorization: "Bearer token" },
    });

    expect(mockFetch).toHaveBeenCalledWith("https://api.example.com/post", {
      method: "POST",
      headers: { Authorization: "Bearer token" },
    });
  });
});
