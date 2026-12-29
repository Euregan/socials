import { afterEach, describe, expect, it, vi } from "vitest";
import googleRouter from "./google";
import { db } from "../database";
import { SourceType } from "../generated/prisma";
import request from "supertest";
import express from "express";
import jsonwebtoken from "jsonwebtoken";
import { randomUUID } from "node:crypto";

const createUser = async (googleRefreshToken?: string) => {
  const user = await db.user.create({
    data: {
      email: `${randomUUID()}@test.com`,
      password: "doesntmatter",
      googleRefreshToken,
    },
  });

  return {
    user,
    cookie: `other=cookie; jwt=${jsonwebtoken.sign(
      { id: user.id, email: user.email },
      process.env.JWT_SECRET!,
    )}`,
  };
};

const setup = async ({
  refreshToken,
  storedRefreshToken,
}: { refreshToken?: string; storedRefreshToken?: string } = {}) => {
  vi.stubEnv("GOOGLE_CLIENT_ID", "client-id");
  vi.stubEnv("NODE_ENV", "development");

  const channelId = randomUUID();
  const fetchMock = vi.fn(async (url: string, options?: RequestInit) => {
    if (url === "https://oauth2.googleapis.com/token") {
      return Response.json({
        access_token: "access-token",
        expires_in: 3600,
        refresh_token: refreshToken,
      });
    }

    expect(new Headers(options?.headers).get("Authorization")).toBe(
      "Bearer access-token",
    );

    return Response.json(
      url === "https://www.googleapis.com/oauth2/v1/userinfo"
        ? {
            id: "google-id",
            given_name: "Ada",
            family_name: "Lovelace",
            email: "ada@test.com",
          }
        : {
            pageInfo: { totalResults: 1, resultsPerPage: 50 },
            items: [
              {
                snippet: {
                  title: "Channel",
                  description: "",
                  resourceId: { channelId },
                  thumbnails: {
                    default: { url: "https://test.com/default.png" },
                    medium: { url: "https://test.com/medium.png" },
                    high: { url: "https://test.com/high.png" },
                  },
                },
              },
            ],
          },
    );
  });
  vi.stubGlobal("fetch", fetchMock);

  const api = request(express().use(googleRouter));

  return {
    ...(await createUser(storedRefreshToken)),
    api,
    channelId,
    fetchMock,
    connect: async (cookie: string) =>
      new URL(
        (await api.get("/connect").set("Cookie", cookie)).headers.location,
      ).searchParams,
  };
};

describe("Google", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("requires being logged in", async () => {
    const { api, fetchMock } = await setup();

    expect((await api.get("/connect")).status).toBe(401);
    expect((await api.get("/connect").set("Cookie", "jwt=wrong")).status).toBe(
      401,
    );
    expect(
      (await api.get("/auth").query({ code: "code", state: "state" })).status,
    ).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks for consent so that Google sends a refresh token every time", async () => {
    const { connect, cookie } = await setup();

    const parameters = await connect(cookie);

    expect(parameters.get("prompt")).toBe("consent");
    expect(parameters.get("access_type")).toBe("offline");
  });

  it("connects the logged in user and imports their subscriptions", async () => {
    const { api, connect, cookie, user, channelId } = await setup({
      refreshToken: "refresh-token",
    });

    const response = await api
      .get("/auth")
      .query({ code: "code", state: (await connect(cookie)).get("state") })
      .set("Cookie", cookie);

    expect(response.status).toBe(302);
    expect(
      await db.user.findUniqueOrThrow({
        where: { id: user.id },
        include: { subscriptions: { include: { source: true } } },
      }),
    ).toMatchObject({
      googleUserId: "google-id",
      googleRefreshToken: "refresh-token",
      subscriptions: [{ source: { remoteId: channelId } }],
    });
  });

  it("imports the subscriptions when Google sends no refresh token", async () => {
    const { api, connect, cookie, user } = await setup({
      storedRefreshToken: "stored-refresh-token",
    });

    const response = await api
      .get("/auth")
      .query({ code: "code", state: (await connect(cookie)).get("state") })
      .set("Cookie", cookie);

    expect(response.status).toBe(302);
    expect(
      await db.user.findUniqueOrThrow({
        where: { id: user.id },
        include: { subscriptions: true },
      }),
    ).toMatchObject({
      googleRefreshToken: "stored-refresh-token",
      subscriptions: [{ userId: user.id }],
    });
  });

  it("brings back the removed channels", async () => {
    const { api, connect, cookie, user, channelId } = await setup({
      refreshToken: "refresh-token",
    });
    await db.source.create({
      data: {
        remoteId: channelId,
        name: "Channel",
        type: SourceType.Youtube,
        removedBy: { create: { userId: user.id } },
      },
    });

    await api
      .get("/auth")
      .query({ code: "code", state: (await connect(cookie)).get("state") })
      .set("Cookie", cookie);

    expect(
      await db.user.findUniqueOrThrow({
        where: { id: user.id },
        include: { subscriptions: true, removedChannels: true },
      }),
    ).toMatchObject({
      subscriptions: [{ userId: user.id }],
      removedChannels: [],
    });
  });

  it("refuses a state that wasn't issued to the logged in user", async () => {
    const { api, connect, cookie, user, fetchMock } = await setup();
    const attacker = await createUser();

    const states = [
      (await connect(attacker.cookie)).get("state"),
      user.id.toString(),
      cookie.split("jwt=")[1],
      jsonwebtoken.sign({}, process.env.JWT_SECRET!, {
        subject: user.id.toString(),
        audience: "google-oauth",
        expiresIn: -1,
      }),
    ];

    for (const state of states) {
      const response = await api
        .get("/auth")
        .query({ code: "code", state })
        .set("Cookie", cookie);

      expect(response.status).toBe(403);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
