import { useEffect, useRef, type ReactNode } from "react";
import * as style from "./Tooltip.css";

const DELAY = 400;
const GAP = 8;

// Shared, so that moving from one button to the next skips the delay
let lastHiddenAt = -Infinity;

type TooltipProps = {
  text: string;
  children: ReactNode;
};

export const Tooltip = ({ text, children }: TooltipProps) => {
  const anchor = useRef<HTMLSpanElement>(null);
  const tooltip = useRef<HTMLSpanElement>(null);
  const timer = useRef<number>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const show = (instant: boolean) => {
    if (!anchor.current || !tooltip.current) return;

    tooltip.current.dataset.instant = String(instant);
    tooltip.current.showPopover();

    const { top, left, right, height } = anchor.current.getBoundingClientRect();
    const { offsetWidth, offsetHeight } = tooltip.current;
    tooltip.current.style.top = `${top + (height - offsetHeight) / 2}px`;
    tooltip.current.style.left = `${
      right + GAP + offsetWidth > window.innerWidth
        ? left - GAP - offsetWidth
        : right + GAP
    }px`;
  };

  const hide = () => {
    clearTimeout(timer.current);
    if (tooltip.current?.matches(":popover-open")) {
      tooltip.current.hidePopover();
      lastHiddenAt = performance.now();
    }
  };

  return (
    <span
      ref={anchor}
      className={style.anchor}
      onPointerEnter={(event) => {
        if (event.pointerType === "touch") return;
        if (performance.now() - lastHiddenAt < 300) show(true);
        else timer.current = window.setTimeout(() => show(false), DELAY);
      }}
      onPointerLeave={hide}
      onFocus={(event) => {
        if (event.target.matches(":focus-visible")) show(true);
      }}
      onBlur={hide}
      onClick={hide}
    >
      {children}
      {/* The button already carries this text as its accessible name */}
      <span
        ref={tooltip}
        popover="manual"
        aria-hidden
        className={style.tooltip}
      >
        {text}
      </span>
    </span>
  );
};
