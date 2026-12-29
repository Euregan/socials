import * as style from "./FormError.css";

type FormErrorProps = {
  children: string | null;
};

export const FormError = ({ children }: FormErrorProps) =>
  children && (
    <p role="alert" className={style.error}>
      {children}
    </p>
  );
