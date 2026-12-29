import { type RefObject, useId, useState } from "react";
import { theme } from "../theme.css";

export const useDialog = (anchor: RefObject<HTMLElement | null>) => {
  const id = useId();

  const [dialogTop, setDialogTop] = useState("0px");
  const [dialogLeft, setDialogLeft] = useState("0px");

  const updatePosition = () => {
    if (!anchor.current) return;

    const { bottom, left } = anchor.current.getBoundingClientRect();
    setDialogTop(`calc(${bottom}px + ${theme.spacing.small})`);
    setDialogLeft(`${left}px`);
  };

  return { anchorName: `--${id}`, dialogTop, dialogLeft, updatePosition };
};
