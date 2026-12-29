import { useState } from "react";
import { useAddRssFeedMutation, useUploadOpmlMutation } from "../api";
import { TextField } from "../components/form/TextField";
import { Button } from "../components/form/Button";
import { Youtube } from "lucide-react";
import { useUser } from "../hooks/useUser";
import { useSources } from "../hooks/useSources";
import { useAction } from "../hooks/useAction";
import { notify } from "../hooks/useNotification";
import { FileField } from "../components/form/FileField";
import { FormError } from "../components/feedback/FormError";
import * as style from "./NewSource.css";

type NewSourceProps = {
  onAdded: () => void;
};

export const NewSource = ({ onAdded }: NewSourceProps) => {
  const { user } = useUser();

  const [addRssFeed] = useAddRssFeedMutation(["name"]);
  const [uploadOpml] = useUploadOpmlMutation(["id"]);

  const [newRssFeedUrl, setNewRssFeedUrl] = useState("");
  const [importCount, setImportCount] = useState(0);

  const { sources, refresh } = useSources();
  const { run, pending, error } = useAction<"add">();

  const youtubeConnected = sources.some((source) => source.type === "Youtube");

  return user ? (
    <>
      <form
        onSubmit={(event) => {
          event.stopPropagation();
          event.preventDefault();
          run("add", async () => {
            const { name } = await addRssFeed({ url: newRssFeedUrl });
            setNewRssFeedUrl("");
            onAdded();
            notify(`Added ${name}`, "success");
            await refresh();
          });
        }}
        className={style.section}
      >
        <h2>Add new feed</h2>

        <TextField
          label="RSS URL"
          value={newRssFeedUrl}
          onChange={setNewRssFeedUrl}
          required
        />

        <FormError>{error}</FormError>

        <div className={style.actions}>
          <Button type="submit" loading={pending === "add"}>
            Add
          </Button>
        </div>
      </form>

      <section className={style.section}>
        <h2>Connect an integration</h2>

        <div className={style.integrations}>
          <a
            href={
              youtubeConnected
                ? undefined
                : `${import.meta.env.VITE_API_URL}/google/connect`
            }
            className={style.button}
            aria-disabled={youtubeConnected}
            aria-label={
              youtubeConnected ? "Youtube is connected" : "Connect Youtube"
            }
          >
            <Youtube />
          </a>
        </div>
      </section>

      <section className={style.section}>
        <h2>Import feeds</h2>
        <FileField
          // Empties the field once its content has been imported
          key={importCount}
          label="OPML file"
          maxSize={1000}
          onChange={async (file) => {
            if (!file) return;

            const imported = await uploadOpml({ content: await file.text() });
            if (imported.length === 0) throw new Error("No feed was imported");

            setImportCount((count) => count + 1);
            onAdded();
            notify(
              `Imported ${imported.length} ${imported.length === 1 ? "feed" : "feeds"}`,
              "success",
            );
            await refresh();
          }}
        />
      </section>
    </>
  ) : (
    <></>
  );
};
