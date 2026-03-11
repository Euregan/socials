import { describe, it, expect, vi } from "vitest";
import { db } from "../database";
import { SourceType } from "../generated/prisma";
import { randomUUID } from "node:crypto";
import argon2 from "argon2";

const mocks = vi.hoisted(() => ({
  fetchFeed: vi.fn(),
}));

vi.mock(import("../externalApi/rss"), () => ({
  fetchFeed: mocks.fetchFeed,
}));

const { importFeed, syncRssFeeds } = await import("./syncRssFeeds");

const makeFeed = (
  overrides: {
    title?: string;
    description?: string;
    thumbnail?: string | null;
    items?: Array<{
      guid?: string;
      link?: string;
      title?: string;
      content?: string;
      thumbnail?: string | null;
      isoDate?: string;
      pubDate?: string;
    }>;
  } = {},
) => ({
  title: overrides.title ?? "Test Feed",
  description: overrides.description ?? "A test feed",
  thumbnail: overrides.thumbnail ?? null,
  items: overrides.items ?? [
    {
      guid: randomUUID(),
      link: `https://example.com/${randomUUID()}`,
      title: "Article 1",
      content: "Some content",
      thumbnail: null,
      isoDate: "2024-06-01T00:00:00Z",
      pubDate: "Sat, 01 Jun 2024 00:00:00 GMT",
    },
    {
      guid: randomUUID(),
      link: `https://example.com/${randomUUID()}`,
      title: "Article 2",
      content: "More content",
      thumbnail: "https://example.com/img.png",
      isoDate: "2024-06-02T00:00:00Z",
      pubDate: "Sun, 02 Jun 2024 00:00:00 GMT",
    },
  ],
});

describe("importFeed", () => {
  it("Creates source, subscription, items, and userItems", async () => {
    const feedUrl = `https://${randomUUID()}.com/rss`;
    const feed = makeFeed();
    mocks.fetchFeed.mockResolvedValue(feed);

    const user = await db.user.create({
      data: {
        email: `${randomUUID()}@test.com`,
        password: await argon2.hash("pass"),
      },
    });

    const source = await importFeed(feedUrl, user.id);

    expect(source.remoteId).toBe(feedUrl);
    expect(source.name).toBe("Test Feed");
    expect(source.type).toBe(SourceType.RSS);

    const subscription = await db.subscription.findUnique({
      where: { userId_sourceId: { userId: user.id, sourceId: source.id } },
    });
    expect(subscription).not.toBeNull();

    const items = await db.item.findMany({
      where: { sourceId: source.id },
    });
    expect(items).toHaveLength(2);

    const userItems = await db.userItem.findMany({
      where: { userId: user.id, item: { sourceId: source.id } },
    });
    expect(userItems).toHaveLength(2);
  });

  it("Is idempotent — calling twice doesn't duplicate items", async () => {
    const feedUrl = `https://${randomUUID()}.com/rss`;
    const feed = makeFeed();
    mocks.fetchFeed.mockResolvedValue(feed);

    const user = await db.user.create({
      data: {
        email: `${randomUUID()}@test.com`,
        password: await argon2.hash("pass"),
      },
    });

    await importFeed(feedUrl, user.id);
    await importFeed(feedUrl, user.id);

    const source = await db.source.findUniqueOrThrow({
      where: { remoteId: feedUrl },
    });

    const items = await db.item.findMany({
      where: { sourceId: source.id },
    });
    expect(items).toHaveLength(2);
  });

  it("Uses feed URL as remoteId for source", async () => {
    const feedUrl = `https://${randomUUID()}.com/feed.xml`;
    mocks.fetchFeed.mockResolvedValue(makeFeed());

    const user = await db.user.create({
      data: {
        email: `${randomUUID()}@test.com`,
        password: await argon2.hash("pass"),
      },
    });

    const source = await importFeed(feedUrl, user.id);
    expect(source.remoteId).toBe(feedUrl);
  });
});

describe("syncRssFeeds", () => {
  it("Syncs all RSS sources and creates UserItems for subscribers", async () => {
    const feedUrl = `https://${randomUUID()}.com/rss`;
    const feed = makeFeed();
    mocks.fetchFeed.mockResolvedValue(feed);

    const user = await db.user.create({
      data: {
        email: `${randomUUID()}@test.com`,
        password: await argon2.hash("pass"),
      },
    });

    // Create source and subscription manually (simulating a previously imported feed)
    const source = await db.source.create({
      data: {
        remoteId: feedUrl,
        name: "Sync Source",
        type: SourceType.RSS,
      },
    });

    await db.subscription.create({
      data: { userId: user.id, sourceId: source.id },
    });

    const count = await syncRssFeeds();
    expect(count).toBeGreaterThanOrEqual(1);

    const items = await db.item.findMany({
      where: { sourceId: source.id },
    });
    expect(items.length).toBeGreaterThanOrEqual(2);

    const userItems = await db.userItem.findMany({
      where: { userId: user.id, item: { sourceId: source.id } },
    });
    expect(userItems.length).toBeGreaterThanOrEqual(2);
  });

  it("Updates source thumbnailUrl if missing and feed has one", async () => {
    const feedUrl = `https://${randomUUID()}.com/rss`;
    mocks.fetchFeed.mockResolvedValue(
      makeFeed({ thumbnail: "https://example.com/favicon.png" }),
    );

    const source = await db.source.create({
      data: {
        remoteId: feedUrl,
        name: "No Thumb",
        type: SourceType.RSS,
        thumbnailUrl: null,
      },
    });

    await db.subscription.create({
      data: {
        userId: (
          await db.user.create({
            data: {
              email: `${randomUUID()}@test.com`,
              password: await argon2.hash("pass"),
            },
          })
        ).id,
        sourceId: source.id,
      },
    });

    await syncRssFeeds();

    const updated = await db.source.findUniqueOrThrow({
      where: { id: source.id },
    });
    expect(updated.thumbnailUrl).toBe("https://example.com/favicon.png");
  });

  it("Doesn't duplicate existing items", async () => {
    const feedUrl = `https://${randomUUID()}.com/rss`;
    const feed = makeFeed();
    mocks.fetchFeed.mockResolvedValue(feed);

    const user = await db.user.create({
      data: {
        email: `${randomUUID()}@test.com`,
        password: await argon2.hash("pass"),
      },
    });

    const source = await db.source.create({
      data: {
        remoteId: feedUrl,
        name: "Dedup Source",
        type: SourceType.RSS,
      },
    });

    await db.subscription.create({
      data: { userId: user.id, sourceId: source.id },
    });

    await syncRssFeeds();
    await syncRssFeeds();

    const items = await db.item.findMany({
      where: { sourceId: source.id },
    });
    expect(items).toHaveLength(2);
  });
});
