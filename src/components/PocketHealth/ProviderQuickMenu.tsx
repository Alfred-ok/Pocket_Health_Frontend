import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { CalenderIcon, VideoIcon } from "../../icons";
import type { Provider } from "../../types/pocketHealth";
import { providerInitials, providerSpecialty } from "./flow/FlowParts";

/** Links straight into a provider's booking / consultation flow with the visit type pre-selected. */
export const providerFlowLink = (providerId: string, intent: "book" | "consult", visit: "regular" | "review") =>
  `/providers/${providerId}?intent=${intent}&visit=${visit}`;

const ACTIONS: { intent: "book" | "consult"; visit: "regular" | "review"; label: string }[] = [
  { intent: "book", visit: "regular", label: "In-person regular" },
  { intent: "book", visit: "review", label: "In-person review" },
  { intent: "consult", visit: "regular", label: "Virtual regular" },
  { intent: "consult", visit: "review", label: "Virtual review" },
];

const MENU_WIDTH = 256;

/**
 * A provider's name that opens a quick-action menu: view the profile, or start any of the
 * four visit types with them. The menu is positioned against the viewport so it isn't
 * clipped by scrolling tables or cards.
 */
export default function ProviderQuickMenu({
  provider,
  className = "",
  children,
}: {
  provider: Provider;
  className?: string;
  /** Custom trigger content; defaults to the provider's name. */
  children?: React.ReactNode;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const open = pos !== null;

  const toggle = () => {
    if (open) return setPos(null);
    const r = triggerRef.current?.getBoundingClientRect();
    if (!r) return;
    const left = Math.min(Math.max(8, r.left), window.innerWidth - MENU_WIDTH - 8);
    // Open upwards when there isn't room below.
    const below = r.bottom + 6;
    const top = below + 330 > window.innerHeight ? Math.max(8, r.top - 336) : below;
    setPos({ top, left });
  };

  useEffect(() => {
    if (!open) return;
    const close = () => setPos(null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => setPos(null);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        title={`Quick actions for ${provider.providerName}`}
        className={`inline-flex items-center gap-1 text-left decoration-brand-300 underline-offset-4 hover:text-brand-600 hover:underline dark:hover:text-brand-400 ${className}`}
      >
        {children ?? provider.providerName}
        <span className={`text-[10px] text-gray-400 transition ${open ? "rotate-180" : ""}`} aria-hidden>
          ▾
        </span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-[99990]" onClick={close} aria-hidden />
          <div
            role="menu"
            style={{ top: pos.top, left: pos.left, width: MENU_WIDTH }}
            className="fixed z-[99991] overflow-hidden rounded-2xl border border-gray-200 bg-white p-1.5 text-left shadow-theme-lg dark:border-gray-800 dark:bg-gray-900"
          >
            <div className="flex items-center gap-3 px-3 py-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-sm font-semibold text-white">
                {providerInitials(provider.providerName)}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-gray-800 dark:text-white/90">{provider.providerName}</span>
                <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{providerSpecialty(provider)}</span>
              </span>
            </div>
            <Link
              role="menuitem"
              to={`/providers/${provider.providerId}`}
              onClick={close}
              className="block rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-white/5"
            >
              View profile &amp; reviews
            </Link>

            <div className="my-1 border-t border-gray-100 dark:border-gray-800" />
            {!provider.isAvailable && (
              <p className="px-3 py-1.5 text-xs text-warning-600 dark:text-warning-400">Not taking new visits right now</p>
            )}
            {ACTIONS.map((a) => {
              const Icon = a.intent === "book" ? CalenderIcon : VideoIcon;
              const cls = `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${
                provider.isAvailable
                  ? "text-gray-700 hover:bg-brand-50 hover:text-brand-700 dark:text-gray-300 dark:hover:bg-brand-500/10"
                  : "pointer-events-none text-gray-300 dark:text-gray-600"
              }`;
              return (
                <Link
                  key={a.label}
                  role="menuitem"
                  aria-disabled={!provider.isAvailable}
                  to={providerFlowLink(provider.providerId, a.intent, a.visit)}
                  onClick={close}
                  className={cls}
                >
                  <Icon
                    className={`size-4 ${a.intent === "book" ? "text-blue-light-500" : "text-brand-500"} ${
                      provider.isAvailable ? "" : "opacity-40"
                    }`}
                  />
                  {a.label}
                </Link>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
