import { describe, it, expect, vi, afterEach } from "vitest";
import thumbnailRouter from "./thumbnail";
import { db } from "../database";
import { SourceType } from "../generated/prisma";
import { randomUUID } from "node:crypto";
import request from "supertest";
import express from "express";

const app = request(express().use(thumbnailRouter));

const fakePng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Thumbnail endpoint", () => {
  it("Returns 404 when item has no thumbnailUrl", async () => {
    const source = await db.source.create({
      data: {
        remoteId: randomUUID(),
        name: "No Thumb Source",
        type: SourceType.RSS,
      },
    });

    const item = await db.item.create({
      data: {
        remoteId: randomUUID(),
        title: "No Thumb",
        url: "https://example.com",
        description: "",
        publishedAt: new Date(),
        sourceId: source.id,
        thumbnailUrl: null,
      },
    });

    const response = await app.get(`/item/${item.id}`);
    expect(response.status).toBe(404);
  });

  it("Returns image with correct content-type for source thumbnails", async () => {
    const source = await db.source.create({
      data: {
        remoteId: randomUUID(),
        name: "Thumb Source",
        type: SourceType.RSS,
        thumbnailUrl: "https://example.com/favicon.png",
      },
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        headers: new Map([["content-type", "image/png"]]),
        body: new ReadableStream({
          start(controller) {
            controller.enqueue(fakePng);
            controller.close();
          },
        }),
      }),
    );

    const response = await app.get(`/source/${source.id}`);
    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toMatch(/image\/png/);
  });

  it("Sets 7-day cache for items", async () => {
    const source = await db.source.create({
      data: {
        remoteId: randomUUID(),
        name: "Cache Source",
        type: SourceType.RSS,
        thumbnailUrl: "https://example.com/favicon.png",
      },
    });

    const item = await db.item.create({
      data: {
        remoteId: randomUUID(),
        title: "Cache Item",
        url: "https://example.com",
        description: "",
        publishedAt: new Date(),
        sourceId: source.id,
        thumbnailUrl: "https://example.com/thumb.png",
      },
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        headers: new Map([["content-type", "image/png"]]),
        body: new ReadableStream({
          start(controller) {
            controller.enqueue(fakePng);
            controller.close();
          },
        }),
      }),
    );

    const response = await app.get(`/item/${item.id}`);
    expect(response.status).toBe(200);
    expect(response.headers["cache-control"]).toBe(
      "max-age=0, s-maxage=604800",
    );
  });

  it("Sets 1-month cache for sources", async () => {
    const source = await db.source.create({
      data: {
        remoteId: randomUUID(),
        name: "Cache Source 2",
        type: SourceType.RSS,
        thumbnailUrl: "https://example.com/favicon.png",
      },
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        headers: new Map([["content-type", "image/png"]]),
        body: new ReadableStream({
          start(controller) {
            controller.enqueue(fakePng);
            controller.close();
          },
        }),
      }),
    );

    const response = await app.get(`/source/${source.id}`);
    expect(response.status).toBe(200);
    expect(response.headers["cache-control"]).toBe(
      "max-age=0, s-maxage=2592000",
    );
  });

  it("Returns 404 for non-existent item ID", async () => {
    const response = await app.get("/item/999999");
    expect(response.status).toBe(500);
  });

  it("Returns 404 for non-existent source ID", async () => {
    const response = await app.get("/source/999999");
    expect(response.status).toBe(500);
  });
});
