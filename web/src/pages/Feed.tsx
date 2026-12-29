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
  const { items, total, hasMore, failed, refresh, loadMore, setSeenAt } =
    useUnseenItems({ sourceType: source, groupId });

  const { loading, sources } = useSources();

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

      const previousPreviousItem = itemCardsRefs.current[currentIndex - 2];
      if (previousPreviousItem) {
        previousPreviousItem.scrollIntoView({
          block: "start",
          behavior: "smooth",
        });
      }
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

      const nextNextItem = itemCardsRefs.current[currentIndex + 2];
      if (nextNextItem) {
        nextNextItem.scrollIntoView({ block: "end", behavior: "smooth" });
      }
    }
  }, [items, selectedItem]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      switch (event.key) {
        case "ArrowUp":
          event.preventDefault();
          event.stopPropagation();
          previous();
          break;
        case "ArrowDown":
          event.preventDefault();
          event.stopPropagation();
          next();
          break;
      }
    };

    document.addEventListener("keyup", handler);
    return () => document.removeEventListener("keyup", handler);
  }, [next, previous]);

  return (
    <div className={sources && sources.length === 0 ? style.empty : style.feed}>
      {!loading && sources.length === 0 && (
        <>Nothing here yet, but you can start by adding a source on the left!</>
      )}

      {hasSources && (
        <>
          <div className={style.itemsWrapper}>
            <div className={style.actions}>
              <div>
                {items.filter((item) => item.seenAt !== null).length}/{total}
              </div>
              <Button
                onClick={() => {
                  setSelectedItemId(null);
                  refresh();
                }}
              >
                <RefreshCw />
              </Button>
            </div>
            <ul
              ref={listRef}
              className={style.items}
              onKeyDown={(event) => {
                if (["ArrowUp", "ArrowDown"].includes(event.key)) {
                  event.preventDefault();
                }
              }}
            >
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
                  {failed ? (
                    <Button onClick={loadMore}>Retry</Button>
                  ) : (
                    <Spinner />
                  )}
                </li>
              )}
            </ul>
          </div>

          <div className={style.details}>
            {selectedItem && (
              <ItemDetails
                item={selectedItem}
                onPrevious={previous}
                onNext={next}
                onSeen={() => setSeenAt(selectedItem.id, new Date())}
                onUnseen={() => setSeenAt(selectedItem.id, null)}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
};
