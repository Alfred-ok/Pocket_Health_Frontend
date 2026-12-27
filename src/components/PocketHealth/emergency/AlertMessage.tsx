import { useId, useState } from "react";
import CopyButton from "./CopyButton";

const link = "min-h-11 text-sm font-medium text-brand-600 hover:underline dark:text-brand-400";

/** The SOS text saved with a past alert. Closed at first, because it holds private health details. */
export default function AlertMessage({ message }: { message: string | null | undefined }) {
  const [open, setOpen] = useState(false);
  const id = useId();

  if (!message)
    return (
      <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">The full message wasn't saved for this older alert.</p>
    );

  return (
    <div className="mt-1 w-full">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className={link}>
        {open ? "Hide message" : "View message"}
      </button>
      {open && (
        <div id={id} className="rounded-xl bg-gray-50 p-4 dark:bg-white/5">
          <p className="whitespace-pre-wrap text-sm text-gray-700 [overflow-wrap:anywhere] dark:text-gray-300">{message}</p>
          <CopyButton text={message} className={`mt-2 ${link}`} />
        </div>
      )}
    </div>
  );
}
