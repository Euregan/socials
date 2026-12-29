import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../database";
import { SourceType } from "../generated/prisma";
import { randomUUID } from "node:crypto";
import { syncSubscribedChannelsFromYoutube } from "./syncSubscribedChannelsFromYoutube";

const createUser = async () => {
  const refreshToken = randomUUID();
  const user = await db.user.create({
    data: {
      email: `${randomUUID()}@test.com`,
      password: "doesntmatter",
      googleRefreshToken: refreshToken,
    },
  });

  return {
    user,
    refreshToken,
    subscribe: async (type: SourceType) =>
      (
        await db.source.create({
          data: {
            remoteId: randomUUID(),
            name: "Source",
            type,
            subscriptions: { create: { userId: user.id } },
          },
        })
      ).remoteId,
    subscriptions: async () =>
      (
        await db.source.findMany({
          where: { subscriptions: { some: { userId: user.id } } },
          orderBy: { id: "asc" },
        })
      ).map((source) => source.remoteId),
  };
};

/** Every page of channels by refresh token. Google refuses the other tokens */
const mockGoogle = (pages: Record<string, Array<Array<string>>>) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, options: RequestInit) => {
      if (url === "https://pubsubhubbub.appspot.com/subscribe") {
        return new Response();
      }

      if (url === "https://oauth2.googleapis.com/token") {
        const token =
          new URLSearchParams(String(options.body)).get("refresh_token") ?? "";

        return token in pages
          ? Response.json({
              access_token: token,
              expires_in: 3600,
              scope: "",
              token_type: "Bearer",
            })
          : Response.json({ error: "invalid_grant" }, { status: 400 });
      }

      const userPages =
        pages[
          new Headers(options.headers)
            .get("Authorization")!
            .replace("Bearer ", "")
        ];
      const page = Number(new URL(url).searchParams.get("pageToken"));
      if (!userPages[page]) return Response.json({}, { status: 500 });

      const thumbnail = { url: "https://test.com/image.png" };
      return Response.json({
        pageInfo: { totalResults: 1, resultsPerPage: 50 },
        nextPageToken:
          page + 1 < userPages.length ? String(page + 1) : undefined,
        items: userPages[page].map((channelId) => ({
          snippet: {
            title: "Channel",
            description: "",
            resourceId: { channelId },
            thumbnails: {
              default: thumbnail,
              medium: thumbnail,
              high: thumbnail,
            },
          },
        })),
      });
    }),
  );

describe("syncSubscribedChannelsFromYoutube", () => {
  beforeEach(async () => {
    await db.user.updateMany({ data: { googleRefreshToken: null } });
    vi.stubEnv("NODE_ENV", "development");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("removes only the channels missing from every page", async () => {
    const user = await createUser();
    const first = await user.subscribe(SourceType.Youtube);
    const second = await user.subscribe(SourceType.Youtube);
    await user.subscribe(SourceType.Youtube);
    const rss = await user.subscribe(SourceType.RSS);
    mockGoogle({ [user.refreshToken]: [[first], [second]] });

    expect(await syncSubscribedChannelsFromYoutube()).toEqual({
      added: 0,
      removed: 1,
    });
    expect(await user.subscriptions()).toEqual([first, second, rss]);
  });

  it("keeps everything when Google fails, and still syncs the other users", async () => {
    const revoked = await createUser();
    const revokedChannel = await revoked.subscribe(SourceType.Youtube);
    const failing = await createUser();
    const failingChannel = await failing.subscribe(SourceType.Youtube);
    const working = await createUser();
    await working.subscribe(SourceType.Youtube);
    mockGoogle({ [failing.refreshToken]: [], [working.refreshToken]: [[]] });

    expect(await syncSubscribedChannelsFromYoutube()).toEqual({
      added: 0,
      removed: 1,
    });
    expect(await revoked.subscriptions()).toEqual([revokedChannel]);
    expect(await failing.subscriptions()).toEqual([failingChannel]);
    expect(await working.subscriptions()).toEqual([]);
  });

  it("adds the new channels and asks for their videos only once", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const user = await createUser();
    const existing = await user.subscribe(SourceType.Youtube);
    const added = randomUUID();
    mockGoogle({ [user.refreshToken]: [[existing, added]] });

    expect(await syncSubscribedChannelsFromYoutube()).toEqual({
      added: 1,
      removed: 0,
    });
    expect(await syncSubscribedChannelsFromYoutube()).toEqual({
      added: 0,
      removed: 0,
    });
    expect(await user.subscriptions()).toEqual([existing, added]);

    const topics = vi
      .mocked(fetch)
      .mock.calls.filter(([url]) => String(url).includes("pubsubhubbub"))
      .map(([, options]) =>
        new URLSearchParams(String(options?.body)).get("hub.topic"),
      );
    expect(topics).toEqual([
      `https://www.youtube.com/xml/feeds/videos.xml?channel_id=${added}`,
    ]);
  });

  it("leaves out a removed channel until it is followed again on Youtube", async () => {
    const user = await createUser();
    const channelId = randomUUID();
    const source = await db.source.create({
      data: {
        remoteId: channelId,
        name: "Channel",
        type: SourceType.Youtube,
        removedBy: { create: { userId: user.user.id } },
      },
    });

    mockGoogle({ [user.refreshToken]: [[channelId]] });
    await syncSubscribedChannelsFromYoutube();
    expect(await user.subscriptions()).toEqual([]);

    mockGoogle({ [user.refreshToken]: [[]] });
    await syncSubscribedChannelsFromYoutube();
    expect(
      await db.removedChannel.count({ where: { sourceId: source.id } }),
    ).toBe(0);

    mockGoogle({ [user.refreshToken]: [[channelId]] });
    await syncSubscribedChannelsFromYoutube();
    expect(await user.subscriptions()).toEqual([channelId]);
  });
});
