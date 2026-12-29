import { useCallback, useEffect } from "react";
import { createStore, useStore } from "zustand";
import { notify } from "./useNotification";
import api, { useDeleteSourceMutation, type SourceType } from "../api";

const { query } = api(`${import.meta.env.VITE_API_URL}/graphql`);

export type Source = {
  id: number;
  name: string;
  hasThumbnail: boolean;
  type: SourceType;
  remoteId: string;
};

type SourceState = {
  loading: boolean;
  sources: Array<Source>;
  /** Goes up when sources were added, as they come with new items */
  revision: number;
  setSources: (sources: Array<Source>) => void;
};

const sourceStore = createStore<SourceState>()((set) => ({
  loading: true,
  sources: [],
  revision: 0,
  setSources: (sources) => set({ sources, loading: false }),
}));

const fetchSources = () =>
  query.sources(["id", "name", "hasThumbnail", "type", "remoteId"]);

let status: "blank" | "initializing" | "initialized" = "blank";

export const useSources = () => {
  const { sources, revision, loading, setSources } = useStore(sourceStore);

  const [deleteSource] = useDeleteSourceMutation(["id"]);

  useEffect(() => {
    if (status === "blank") {
      status = "initializing";
      fetchSources()
        .then((sources) => {
          status = "initialized";
          setSources(sources);
        })
        .catch(() => {
          status = "blank";
          notify("Could not load your sources.", "error");
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = useCallback(async () => {
    setSources(await fetchSources());
    sourceStore.setState(({ revision }) => ({ revision: revision + 1 }));
  }, [setSources]);

  const remove = useCallback(
    async (sourceId: number) => {
      await deleteSource({ sourceId });
      // TODO: Handle concurrency
      setSources(sources.filter((source) => source.id !== sourceId));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sources],
  );

  return {
    sources,
    revision,
    refresh,
    remove,
    loading,
  };
};
