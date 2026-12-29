import { useState } from "react";
import { Button } from "../components/form/Button";
import { Checkbox } from "../components/form/Checkbox";
import { IconPicker, type Icon } from "../components/form/IconPicker";
import { TextField } from "../components/form/TextField";
import { stack } from "../components/utilities.css";
import { useCreateGroupMutation } from "../api";
import { SourcePicker } from "../components/form/SourcePicker";
import { FormError } from "../components/feedback/FormError";
import { useAction } from "../hooks/useAction";
import type { Source } from "../hooks/useSources";

type NewGroupProps = {
  onCreate: () => Promise<void>;
};

export const NewGroup = ({ onCreate }: NewGroupProps) => {
  const [name, setName] = useState("");
  const [icon, setIcon] = useState<null | Icon>(null);
  const [excludeFromGlobalView, setExcludeFromGlobalView] = useState(false);
  const [sources, setSources] = useState<Array<Source>>([]);

  const [createGroup] = useCreateGroupMutation(["id"]);

  const { run, pending, error } = useAction<"create">();

  return (
    <form
      className={stack()}
      onSubmit={(event) => {
        event.stopPropagation();
        event.preventDefault();
        run("create", async () => {
          if (!icon) throw new Error("Pick an icon for the group first.");

          await createGroup({
            name,
            icon,
            excludeFromGlobalView,
            sourceIds: sources.map((source) => source.id),
          });

          setName("");
          setIcon(null);
          setExcludeFromGlobalView(false);
          setSources([]);

          await onCreate();
        });
      }}
    >
      <TextField label="Group name" value={name} onChange={setName} required />
      <IconPicker icon={icon} onChange={setIcon} />
      <Checkbox
        label="Exclude from global view"
        checked={excludeFromGlobalView}
        onChange={setExcludeFromGlobalView}
      />
      <SourcePicker sources={sources} onChange={setSources} />

      <FormError>{error}</FormError>

      <Button type="submit" loading={pending === "create"}>
        New group
      </Button>
    </form>
  );
};
