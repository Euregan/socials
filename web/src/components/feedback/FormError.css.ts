import { style } from "@vanilla-extract/css";
import { theme } from "../../theme.css";

export const error = style({
  margin: 0,
  fontSize: 14,
  color: theme.color.foreground.danger,
  overflowWrap: "anywhere",
});
