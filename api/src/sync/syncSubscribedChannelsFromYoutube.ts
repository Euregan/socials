import { db } from "../database";
import {
  getSubscribedChannels,
  refreshAccessToken,
} from "../externalApi/google";
import { subscribeToVideos } from "../externalApi/pubsubhubbub";
import { SourceType, type User } from "../generated/prisma";

const syncUser = async (user: User) => {
  const channels = await getSubscribedChannels(
    await refreshAccessToken(user.googleRefreshToken!),
  );
  const noLongerFollowed = {
    userId: user.id,
    source: {
      type: SourceType.Youtube,
      remoteId: {
        notIn: channels.map((channel) => channel.snippet.resourceId.channelId),
      },
    },
  };

  const { count: removed } = await db.subscription.deleteMany({
    where: noLongerFollowed,
  });
  // Following the channel again on Youtube then brings it back
  await db.removedChannel.deleteMany({ where: noLongerFollowed });

  const knownSourceIds = new Set(
    [
      ...(await db.subscription.findMany({ where: { userId: user.id } })),
      ...(await db.removedChannel.findMany({ where: { userId: user.id } })),
    ].map(({ sourceId }) => sourceId),
  );

  const added = [];
  for (const { snippet } of channels) {
    const data = {
      name: snippet.title,
      type: SourceType.Youtube,
      remoteId: snippet.resourceId.channelId,
      description: snippet.description,
      thumbnailUrl: snippet.thumbnails.default.url,
    };
    const source = await db.source.upsert({
      where: { remoteId: data.remoteId },
      create: data,
      update: data,
    });

    if (knownSourceIds.has(source.id)) continue;

    await db.subscription.upsert({
      where: { userId_sourceId: { sourceId: source.id, userId: user.id } },
      create: { sourceId: source.id, userId: user.id },
      update: {},
    });
    added.push(source);
  }

  if (process.env.NODE_ENV !== "development") {
    for (const source of added) await subscribeToVideos(source.remoteId);
  }

  return { added: added.length, removed };
};

export const syncSubscribedChannelsFromYoutube = async () => {
  // TODO: Paginate it to prevent OOM
  const users = await db.user.findMany({
    where: { googleRefreshToken: { not: null } },
  });

  const total = { added: 0, removed: 0 };
  for (const user of users) {
    // One user revoking their access shouldn't prevent syncing the others
    try {
      const { added, removed } = await syncUser(user);
      total.added += added;
      total.removed += removed;
    } catch (error) {
      console.error(`Could not sync the channels of user ${user.id}`, error);
    }
  }

  return total;
};
