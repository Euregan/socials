import { createTheme, fontFace } from "@vanilla-extract/css";
import inter from "./assets/inter.woff2";

const mainFont = fontFace({
  src: `url(${inter}) format("woff2")`,
  // Without a range, the browser treats the variable font as regular only
  fontWeight: "100 900",
  fontDisplay: "swap",
});

export const [themeClass, theme] = createTheme({
  color: {
    foreground: {
      default: "#33415C",
      subtle: "#667185",
      active: "#0D54D1",
      hover: "#6E98E3",
      disabled: "#667185",
      danger: "#C2352B",
    },
    background: {
      hover: "#E7EEFA",
      danger: "#E7AEAA",
      accent: "#B1C9F1",
      backdrop: "rgba(16, 24, 40, 0.4)",
    },
  },
  font: {
    main: mainFont,
  },
  easing: {
    out: "cubic-bezier(0.23, 1, 0.32, 1)",
  },
  shadow: {
    floating:
      "1px 1px 0px rgba(126, 138, 164, 0.05), 2px 4px 8px rgba(50, 62, 83, 0.08)",
  },
  spacing: {
    small: "8px",
    medium: "16px",
    large: "24px",
  },
  border: {
    default: "1px solid #CCD0D6",
  },
});
