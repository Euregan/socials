import { defineConfig, scalar } from "enodia";

export default defineConfig({
  schema: "../schema.graphql",
  client: {
    path: "./src/api.ts",
    react: {
      // @ts-expect-error TS doesn't know this file runs on node
      url: `${process.env.VITE_API_URL}/graphql`,
    },
  },
  scalars: {
    Date: scalar<Date, string>({
      encode: (value) => value.toISOString(),
      decode: (value) => new Date(value),
    }),
  },
});
