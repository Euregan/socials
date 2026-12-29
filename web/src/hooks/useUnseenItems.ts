import { useCallback, useEffect, useRef, useState } from "react";
import api, { type SourceType } from "../api";
import type { Item } from "../ui/ItemDetails";

const { query } = api(`${import.meta.env.VITE_API_URL}/graphql`);

const PAGE_SIZE = 30;

type UnseenItemsFilters = {
  sourceType?: SourceType;
  groupId?: number;
  /** Loads the items again when it changes */
  revision: number;
};

export const useUnseenItems = ({
  sourceType,
  groupId,
  revision,
}: UnseenItemsFilters) => {
  const [items, setItems] = useState<Array<Item>>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [failed, setFailed] = useState(false);

  const latestRequest = useRef(0);
  const loading = useRef(false);

  const load = useCallback(
    async (after?: number) => {
      const request = ++latestRequest.current;
      loading.current = true;
      setFailed(false);

      try {
        const page = await query.unseen(
          [
            "total",
            "hasMore",
            {
              items: [
                "id",
                "title",
                "description",
                "hasThumbnail",
                "url",
                "publishedAt",
                "seenAt",
                { source: ["id", "name", "hasThumbnail"] },
              ],
            },
          ],
          { first: PAGE_SIZE, after, sourceType, groupId },
        );

        // The filters changed or the feed was refreshed in the meantime
        if (request !== latestRequest.current) return;

        setItems((items) => (after ? [...items, ...page.items] : page.items));
        setHasMore(page.hasMore);
        // Later totals leave out what was read since the first page
        if (!after) setTotal(page.total);
      } catch (error) {
        console.error(error);
        if (request === latestRequest.current) setFailed(true);
      } finally {
        if (request === latestRequest.current) loading.current = false;
      }
    },
    [sourceType, groupId],
  );

  const refresh = useCallback(() => {
    setItems([]);
    setTotal(0);
    setHasMore(true);
    return load();
  }, [load]);

  useEffect(() => {
    refresh();
  }, [refresh, revision]);

  const loadMore = useCallback(() => {
    if (loading.current || !hasMore) return;
    load(items[items.length - 1]?.id);
  }, [load, items, hasMore]);

  const setSeenAt = useCallback(
    (itemId: number, seenAt: Date | null) =>
      setItems((items) =>
        items.map((item) => (item.id === itemId ? { ...item, seenAt } : item)),
      ),
    [],
  );

  return { items, total, hasMore, failed, refresh, loadMore, setSeenAt };
};
