import {
  createVar,
  fallbackVar,
  globalStyle,
  style,
} from "@vanilla-extract/css";
import { theme } from "../../theme.css";

export const height = createVar();
export const iconSize = createVar();

export const content = style({
  display: "flex",
  alignItems: "center",
  gap: 8,
  selectors: {
    // The label keeps its place, so that the button does not change size
    "[aria-busy=true] > &": { visibility: "hidden" },
  },
});

export const spinner = style({
  position: "absolute",
  inset: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
});

export const button = style({
  position: "relative",
  background: "white",
  color: theme.color.foreground.active,
  fontWeight: 500,
  fontSize: 14,
  lineHeight: 1,
  height: fallbackVar(height, "36px"),
  display: "flex",
  flexDirection: "row",
  justifyContent: "center",
  alignItems: "center",
  padding: "7px 12px",
  gap: 8,
  border: "1px solid #B1C9F1",
  boxShadow: "0px 1px 2px rgba(16, 24, 40, 0.05)",
  borderRadius: 8,
  cursor: "pointer",
  transition: `transform 160ms ${theme.easing.out}, background-color 150ms ease, border-color 150ms ease, color 150ms ease`,
  whiteSpace: "nowrap",
  textDecoration: "none",
  boxSizing: "border-box",

  "@media": {
    "(hover: hover) and (pointer: fine)": {
      ":hover": {
        borderColor: theme.color.foreground.hover,
        background: theme.color.background.hover,
      },
    },
    "(prefers-reduced-motion: no-preference)": {
      selectors: {
        "&:active:not([aria-disabled=true])": { transform: "scale(0.97)" },
      },
    },
  },

  selectors: {
    [`&:has(> svg:only-child), &:has(> ${content} > svg:only-child)`]: {
      padding: 0,
      fontSize: fallbackVar(iconSize, "20px"),
      aspectRatio: "1/1",
    },
    "&[aria-disabled=true]": {
      cursor: "default",
      borderColor: theme.color.foreground.disabled,
      color: theme.color.foreground.disabled,
    },
    "&[aria-disabled=true]:hover": {
      borderColor: theme.color.foreground.disabled,
      background: "white",
    },
  },
});

globalStyle(`${button} .lucide`, {
  width: "1em",
  height: "1em",
});
