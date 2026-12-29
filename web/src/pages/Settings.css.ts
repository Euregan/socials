import { style } from "@vanilla-extract/css";
import { row, stack } from "../components/utilities.css";
import { link as linkStyle } from "../components/navigation/Link.css";
import * as button from "../components/form/Button.css";
import { theme } from "../theme.css";

export const settings = style({
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  // Lets the lists scroll instead of growing past the bottom of the page
  gridTemplateRows: "minmax(0, 1fr)",
  minHeight: 0,
  gap: theme.spacing.large,
});

export const section = style([stack({ gap: "medium" }), { minHeight: 0 }]);

export const sources = style([
  stack({ gap: "small" }),
  {
    overflow: "auto",
  },
]);

export const source = style([
  row({ gap: "small", verticalAlignment: "center" }),
  {
    vars: {
      [button.height]: "32px",
      [button.iconSize]: "16px",
    },
  },
]);

export const link = style([linkStyle, row({ gap: "small" })]);
