import { globalStyle, style } from "@vanilla-extract/css";
import * as dialogStyle from "../../hooks/useDialog.css";
import * as textFieldStyle from "./TextField.css";
import { row, stack } from "../utilities.css";
import { theme } from "../../theme.css";

export const select = style([
  stack({ gap: "small" }),
  { width: "fit-content", fontWeight: 500, fontSize: 14, lineHeight: 1 },
]);

export const button = style([
  row({ verticalAlignment: "center", gap: "small" }),
  dialogStyle.anchor,
  {
    background: "none",
    color: "inherit",
    fontSize: 16,
    cursor: "pointer",
    height: 36,
    padding: "0 12px",
    border: theme.border.default,
    borderRadius: 8,
    boxSizing: "border-box",
    boxShadow: "0px 1px 2px 0px #1018280D",
    transition: `transform 160ms ${theme.easing.out}`,
    "@media": {
      "(prefers-reduced-motion: no-preference)": {
        ":active": { transform: "scale(0.97)" },
      },
    },
  },
]);

export const anchorName = dialogStyle.anchorName;
export const dialogTop = dialogStyle.dialogTop;
export const dialogLeft = dialogStyle.dialogLeft;

export const dropdown = style([
  dialogStyle.dialog,
  {
    width: 280,
    maxHeight: 320,
    padding: 0,
    border: "none",
    color: "inherit",
    overflow: "hidden",
    boxShadow: theme.shadow.floating,
    borderRadius: 8,
    transformOrigin: "top left",
    transition: `opacity 150ms ${theme.easing.out}, transform 150ms ${theme.easing.out}`,

    "::backdrop": {
      opacity: 0,
    },

    selectors: {
      "&[open]": {
        display: "flex",
        flexDirection: "column",
        "@starting-style": { opacity: 0 },
      },
    },

    "@media": {
      "(prefers-reduced-motion: no-preference)": {
        selectors: {
          "&[open]": { "@starting-style": { transform: "scale(0.97)" } },
        },
      },
    },

    vars: {
      [textFieldStyle.height]: "30px",
    },
  },
]);

export const search = style({
  padding: theme.spacing.small,
});

export const options = style([
  stack(),
  {
    gap: 0,
    overflow: "auto",
    overscrollBehavior: "contain",
  },
]);

export const option = style({
  fontSize: 14,
  "@media": {
    "(hover: hover) and (pointer: fine)": {
      ":hover": { background: theme.color.background.hover },
    },
  },
});

globalStyle(`${option} > label`, {
  padding: "6px 16px",
});

globalStyle(`${option} input`, {
  flexShrink: 0,
});

globalStyle(`${option} .lucide`, {
  width: 14,
  height: 14,
  flexShrink: 0,
});

export const hint = style({
  padding: "6px 16px",
  fontSize: 13,
  color: theme.color.foreground.subtle,
});
