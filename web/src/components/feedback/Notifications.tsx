import { useEffect, useRef } from "react";
import { useNotification } from "../../hooks/useNotification";
import * as style from "./Notifications.css";

export const Notifications = () => {
  const notification = useNotification();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!notification) return;

    const element = ref.current;
    element?.showPopover();
    const timer = setTimeout(() => element?.hidePopover(), 5000);

    return () => {
      clearTimeout(timer);
      // Showing it again is what puts it above a modal opened in the meantime
      if (element?.isConnected) element.hidePopover();
    };
  }, [notification]);

  return (
    <div
      ref={ref}
      popover="manual"
      role={notification?.type === "error" ? "alert" : "status"}
      className={style.notification[notification?.type ?? "success"]}
    >
      {notification?.message}
    </div>
  );
};
