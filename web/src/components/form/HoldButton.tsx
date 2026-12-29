import { useEffect, useRef, useState, type ReactNode } from "react";
import { assignInlineVars } from "@vanilla-extract/dynamic";
import { notify } from "../../hooks/useNotification";
import { Spinner } from "../data/Spinner";
import { Tooltip } from "../feedback/Tooltip";
import * as style from "./HoldButton.css";

const HOLD_DURATION = 800;

type HoldButtonProps = {
  /** Completes "Hold to ..." */
  action: string;
  children: ReactNode;
  onHold: () => Promise<unknown>;
};

export const HoldButton = ({ action, children, onHold }: HoldButtonProps) => {
  const [holding, setHolding] = useState(false);
  const [loading, setLoading] = useState(false);
  const timer = useRef<number>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const cancel = () => {
    clearTimeout(timer.current);
    setHolding(false);
  };

  const start = () => {
    if (loading) return;

    clearTimeout(timer.current);
    setHolding(true);
    timer.current = window.setTimeout(async () => {
      setHolding(false);
      setLoading(true);
      try {
        await onHold();
      } catch (error) {
        notify(
          error instanceof Error ? error.message : "Something went wrong.",
          "error",
        );
      } finally {
        setLoading(false);
      }
    }, HOLD_DURATION);
  };

  return (
    <Tooltip text={`Hold to ${action}`}>
      <button
        type="button"
        className={style.button}
        style={assignInlineVars({ [style.holdDuration]: `${HOLD_DURATION}ms` })}
        aria-label={`Hold to ${action}`}
        aria-busy={loading}
        aria-disabled={loading}
        data-holding={holding}
        onPointerDown={(event) => {
          if (event.button === 0) start();
        }}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          if (!event.repeat) start();
        }}
        onKeyUp={cancel}
        onBlur={cancel}
      >
        {loading ? <Spinner /> : children}
        <span className={style.progress} aria-hidden>
          {children}
        </span>
      </button>
    </Tooltip>
  );
};
