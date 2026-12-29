import { describe, it, expect, beforeEach } from "vitest";
import graphqlRouter from "./graphql";
import { db } from "../database";
import { SourceType } from "../generated/prisma";
import request from "supertest";
import express from "express";
import jsonwebtoken from "jsonwebtoken";
import { randomUUID } from "node:crypto";

const app = request(express().use(graphqlRouter));

const jwtCookie = (userId: number, email: string) =>
  `jwt=${jsonwebtoken.sign({ id: userId, email }, process.env.JWT_SECRET!)}`;

const gql = (
  query: string,
  variables: Record<string, unknown> = {},
  cookie?: string,
) => {
  const req = app.post("/").set("Content-Type", "application/json");
  if (cookie) req.set("Cookie", cookie);
  return req.send({ query, variables });
};

describe("GraphQL", () => {
  describe("Auth mutations", () => {
    it("signup creates a user and returns a JWT cookie", async () => {
      const email = `${randomUUID()}@test.com`;

      const response = await gql(
        `mutation ($email: String!, $password: String!) {
          signup(email: $email, password: $password) { id email }
        }`,
        { email, password: "secret123" },
      );

      expect(response.status).toBe(200);
      expect(response.body.data.signup.email).toBe(email);

      const setCookie = response.headers["set-cookie"];
      expect(setCookie).toBeDefined();
      expect(setCookie[0]).toMatch(/^jwt=/);

      const user = await db.user.findUniqueOrThrow({
        where: { email },
      });
      expect(user.email).toBe(email);
    });

    it("signup with duplicate email returns error", async () => {
      const email = `${randomUUID()}@test.com`;

      await gql(
        `mutation ($email: String!, $password: String!) {
          signup(email: $email, password: $password) { id }
        }`,
        { email, password: "secret123" },
      );

      const response = await gql(
        `mutation ($email: String!, $password: String!) {
          signup(email: $email, password: $password) { id }
        }`,
        { email, password: "other" },
      );

      expect(response.status).toBe(200);
      expect(response.body.errors).toBeDefined();
    });

    it("login with correct credentials returns JWT cookie", async () => {
      const email = `${randomUUID()}@test.com`;

      await gql(
        `mutation ($email: String!, $password: String!) {
          signup(email: $email, password: $password) { id }
        }`,
        { email, password: "secret123" },
      );

      const response = await gql(
        `mutation ($email: String!, $password: String!) {
          login(email: $email, password: $password) { id email }
        }`,
        { email, password: "secret123" },
      );

      expect(response.status).toBe(200);
      expect(response.body.data.login.email).toBe(email);
      expect(response.headers["set-cookie"][0]).toMatch(/^jwt=/);
    });

    it("login with wrong password returns error", async () => {
      const email = `${randomUUID()}@test.com`;

      await gql(
        `mutation ($email: String!, $password: String!) {
          signup(email: $email, password: $password) { id }
        }`,
        { email, password: "secret123" },
      );

      const response = await gql(
        `mutation ($email: String!, $password: String!) {
          login(email: $email, password: $password) { id }
        }`,
        { email, password: "wrong" },
      );

      expect(response.status).toBe(200);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].message).toMatch(/password doesn't match/);
    });

    it("login with nonexistent user returns error", async () => {
      const response = await gql(
        `mutation ($email: String!, $password: String!) {
          login(email: $email, password: $password) { id }
        }`,
        { email: `${randomUUID()}@test.com`, password: "any" },
      );

      expect(response.status).toBe(200);
      expect(response.body.errors).toBeDefined();
    });
  });

  describe("Authenticated queries", () => {
    const createUserWithData = async () => {
      const email = `${randomUUID()}@test.com`;

      const signupResponse = await gql(
        `mutation ($email: String!, $password: String!) {
          signup(email: $email, password: $password) { id }
        }`,
        { email, password: "pass" },
      );

      const userId = signupResponse.body.data.signup.id;
      const cookie = jwtCookie(userId, email);

      const source = await db.source.create({
        data: {
          remoteId: randomUUID(),
          name: "Test Source",
          type: SourceType.RSS,
        },
      });

      const subscription = await db.subscription.create({
        data: { userId, sourceId: source.id },
      });

      const item = await db.item.create({
        data: {
          remoteId: randomUUID(),
          title: "Test Item",
          url: "https://example.com",
          description: "desc",
          publishedAt: new Date(),
          sourceId: source.id,
        },
      });

      await db.userItem.create({
        data: { userId, itemId: item.id },
      });

      return { userId, email, cookie, source, subscription, item };
    };

    it("unseen returns unseen items for the user", async () => {
      const { cookie, item } = await createUserWithData();

      const response = await gql(
        `{ unseen(first: 10) { items { id title } } }`,
        {},
        cookie,
      );

      expect(response.body.data.unseen.items).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: item.id, title: "Test Item" }),
        ]),
      );
    });

    it("unseen leaves out the sources the user unsubscribed from", async () => {
      const { cookie, subscription } = await createUserWithData();
      await db.subscription.delete({ where: { id: subscription.id } });

      const response = await gql(
        `{ unseen(first: 10) { total items { id } } }`,
        {},
        cookie,
      );

      expect(response.body.data.unseen).toEqual({ total: 0, items: [] });
    });

    it("unseen does not return other users' items", async () => {
      const { item } = await createUserWithData();
      const otherEmail = `${randomUUID()}@test.com`;
      const otherSignup = await gql(
        `mutation ($email: String!, $password: String!) {
          signup(email: $email, password: $password) { id }
        }`,
        { email: otherEmail, password: "pass" },
      );
      const otherCookie = jwtCookie(
        otherSignup.body.data.signup.id,
        otherEmail,
      );

      const response = await gql(
        `{ unseen(first: 10) { items { id } } }`,
        {},
        otherCookie,
      );

      const ids = response.body.data.unseen.items.map(
        (i: { id: number }) => i.id,
      );
      expect(ids).not.toContain(item.id);
    });

    it("sources returns subscribed sources", async () => {
      const { cookie, source } = await createUserWithData();

      const response = await gql(`{ sources { id name } }`, {}, cookie);

      expect(response.body.data.sources).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: source.id, name: "Test Source" }),
        ]),
      );
    });

    it("groups returns user's groups with sources", async () => {
      const { cookie, subscription } = await createUserWithData();

      const group = await db.group.create({
        data: {
          name: "My Group",
          icon: "star",
          excludeFromGlobalView: false,
          subscriptions: { connect: { id: subscription.id } },
        },
      });

      const response = await gql(`{ groups { id name icon } }`, {}, cookie);

      expect(response.body.data.groups).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: group.id,
            name: "My Group",
            icon: "star",
          }),
        ]),
      );
    });

    it("youtubeChannels returns all YouTube sources for admin", async () => {
      const email = `${randomUUID()}@test.com`;
      const signupResp = await gql(
        `mutation ($email: String!, $password: String!) {
          signup(email: $email, password: $password) { id }
        }`,
        { email, password: "pass" },
      );
      const userId = signupResp.body.data.signup.id;

      await db.user.update({
        where: { id: userId },
        data: { admin: true },
      });

      const ytSource = await db.source.create({
        data: {
          remoteId: randomUUID(),
          name: "YT Channel",
          type: SourceType.Youtube,
        },
      });

      const cookie = jwtCookie(userId, email);
      const response = await gql(
        `{ youtubeChannels { id name type } }`,
        {},
        cookie,
      );

      expect(response.body.data.youtubeChannels).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: ytSource.id,
            name: "YT Channel",
            type: "Youtube",
          }),
        ]),
      );
    });

    it("youtubeChannels throws for non-admin", async () => {
      const email = `${randomUUID()}@test.com`;
      const signupResp = await gql(
        `mutation ($email: String!, $password: String!) {
          signup(email: $email, password: $password) { id }
        }`,
        { email, password: "pass" },
      );
      const cookie = jwtCookie(signupResp.body.data.signup.id, email);

      const response = await gql(`{ youtubeChannels { id } }`, {}, cookie);

      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].message).toBe("Unauthorized");
    });
  });

  describe("Authenticated mutations", () => {
    const setup = async () => {
      const email = `${randomUUID()}@test.com`;
      const signupResp = await gql(
        `mutation ($email: String!, $password: String!) {
          signup(email: $email, password: $password) { id }
        }`,
        { email, password: "pass" },
      );
      const userId = signupResp.body.data.signup.id;
      const cookie = jwtCookie(userId, email);

      const source = await db.source.create({
        data: {
          remoteId: randomUUID(),
          name: "Mutation Source",
          type: SourceType.RSS,
        },
      });

      const subscription = await db.subscription.create({
        data: { userId, sourceId: source.id },
      });

      const item = await db.item.create({
        data: {
          remoteId: randomUUID(),
          title: "Mutation Item",
          url: "https://example.com/item",
          description: "desc",
          publishedAt: new Date(),
          sourceId: source.id,
        },
      });

      await db.userItem.create({
        data: { userId, itemId: item.id },
      });

      return { userId, email, cookie, source, subscription, item };
    };

    it("markAsSeen sets seenAt on UserItem", async () => {
      const { cookie, item, userId } = await setup();
      const seenAt = new Date().toISOString();

      const response = await gql(
        `mutation ($itemId: Int!, $seenAt: Date!) {
          markAsSeen(itemId: $itemId, seenAt: $seenAt) { id }
        }`,
        { itemId: item.id, seenAt },
        cookie,
      );

      expect(response.body.data.markAsSeen.id).toBe(item.id);

      const userItem = await db.userItem.findUniqueOrThrow({
        where: { userId_itemId: { userId, itemId: item.id } },
      });
      expect(userItem.seenAt).not.toBeNull();

      const unseenResp = await gql(
        `{ unseen(first: 10) { items { id } } }`,
        {},
        cookie,
      );
      const unseenIds = unseenResp.body.data.unseen.items.map(
        (i: { id: number }) => i.id,
      );
      expect(unseenIds).not.toContain(item.id);
    });

    it("markAsUnseen clears seenAt", async () => {
      const { cookie, item, userId } = await setup();

      await db.userItem.update({
        where: { userId_itemId: { userId, itemId: item.id } },
        data: { seenAt: new Date() },
      });

      const response = await gql(
        `mutation ($itemId: Int!) {
          markAsUnseen(itemId: $itemId) { id }
        }`,
        { itemId: item.id },
        cookie,
      );

      expect(response.body.data.markAsUnseen.id).toBe(item.id);

      const userItem = await db.userItem.findUniqueOrThrow({
        where: { userId_itemId: { userId, itemId: item.id } },
      });
      expect(userItem.seenAt).toBeNull();
    });

    it("deleteSource remembers the removed Youtube channels only", async () => {
      const { cookie, userId, source: rssFeed } = await setup();
      const channel = await db.source.create({
        data: {
          remoteId: randomUUID(),
          name: "Channel",
          type: SourceType.Youtube,
          subscriptions: { create: { userId } },
        },
      });

      for (const sourceId of [rssFeed.id, channel.id]) {
        await gql(
          `mutation ($sourceId: Int!) {
            deleteSource(sourceId: $sourceId) { id }
          }`,
          { sourceId },
          cookie,
        );
      }

      expect(await db.subscription.count({ where: { userId } })).toBe(0);
      expect(
        await db.removedChannel.findMany({ where: { userId } }),
      ).toMatchObject([{ sourceId: channel.id }]);
    });

    it("deleteSource removes subscription but source still exists", async () => {
      const { cookie, source, userId } = await setup();

      const response = await gql(
        `mutation ($sourceId: Int!) {
          deleteSource(sourceId: $sourceId) { id name }
        }`,
        { sourceId: source.id },
        cookie,
      );

      expect(response.body.data.deleteSource.id).toBe(source.id);

      const sub = await db.subscription.findUnique({
        where: { userId_sourceId: { userId, sourceId: source.id } },
      });
      expect(sub).toBeNull();

      const sourceStillExists = await db.source.findUnique({
        where: { id: source.id },
      });
      expect(sourceStillExists).not.toBeNull();
    });

    it("createGroup creates group linked to subscriptions", async () => {
      const { cookie, source } = await setup();

      const response = await gql(
        `mutation ($sourceIds: [Int]!, $name: String!, $icon: String!, $excludeFromGlobalView: Boolean!) {
          createGroup(sourceIds: $sourceIds, name: $name, icon: $icon, excludeFromGlobalView: $excludeFromGlobalView) {
            id name icon excludeFromGlobalView
          }
        }`,
        {
          sourceIds: [source.id],
          name: "New Group",
          icon: "folder",
          excludeFromGlobalView: false,
        },
        cookie,
      );

      expect(response.body.data.createGroup).toMatchObject({
        name: "New Group",
        icon: "folder",
        excludeFromGlobalView: false,
      });

      const group = await db.group.findUniqueOrThrow({
        where: { id: response.body.data.createGroup.id },
        include: { subscriptions: true },
      });
      expect(group.subscriptions).toHaveLength(1);
    });

    it("updateGroup updates name, icon, and sources", async () => {
      const { cookie, source, subscription } = await setup();

      const group = await db.group.create({
        data: {
          name: "Old Name",
          icon: "old",
          excludeFromGlobalView: false,
          subscriptions: { connect: { id: subscription.id } },
        },
      });

      const response = await gql(
        `mutation ($groupId: Int!, $sourceIds: [Int]!, $name: String!, $icon: String!, $excludeFromGlobalView: Boolean!) {
          updateGroup(groupId: $groupId, sourceIds: $sourceIds, name: $name, icon: $icon, excludeFromGlobalView: $excludeFromGlobalView) {
            id name icon
          }
        }`,
        {
          groupId: group.id,
          sourceIds: [source.id],
          name: "Updated Name",
          icon: "updated",
          excludeFromGlobalView: true,
        },
        cookie,
      );

      expect(response.body.data.updateGroup).toMatchObject({
        id: group.id,
        name: "Updated Name",
        icon: "updated",
      });
    });

    it("deleteGroup deletes group only if user owns it", async () => {
      const { cookie, subscription } = await setup();

      const group = await db.group.create({
        data: {
          name: "To Delete",
          icon: "trash",
          excludeFromGlobalView: false,
          subscriptions: { connect: { id: subscription.id } },
        },
      });

      const response = await gql(
        `mutation ($groupId: Int!) {
          deleteGroup(groupId: $groupId) { id }
        }`,
        { groupId: group.id },
        cookie,
      );

      expect(response.body.data.deleteGroup.id).toBe(group.id);

      const deleted = await db.group.findUnique({
        where: { id: group.id },
      });
      expect(deleted).toBeNull();
    });
  });

  describe("Unseen pagination", () => {
    const setup = async () => {
      const user = await db.user.create({
        data: { email: `${randomUUID()}@test.com`, password: "doesntmatter" },
      });
      const cookie = jwtCookie(user.id, user.email);

      const createSource = async (
        type: SourceType,
        publicationDates: Array<string>,
      ) => {
        const source = await db.source.create({
          data: { remoteId: randomUUID(), name: "Source", type },
        });
        const subscription = await db.subscription.create({
          data: { userId: user.id, sourceId: source.id },
        });

        const itemIds: Array<number> = [];
        for (const publishedAt of publicationDates) {
          const item = await db.item.create({
            data: {
              remoteId: randomUUID(),
              title: "Item",
              url: "https://example.com",
              description: "",
              publishedAt: new Date(publishedAt),
              sourceId: source.id,
              users: { create: { userId: user.id } },
            },
          });
          itemIds.push(item.id);
        }

        return { subscription, itemIds };
      };

      return {
        user,
        createSource,
        createGroup: (subscriptionId: number, excludeFromGlobalView: boolean) =>
          db.group.create({
            data: {
              name: "Group",
              icon: "star",
              excludeFromGlobalView,
              subscriptions: { connect: { id: subscriptionId } },
            },
          }),
        getPage: async (variables: Record<string, unknown>) => {
          const { body } = await gql(
            `query ($first: Int!, $after: Int, $sourceType: SourceType, $groupId: Int) {
              unseen(first: $first, after: $after, sourceType: $sourceType, groupId: $groupId) {
                items { id }
                total
                hasMore
              }
            }`,
            variables,
            cookie,
          );

          return {
            errors: body.errors,
            ids: body.data?.unseen.items.map(({ id }: { id: number }) => id),
            total: body.data?.unseen.total,
            hasMore: body.data?.unseen.hasMore,
          };
        },
      };
    };

    it("goes through every item once, newest first, even when dates are equal", async () => {
      const { createSource, getPage } = await setup();
      const {
        itemIds: [oldest, tiedFirst, tiedSecond, newest],
      } = await createSource(SourceType.RSS, [
        "2026-01-01",
        "2026-01-02",
        "2026-01-02",
        "2026-01-03",
      ]);

      expect(await getPage({ first: 2 })).toMatchObject({
        ids: [newest, tiedSecond],
        total: 4,
        hasMore: true,
      });
      expect(await getPage({ first: 2, after: tiedSecond })).toMatchObject({
        ids: [tiedFirst, oldest],
        total: 4,
        hasMore: false,
      });
    });

    it("doesn't skip items when the previous page was marked as seen", async () => {
      const { createSource, getPage, user } = await setup();
      const {
        itemIds: [third, second, first],
      } = await createSource(SourceType.RSS, [
        "2026-01-01",
        "2026-01-02",
        "2026-01-03",
      ]);
      await db.userItem.update({
        where: { userId_itemId: { userId: user.id, itemId: first } },
        data: { seenAt: new Date() },
      });

      expect(await getPage({ first: 2, after: first })).toMatchObject({
        ids: [second, third],
        hasMore: false,
      });
    });

    it("filters by source type and group", async () => {
      const { createSource, createGroup, getPage } = await setup();
      const rss = await createSource(SourceType.RSS, ["2026-01-01"]);
      const youtube = await createSource(SourceType.Youtube, ["2026-01-02"]);
      const excluded = await createSource(SourceType.RSS, ["2026-01-03"]);
      const group = await createGroup(rss.subscription.id, false);
      const excludedGroup = await createGroup(excluded.subscription.id, true);

      expect(await getPage({ first: 10 })).toMatchObject({
        ids: [...youtube.itemIds, ...rss.itemIds],
        total: 2,
      });
      expect(
        await getPage({ first: 10, sourceType: SourceType.RSS }),
      ).toMatchObject({ ids: rss.itemIds, total: 1 });
      expect(await getPage({ first: 10, groupId: group.id })).toMatchObject({
        ids: rss.itemIds,
        total: 1,
      });
      expect(
        await getPage({ first: 10, groupId: excludedGroup.id }),
      ).toMatchObject({ ids: excluded.itemIds, total: 1 });
    });

    it("refuses page sizes that are out of bounds", async () => {
      const { getPage } = await setup();

      expect((await getPage({ first: 0 })).errors).toBeDefined();
      expect((await getPage({ first: 101 })).errors).toBeDefined();
    });
  });

  describe("Authorization", () => {
    it("unseen returns error without JWT", async () => {
      const response = await gql(`{ unseen(first: 10) { items { id } } }`);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].message).toBe("No JWT");
    });

    it("sources returns error without JWT", async () => {
      const response = await gql(`{ sources { id } }`);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].message).toBe("No JWT");
    });

    it("markAsSeen returns error without JWT", async () => {
      const response = await gql(
        `mutation { markAsSeen(itemId: 1, seenAt: "2024-01-01") { id } }`,
      );
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].message).toBe("No JWT");
    });

    it("deleteSource returns error without JWT", async () => {
      const response = await gql(
        `mutation { deleteSource(sourceId: 1) { id } }`,
      );
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].message).toBe("No JWT");
    });
  });
});
