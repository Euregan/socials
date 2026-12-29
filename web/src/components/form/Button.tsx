import { useState, type ReactNode } from "react";
import { notify } from "../../hooks/useNotification";
import { Spinner } from "../data/Spinner";
import { Tooltip } from "../feedback/Tooltip";
import * as style from "./Button.css";

type ButtonProps = {
  children: ReactNode;
  /** Names the button when it only contains an icon */
  label?: string;
} & (
  | { type?: "button"; onClick: () => unknown | Promise<unknown> }
  | { type: "submit"; value?: string; loading: boolean }
);

export const Button = ({ children, label, ...props }: ButtonProps) => {
  const [running, setRunning] = useState(false);
  const loading = props.type === "submit" ? props.loading : running;

  const button = (
    <button
      type={props.type ?? "button"}
      value={props.type === "submit" ? props.value : undefined}
      className={style.button}
      aria-label={label}
      aria-busy={loading}
      // Unlike `disabled`, this doesn't take the keyboard focus away
      aria-disabled={loading}
      onClick={async (event) => {
        if (loading) {
          event.preventDefault();
          return;
        }
        if (props.type === "submit") return;

        try {
          const result = props.onClick();
          if (result instanceof Promise) {
            setRunning(true);
            await result;
          }
        } catch (error) {
          notify(
            error instanceof Error ? error.message : "Something went wrong.",
            "error",
          );
        } finally {
          setRunning(false);
        }
      }}
    >
      <span className={style.content}>{children}</span>
      {loading && (
        <span className={style.spinner}>
          <Spinner />
        </span>
      )}
    </button>
  );

  return label ? <Tooltip text={label}>{button}</Tooltip> : button;
};
