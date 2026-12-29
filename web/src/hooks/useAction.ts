import { useState } from "react";

/** Tracks which action of a form is running, and what went wrong with it */
export const useAction = <Name extends string>() => {
  const [pending, setPending] = useState<Name | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (name: Name, action: () => Promise<unknown>) => {
    if (pending) return;

    setPending(name);
    setError(null);
    try {
      await action();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Something went wrong.",
      );
    } finally {
      setPending(null);
    }
  };

  return { run, pending, error };
};
