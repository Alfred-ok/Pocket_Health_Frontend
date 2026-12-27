import { useState } from "react";

export default function CopyButton({ text, className }: { text: string; className: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <button
      type="button"
      className={className}
      onClick={() =>
        Promise.resolve(navigator.clipboard?.writeText(text) ?? Promise.reject())
          .then(() => setState("copied"))
          .catch(() => setState("failed"))
      }
    >
      {state === "copied" ? "Copied" : state === "failed" ? "Couldn't copy" : "Copy message"}
    </button>
  );
}
