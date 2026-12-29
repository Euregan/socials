import { style, styleVariants } from "@vanilla-extract/css";
import { theme } from "../../theme.css";

const base = style({
  inset: "auto",
  bottom: theme.spacing.large,
  right: theme.spacing.large,
  margin: 0,
  maxWidth: 360,
  boxSizing: "border-box",
  padding: `12px ${theme.spacing.medium}`,
  border: theme.border.default,
  borderRadius: 8,
  background: "white",
  boxShadow: theme.shadow.floating,
  fontSize: 14,
  overflowWrap: "anywhere",

  opacity: 0,
  transition:
    "opacity 200ms ease, transform 200ms ease, overlay 200ms allow-discrete, display 200ms allow-discrete",

  selectors: {
    "&:popover-open": {
      opacity: 1,
      transform: "translateY(0)",
      transition:
        "opacity 400ms ease, transform 400ms ease, overlay 400ms allow-discrete, display 400ms allow-discrete",
      "@starting-style": { opacity: 0 },
    },
  },

  "@media": {
    "(prefers-reduced-motion: no-preference)": {
      transform: "translateY(100%)",
      selectors: {
        "&:popover-open": {
          "@starting-style": { transform: "translateY(100%)" },
        },
      },
    },
  },
});

export const notification = styleVariants({
  success: [base, { color: theme.color.foreground.default }],
  error: [
    base,
    {
      color: theme.color.foreground.danger,
      borderColor: theme.color.foreground.danger,
    },
  ],
});
