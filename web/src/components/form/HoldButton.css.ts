import { createVar, fallbackVar, style } from "@vanilla-extract/css";
import { theme } from "../../theme.css";
import { button as baseButton, iconSize } from "./Button.css";

export const holdDuration = createVar();

export const button = style([
  baseButton,
  {
    color: theme.color.foreground.danger,
    overflow: "hidden",
    padding: 0,
    aspectRatio: "1/1",
    fontSize: fallbackVar(iconSize, "20px"),
    touchAction: "none",
    userSelect: "none",
  },
]);

export const progress = style({
  position: "absolute",
  inset: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "white",
  background: theme.color.foreground.danger,
  clipPath: "inset(0 100% 0 0)",
  transition: `clip-path 200ms ${theme.easing.out}`,
  selectors: {
    "[data-holding=true] > &": {
      clipPath: "inset(0 0 0 0)",
      transition: `clip-path ${holdDuration} linear`,
    },
  },
});
