import { style } from "@vanilla-extract/css";
import { theme } from "../../theme.css";

export const anchor = style({ display: "flex", width: "fit-content" });

export const tooltip = style({
  inset: "auto",
  margin: 0,
  padding: "6px 8px",
  border: "none",
  borderRadius: 6,
  background: theme.color.foreground.default,
  color: "white",
  fontSize: 12,
  fontWeight: 500,
  lineHeight: 1,
  whiteSpace: "nowrap",
  pointerEvents: "none",
  transformOrigin: "left center",

  selectors: {
    "&:popover-open": {
      opacity: 1,
      transition: `opacity 125ms ${theme.easing.out}, transform 125ms ${theme.easing.out}`,
      "@starting-style": { opacity: 0 },
    },
    "&[data-instant=true]": { transitionDuration: "0ms" },
  },

  "@media": {
    "(prefers-reduced-motion: no-preference)": {
      selectors: {
        "&:popover-open": {
          transform: "scale(1)",
          "@starting-style": { transform: "scale(0.97)" },
        },
      },
    },
  },
});
