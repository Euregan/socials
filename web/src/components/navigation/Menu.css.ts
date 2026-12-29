import { style, styleVariants } from "@vanilla-extract/css";
import { stack } from "../utilities.css";
import { theme } from "../../theme.css";
import { button } from "../form/Button.css";

export const menu = style([
  stack({ gap: "large" }),
  {
    padding: theme.spacing.medium,
    borderRight: theme.border.default,
    boxShadow: "0px 1px 2px 0px #1018280D",
    height: "min(100%, 100vh)",
    boxSizing: "border-box",
    overflow: "hidden",
  },
]);

const sourceWrapperBase = style({ minHeight: 36, width: 36 });
export const sourceWrapper = styleVariants({
  inactive: [sourceWrapperBase],
  active: [sourceWrapperBase, { overflow: "hidden" }],
});

export const scrollableSources = styleVariants({
  inactive: {},
  active: { overflowY: "auto", height: "100%" },
});

export const link = style([
  button,
  {
    width: 36,
    padding: 0,
    fontSize: 20,
    selectors: {
      "&[aria-current=page]": {
        background: theme.color.background.accent,
        borderColor: theme.color.foreground.active,
      },
    },
  },
]);

const sourcesBase = style({
  padding: 0,
  margin: 0,
  listStyle: "none",
  position: "relative",
});
export const sources = styleVariants({
  inactive: [sourcesBase, {}],
  active: [
    sourcesBase,
    stack({ gap: "small" }),
    {
      marginTop: theme.spacing.small,
      alignItems: "center",
      overflow: "hidden",
    },
  ],
});

const peeking = `${sourceWrapper.inactive}:has(${link}:hover) &`;

export const source = style({
  borderRadius: 4,
  width: "fit-content",
  overflow: "hidden",

  selectors: {
    [`${sources.inactive} &`]: {
      position: "absolute",
      zIndex: -1,
      top: 0,
      left: 8,
      opacity: 0,
      transform: "translateY(-20px)",
      transition: `transform 200ms ${theme.easing.out}, opacity 200ms ${theme.easing.out}`,
    },
  },

  "@media": {
    "(hover: hover) and (pointer: fine)": {
      selectors: {
        [peeking]: { opacity: 1 },
        [`${peeking}:nth-child(1)`]: {
          transform: "translateY(-12px)",
        },
        [`${peeking}:nth-child(2)`]: {
          transform: "translateY(-4px)",
          filter: "contrast(66%) brightness(133%)",
          zIndex: -2,
        },
        [`${peeking}:nth-child(3)`]: {
          transform: "translateY(4px)",
          filter: "contrast(33%) brightness(166%)",
          zIndex: -3,
        },
      },
    },
    "(prefers-reduced-motion: reduce)": {
      selectors: {
        [`${sources.inactive} &`]: {
          transition: `opacity 200ms ${theme.easing.out}`,
        },
      },
    },
  },
});

export const settings = style([
  stack({ gap: "medium", verticalAlignment: "bottom" }),
  { flexGrow: 1 },
]);
