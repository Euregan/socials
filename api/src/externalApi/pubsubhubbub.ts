import querystring from "querystring";

/** Has Youtube tell us about the new videos of a channel */
export const subscribeToVideos = (channelId: string) =>
  fetch(`https://pubsubhubbub.appspot.com/subscribe`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: querystring.stringify({
      "hub.mode": "subscribe",
      "hub.topic": `https://www.youtube.com/xml/feeds/videos.xml?channel_id=${channelId}`,
      "hub.callback": `${process.env.API_URL}/youtube/pubsubhubbub`,
    }),
  });
