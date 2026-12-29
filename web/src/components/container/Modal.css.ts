import { style } from "@vanilla-extract/css";
import { theme } from "../../theme.css";

const transition = (duration: string) =>
  `opacity ${duration} ${theme.easing.out}, transform ${duration} ${theme.easing.out}, overlay ${duration} allow-discrete, display ${duration} allow-discrete`;

export const modal = style({
  outline: "none",
  border: "none",
  maxHeight: "90vh",
  maxWidth: "90vw",
  boxSizing: "border-box",
  boxShadow: theme.shadow.floating,
  padding: 24,
  borderRadius: 8,
  overflow: "auto",
  overscrollBehavior: "contain",
  background: "white",
  color: "inherit",

  opacity: 0,
  transition: transition("150ms"),

  selectors: {
    "&[open]": {
      display: "flex",
      flexDirection: "column",
      gap: 16,
      opacity: 1,
      transition: transition("200ms"),
      "@starting-style": { opacity: 0 },
    },
    "&::backdrop": {
      background: theme.color.background.backdrop,
      opacity: 0,
      transition: transition("150ms"),
    },
    "&[open]::backdrop": {
      opacity: 1,
      transition: transition("200ms"),
      "@starting-style": { opacity: 0 },
    },
  },

  "@media": {
    "(prefers-reduced-motion: no-preference)": {
      transform: "scale(0.97)",
      selectors: {
        "&[open]": {
          transform: "scale(1)",
          "@starting-style": { transform: "scale(0.97)" },
        },
      },
    },
  },
});
