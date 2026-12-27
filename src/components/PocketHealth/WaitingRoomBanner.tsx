import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import consultationsApi from "../../api/consultationsApi";
import { useAuthStore } from "../../store/authStore";

const POLL_MS = 15_000;

/** Tells the user, on any page, that the other person is in the consultation room waiting for them. */
export default function WaitingRoomBanner() {
  const role = useAuthStore((s) => s.user?.userCategory);
  const { pathname } = useLocation();
  const [waiting, setWaiting] = useState<string[]>([]);

  useEffect(() => {
    let stopped = false;
    const check = () => {
      if (document.hidden) return;
      consultationsApi
        .getWaiting()
        .then((ids) => !stopped && setWaiting(ids))
        .catch(() => undefined); // try again on the next tick
    };
    check();
    const timer = window.setInterval(check, POLL_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  const others = waiting.filter((id) => pathname !== `/consultations/${id}`);
  if (others.length === 0) return null;

  return (
    <div role="alert" className="mb-4 space-y-2">
      {others.map((id) => (
        <div key={id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-success-600 px-4 py-3 text-sm text-white">
          <span className="font-medium">
            {role === "provider" ? "A patient is waiting for you in a consultation." : "You have a consultation waiting: the other person is in the room."}
          </span>
          <Link to={`/consultations/${id}`} className="rounded-lg bg-white px-4 py-2 font-medium text-success-700 hover:bg-success-50">
            Open room
          </Link>
        </div>
      ))}
    </div>
  );
}
