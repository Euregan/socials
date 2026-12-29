import type { PointerEvent } from "react";

// The backdrop reports the dialog itself as its target, and so does the padding
export const isOnBackdrop = (event: PointerEvent<HTMLDialogElement>) => {
  const { top, right, bottom, left } =
    event.currentTarget.getBoundingClientRect();

  return (
    event.target === event.currentTarget &&
    (event.clientX < left ||
      event.clientX > right ||
      event.clientY < top ||
      event.clientY > bottom)
  );
};
