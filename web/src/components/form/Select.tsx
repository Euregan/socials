import { useEffect, useRef, useState, type ReactNode } from "react";
import { assignInlineVars } from "@vanilla-extract/dynamic";
import { ChevronDown } from "lucide-react";
import { useDialog } from "../../hooks/useDialog";
import { isOnBackdrop } from "../container/isOnBackdrop";
import { Checkbox } from "./Checkbox";
import { TextField } from "./TextField";
import * as style from "./Select.css";

type SelectProps<Value> =
  | {
      label: string;
      value?: never;
      values: Array<Value>;
      options: Array<Value>;
      option: {
        value: (option: Value) => string;
        label: (option: Value | null) => string;
        icon?: (option: Value) => ReactNode;
      };
      onChange: (value: Array<Value>) => void;
      searchable?: boolean;
      /** The most options to show at once, the others are found by searching */
      limit?: number;
    }
  | {
      label: string;
      value: Value | null;
      values?: never;
      options: Array<Value>;
      option: {
        value: (option: Value) => string;
        label: (option: Value | null) => string;
        icon?: (option: Value) => ReactNode;
      };
      onChange: (value: Value) => void;
      searchable?: boolean;
      /** The most options to show at once, the others are found by searching */
      limit?: number;
    };

export const Select = <Value,>({
  label,
  value,
  values,
  options,
  option,
  onChange,
  searchable = false,
  limit = Infinity,
}: SelectProps<Value>) => {
  const button = useRef<HTMLButtonElement>(null);
  const dropdown = useRef<HTMLDialogElement>(null);

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const { anchorName, dialogTop, dialogLeft, updatePosition } =
    useDialog(button);

  // The options have to be there first for the search field to get the focus
  useEffect(() => {
    if (open) dropdown.current?.showModal();
  }, [open]);

  const matchingOptions = open
    ? options.filter((opt) =>
        option
          .label(opt)
          .toLocaleLowerCase()
          .includes(search.toLocaleLowerCase()),
      )
    : [];

  const selection = values
    ? values.length === 0
      ? option.label(null)
      : values.length === 1
        ? option.label(values[0])
        : `${values.length} selected`
    : option.label(value);

  return (
    <>
      <label className={style.select}>
        {label}
        <button
          type="button"
          className={style.button}
          style={assignInlineVars({ [style.anchorName]: anchorName })}
          ref={button}
          aria-label={`${label}: ${selection}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            updatePosition();
            setOpen(true);
          }}
        >
          {selection}
          <ChevronDown />
        </button>
      </label>

      <dialog
        ref={dropdown}
        className={style.dropdown}
        style={assignInlineVars({
          [style.anchorName]: anchorName,
          [style.dialogTop]: dialogTop,
          [style.dialogLeft]: dialogLeft,
        })}
        aria-label={label}
        onClose={() => {
          setOpen(false);
          setSearch("");
        }}
        onPointerDown={(event) => {
          if (isOnBackdrop(event)) event.currentTarget.close();
        }}
      >
        {open && searchable && (
          <div className={style.search}>
            <TextField
              label="Search"
              type="search"
              onChange={setSearch}
              value={search}
            />
          </div>
        )}

        <ul className={style.options}>
          {matchingOptions.slice(0, limit).map((opt) => {
            const isOption = (other: Value) =>
              option.value(other) === option.value(opt);

            return (
              <li key={option.value(opt)} className={style.option}>
                <Checkbox
                  label={
                    <>
                      {option.icon && option.icon(opt)}
                      {option.label(opt)}
                    </>
                  }
                  checked={
                    values !== undefined
                      ? values.some(isOption)
                      : value !== null && isOption(value)
                  }
                  onChange={(checked) => {
                    if (values !== undefined) {
                      onChange(
                        checked
                          ? values.concat(opt)
                          : values.filter((other) => !isOption(other)),
                      );
                    } else {
                      onChange(opt);
                      dropdown.current?.close();
                    }
                  }}
                />
              </li>
            );
          })}
          {matchingOptions.length > limit && (
            <li className={style.hint}>
              {limit} of {matchingOptions.length} shown, search to find the
              others
            </li>
          )}
          {open && matchingOptions.length === 0 && (
            <li className={style.hint}>Nothing found</li>
          )}
        </ul>
      </dialog>
    </>
  );
};
