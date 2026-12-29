import { useCallback, useEffect, useRef, useState } from "react";
import type { SourceType } from "../api";
import { ItemCard } from "../ui/ItemCard";
import { ItemDetails } from "../ui/ItemDetails";
import { useSources } from "../hooks/useSources";
import { useUnseenItems } from "../hooks/useUnseenItems";
import * as style from "./Feed.css";
import { Button } from "../components/form/Button";
import { Spinner } from "../components/data/Spinner";
import { RefreshCw } from "lucide-react";

type FeedProps = {
  source?: SourceType;
  groupId?: number;
};

export const Feed = ({ source, groupId }: FeedProps) => {
  const { loading, sources, revision } = useSources();

  const { items, total, hasMore, failed, refresh, loadMore, setSeenAt } =
    useUnseenItems({ sourceType: source, groupId, revision });

  const [selectedItemId, setSelectedItemId] = useState<null | number>(null);
  const selectedItem = items.find((item) => item.id === selectedItemId);

  const itemCardsRefs = useRef<Array<HTMLLIElement>>([]);
  const listRef = useRef<HTMLUListElement>(null);
  const listEndRef = useRef<HTMLLIElement>(null);

  const hasSources = sources.length > 0;
  useEffect(() => {
    if (!listEndRef.current || failed) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) loadMore();
      },
      // Starts loading ahead of time, so that scrolling doesn't have to stop
      { root: listRef.current, rootMargin: "0px 0px 1000px 0px" },
    );
    observer.observe(listEndRef.current);
    return () => observer.disconnect();
  }, [loadMore, failed, hasSources]);

  const previous = useCallback(() => {
    if (!selectedItem) return;

    const currentIndex = items.findIndex((item) => item.id === selectedItem.id);
    const previousItem = currentIndex >= 0 ? items[currentIndex - 1] : null;

    if (previousItem) {
      setSelectedItemId(previousItem.id);
      itemCardsRefs.current[currentIndex - 2]?.scrollIntoView({
        block: "start",
      });
    }
  }, [items, selectedItem]);

  const next = useCallback(() => {
    if (!selectedItem) {
      if (items.length > 0) setSelectedItemId(items[0].id);
      return;
    }

    const currentIndex = items.findIndex((item) => item.id === selectedItem.id);
    const nextItem = currentIndex >= 0 ? items[currentIndex + 1] : null;

    if (nextItem) {
      setSelectedItemId(nextItem.id);
      itemCardsRefs.current[currentIndex + 2]?.scrollIntoView({ block: "end" });
    }
  }, [items, selectedItem]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (
        // Alt + arrow is how browsers go back and forward
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        document.querySelector("dialog[open]") ||
        (event.target instanceof Element &&
          event.target.closest("input, textarea, select"))
      ) {
        return;
      }

      switch (event.key) {
        case "ArrowUp":
        case "ArrowLeft":
          event.preventDefault();
          previous();
          break;
        case "ArrowDown":
        case "ArrowRight":
          event.preventDefault();
          next();
          break;
      }
    };

    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [next, previous]);

  if (loading) {
    return (
      <div className={style.empty}>
        <Spinner />
      </div>
    );
  }

  if (!hasSources) {
    return (
      <div className={style.empty}>
        Nothing here yet, but you can start by adding a source on the left!
      </div>
    );
  }

  return (
    <div className={style.feed}>
      <div className={style.itemsWrapper}>
        <div className={style.actions}>
          <div className={style.counter}>
            {total > 0 &&
              `${items.filter((item) => item.seenAt !== null).length}/${total}`}
          </div>
          <Button
            label="Refresh"
            onClick={() => {
              setSelectedItemId(null);
              return refresh();
            }}
          >
            <RefreshCw />
          </Button>
        </div>
        <ul ref={listRef} className={style.items}>
          {items.map((item, index) => (
            <li
              key={item.id}
              ref={(card) => {
                if (card) itemCardsRefs.current[index] = card;
              }}
            >
              <ItemCard
                highlighted={selectedItemId === item.id}
                item={item}
                onClick={(event) => {
                  event.stopPropagation();
                  event.preventDefault();
                  setSelectedItemId(item.id);
                }}
              />
            </li>
          ))}
          {hasMore && (
            <li ref={listEndRef} className={style.listEnd}>
              {failed ? <Button onClick={loadMore}>Retry</Button> : <Spinner />}
            </li>
          )}
        </ul>
      </div>

      {selectedItem ? (
        // The key makes every article start from its top
        <div key={selectedItem.id} className={style.details}>
          <ItemDetails
            item={selectedItem}
            onPrevious={previous}
            onNext={next}
            onSeenAtChange={setSeenAt}
          />
        </div>
      ) : (
        <div className={style.empty}>
          {items.length > 0 && "Pick an article, or press ↓ to start reading."}
          {items.length === 0 && !hasMore && "You're all caught up!"}
        </div>
      )}
    </div>
  );
};
