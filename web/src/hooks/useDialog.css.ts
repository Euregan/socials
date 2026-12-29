import { createVar, style } from "@vanilla-extract/css";
import { theme } from "../theme.css";

export const anchorName = createVar();

export const dialogTop = createVar();
export const dialogLeft = createVar();

export const anchor = style({
  anchorName: anchorName,
});

export const dialog = style({
  // Positioned by hand where anchors are not supported
  margin: 0,
  top: dialogTop,
  left: dialogLeft,

  "@supports": {
    "(position-anchor: --anchor)": {
      inset: "auto",
      positionAnchor: anchorName,
      positionArea: "bottom span-right",
      positionTryFallbacks:
        "bottom span-right, bottom span-left, top span-right, top span-left",
      marginTop: theme.spacing.small,
      marginBottom: theme.spacing.small,
    },
  },
});
