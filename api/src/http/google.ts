import express, { type RequestHandler } from "express";
import validate from "express-zod-safe";
import { z } from "zod";
import { getUserId } from "../authentication";
import { db } from "../database";
import { getSubscribedChannels } from "../externalApi/google";
import jsonwebtoken from "jsonwebtoken";
import { SourceType } from "../generated/prisma";
import querystring from "querystring";

const googleRouter = express.Router();

const STATE_AUDIENCE = "google-oauth";

const authenticate: RequestHandler = (request, response, next) => {
  try {
    const userId = getUserId(request);
    if (userId) {
      response.locals.userId = userId;
      next();
      return;
    }
  } catch (error) {
    console.error(error);
  }

  response.status(401).json({ message: "You need to be logged in" });
};

const isStateValid = (state: string, userId: number) => {
  try {
    return (
      jsonwebtoken.verify(state, process.env.JWT_SECRET!, {
        audience: STATE_AUDIENCE,
      }).sub === userId.toString()
    );
  } catch {
    return false;
  }
};

googleRouter.get("/connect", authenticate, (request, response) => {
  response.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
      scope: [
        "openid",
        "profile",
        "email",
        "https://www.googleapis.com/auth/youtube.readonly",
      ].join(" "),
      access_type: "offline",
      // Google only sends a refresh token again when consent is asked again
      prompt: "consent",
      include_granted_scopes: "true",
      response_type: "code",
      redirect_uri: `${process.env.API_URL}/google/auth`,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      state: jsonwebtoken.sign({}, process.env.JWT_SECRET!, {
        subject: response.locals.userId.toString(),
        audience: STATE_AUDIENCE,
        expiresIn: "10m",
      }),
    })}`,
  );
});

const query = z.object({
  code: z.string(),
  state: z.string(),
});
googleRouter.get(
  "/auth",
  authenticate,
  validate({ query }),
  async (request, response) => {
    // Without this, anyone could have someone else open a link that connects
    // the wrong Google account to their user
    if (!isStateValid(request.query.state, response.locals.userId)) {
      response.status(403).json({ message: "Invalid state" });
      return;
    }

    try {
      const rawResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: process.env.GOOGLE_CLIENT_ID,
          client_secret: process.env.GOOGLE_CLIENT_SECRET,
          code: request.query.code,
          grant_type: "authorization_code",
          redirect_uri: `${process.env.API_URL}/google/auth`,
        }),
      }).then((response) => response.json());

      const parsedResponse = z
        .object({
          access_token: z.string(),
          expires_in: z.number(),
          refresh_token: z.string().optional(),
        })
        .safeParse(rawResponse);

      const sources = [];
      if (parsedResponse.success) {
        const rawGoogleProfile = await fetch(
          "https://www.googleapis.com/oauth2/v1/userinfo",
          {
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${parsedResponse.data.access_token}`,
            },
          },
        ).then((response) => response.json());

        const googleProfile = z
          .object({
            id: z.string(),
            given_name: z.string(),
            family_name: z.string(),
            email: z.string(),
          })
          .parse(rawGoogleProfile);

        const user = await db.user.update({
          where: { id: response.locals.userId },
          data: {
            googleUserId: googleProfile.id,
            googleAccessToken: parsedResponse.data.access_token,
            googleRefreshToken: parsedResponse.data.refresh_token ?? undefined,
          },
        });

        const channels = await getSubscribedChannels(
          parsedResponse.data.access_token,
        );
        for (const channel of channels) {
          const source = await db.source.upsert({
            where: { remoteId: channel.snippet.resourceId.channelId },
            create: {
              name: channel.snippet.title,
              type: SourceType.Youtube,
              remoteId: channel.snippet.resourceId.channelId,
              description: channel.snippet.description,
              thumbnailUrl: channel.snippet.thumbnails.default.url,
            },
            update: {
              name: channel.snippet.title,
              type: SourceType.Youtube,
              remoteId: channel.snippet.resourceId.channelId,
              description: channel.snippet.description,
              thumbnailUrl: channel.snippet.thumbnails.default.url,
            },
          });

          await db.subscription.upsert({
            where: {
              userId_sourceId: { sourceId: source.id, userId: user.id },
            },
            create: { sourceId: source.id, userId: user.id },
            update: {},
          });

          sources.push(source);
        }
      }

      response.redirect(process.env.WEB_URL!);

      if (process.env.NODE_ENV !== "development") {
        for (const source of sources) {
          await fetch(`https://pubsubhubbub.appspot.com/subscribe`, {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: querystring.stringify({
              "hub.mode": "subscribe",
              "hub.topic": `https://www.youtube.com/xml/feeds/videos.xml?channel_id=${source.remoteId}`,
              "hub.callback": `${process.env.API_URL}/youtube/pubsubhubbub`,
            }),
          });
        }
      }
    } catch (error) {
      console.error(error);
      response.status(500).json({});
    }
  },
);

export default googleRouter;
