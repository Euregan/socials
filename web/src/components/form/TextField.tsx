import * as style from "./TextField.css";

type TextFieldProps = {
  type?: "text" | "email" | "password" | "search";
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  autoComplete?: "email" | "current-password" | "off";
};

export const TextField = ({
  label,
  value,
  onChange,
  type = "text",
  required = false,
  autoComplete,
}: TextFieldProps) => (
  <label className={style.label}>
    {label}
    <input
      type={type}
      className={style.input}
      value={value}
      required={required}
      autoComplete={autoComplete}
      onChange={(event) => onChange(event.target.value)}
    />
  </label>
);
