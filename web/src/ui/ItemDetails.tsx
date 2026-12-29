import { useEffect, useRef } from "react";
import api from "../api";
import { notify } from "../hooks/useNotification";
import * as style from "./ItemDetails.css";
import { Button } from "../components/form/Button";
import { Markdown } from "../components/data/Markdown";

const { mutation } = api(`${import.meta.env.VITE_API_URL}/graphql`);

export type Item = {
  id: number;
  title: string;
  url: string;
  description: string | null;
  hasThumbnail: boolean;
  publishedAt: Date;
  seenAt: Date | null;
  source: {
    id: number;
    name: string;
    hasThumbnail: boolean;
  };
};

// Long enough to leave out the articles skipped by holding an arrow key
const SEEN_DELAY = 100;

type ItemDetailsProps = {
  item: Item;
  onPrevious: () => void;
  onNext: () => void;
  onSeenAtChange: (itemId: number, seenAt: Date | null) => void;
};

export const ItemDetails = ({
  item,
  onPrevious,
  onNext,
  onSeenAtChange,
}: ItemDetailsProps) => {
  const saving = useRef<Promise<unknown>>(Promise.resolve());

  const changeSeenAt = (seenAt: Date | null) => {
    onSeenAtChange(item.id, seenAt);

    // One at a time, so that the last change is also the last one saved
    saving.current = saving.current.then(async () => {
      try {
        await (seenAt
          ? mutation.markAsSeen(["id"], { itemId: item.id, seenAt })
          : mutation.markAsUnseen(["id"], { itemId: item.id }));
      } catch {
        onSeenAtChange(item.id, seenAt ? null : new Date());
        notify(
          `Could not mark "${item.title}" as ${seenAt ? "seen" : "unseen"}.`,
          "error",
        );
      }
    });
  };

  useEffect(() => {
    if (item.seenAt) return;

    const timer = setTimeout(() => changeSeenAt(new Date()), SEEN_DELAY);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id]);

  return (
    <div className={style.details}>
      <div className={style.item}>
        <div className={style.header}>
          <div className={style.source}>
            {item.source.hasThumbnail && (
              <img
                alt=""
                loading="lazy"
                src={`${import.meta.env.VITE_API_URL}/thumbnail/source/${item.source.id}`}
                className={style.sourceThumbnail}
              />
            )}
            {item.source.name} -{" "}
            {new Date(item.publishedAt).toLocaleDateString()}
          </div>
          <div className={style.actions}>
            <Button onClick={onPrevious}>Previous</Button>
            <Button
              onClick={() => changeSeenAt(item.seenAt ? null : new Date())}
            >
              Mark as {item.seenAt ? "unseen" : "seen"}
            </Button>
            <Button onClick={onNext}>Next</Button>
          </div>
        </div>
        <h2>
          <a className={style.link} href={item.url} target="_blank">
            {item.title}
          </a>
        </h2>

        <div className={style.content}>
          {item.hasThumbnail && (
            <img
              alt=""
              loading="lazy"
              src={`${import.meta.env.VITE_API_URL}/thumbnail/item/${item.id}`}
              className={style.image}
            />
          )}
          {item.description && <Markdown>{item.description}</Markdown>}
        </div>
      </div>
    </div>
  );
};
