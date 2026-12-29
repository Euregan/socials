import type { IncomingMessage } from "node:http";
import jsonwebtoken from "jsonwebtoken";
import { z } from "zod";

export const getUserId = (request: IncomingMessage) => {
  const jwt = request.headers.cookie
    ?.split(";")
    .map((cookie) => cookie.trim().split("="))
    .find(([key]) => key === "jwt");

  return jwt
    ? z
        .object({ id: z.number() })
        .parse(jsonwebtoken.verify(jwt[1], process.env.JWT_SECRET!)).id
    : null;
};
