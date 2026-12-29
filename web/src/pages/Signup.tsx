import { useState } from "react";
import { TextField } from "../components/form/TextField";
import { Button } from "../components/form/Button";
import { FormError } from "../components/feedback/FormError";
import { useLoginMutation, useSignupMutation } from "../api";
import { useAction } from "../hooks/useAction";
import { useUser } from "../hooks/useUser";
import * as style from "./Signup.css";

export const Signup = () => {
  const { login: auth } = useUser();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [signup] = useSignupMutation(["id", "email", "admin"]);
  const [login] = useLoginMutation(["id", "email", "admin"]);

  const { run, pending, error } = useAction<"login" | "signup">();

  return (
    <form
      className={style.form}
      onSubmit={(event) => {
        event.stopPropagation();
        event.preventDefault();

        const submitter =
          event.nativeEvent instanceof SubmitEvent &&
          event.nativeEvent.submitter;

        if (
          submitter instanceof HTMLButtonElement &&
          submitter.value === "signup"
        ) {
          run("signup", async () => auth(await signup({ email, password })));
        } else {
          run("login", async () => auth(await login({ email, password })));
        }
      }}
    >
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={setEmail}
        required
      />
      <TextField
        label="Password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
        required
      />

      <FormError>{error}</FormError>

      <div className={style.actions}>
        {/* Enter uses the first submit button */}
        <Button type="submit" value="login" loading={pending === "login"}>
          Log in
        </Button>
        <Button type="submit" value="signup" loading={pending === "signup"}>
          Sign up
        </Button>
      </div>
    </form>
  );
};
