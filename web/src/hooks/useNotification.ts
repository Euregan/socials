import { createStore, useStore } from "zustand";

type Notification = {
  id: number;
  message: string;
  type: "success" | "error";
};

const notificationStore = createStore<{ notification: Notification | null }>()(
  () => ({ notification: null }),
);

export const notify = (message: string, type: Notification["type"]) =>
  notificationStore.setState(({ notification }) => ({
    notification: { id: (notification?.id ?? 0) + 1, message, type },
  }));

export const useNotification = () =>
  useStore(notificationStore, ({ notification }) => notification);
