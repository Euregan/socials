import { useState } from "react";
import { useAddRssFeedMutation, useUploadOpmlMutation } from "../api";
import { TextField } from "../components/form/TextField";
import { Button } from "../components/form/Button";
import { Youtube } from "lucide-react";
import { useUser } from "../hooks/useUser";
import { useSources } from "../hooks/useSources";
import { FileField } from "../components/form/FileField";
import * as style from "./NewSource.css";

export const NewSource = () => {
  const { user } = useUser();

  const [addRssFeed] = useAddRssFeedMutation(["name"]);
  const [uploadOpml] = useUploadOpmlMutation(["id"]);

  const [newRssFeedUrl, setNewRssFeedUrl] = useState("");

  const { sources } = useSources();

  return user ? (
    <>
      <form
        onSubmit={(event) => {
          event.stopPropagation();
          event.preventDefault();
          addRssFeed({ url: newRssFeedUrl });
        }}
        className={style.section}
      >
        <h2>Add new feed</h2>

        <TextField
          label="RSS URL"
          value={newRssFeedUrl}
          onChange={setNewRssFeedUrl}
        />

        <div className={style.actions}>
          <Button onClick={() => addRssFeed({ url: newRssFeedUrl })}>
            Add
          </Button>
        </div>
      </form>

      <section className={style.section}>
        <h2>Connect an integration</h2>

        <div className={style.integrations}>
          <a
            href={
              sources.some((source) => source.type === "Youtube")
                ? undefined
                : `${import.meta.env.VITE_API_URL}/google/connect`
            }
            className={style.button}
            aria-disabled={sources.some((source) => source.type === "Youtube")}
          >
            <Youtube />
          </a>
        </div>
      </section>

      <section className={style.section}>
        <h2>Import feeds</h2>
        <FileField
          label="OMPL file"
          maxSize={1000}
          onChange={async (file) =>
            file ? uploadOpml({ content: await file.text() }) : null
          }
        />
      </section>
    </>
  ) : (
    <></>
  );
};
