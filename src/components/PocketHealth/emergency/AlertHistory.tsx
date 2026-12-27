import Badge from "../../ui/badge/Badge";
import Button from "../../ui/button/Button";
import AlertMessage from "./AlertMessage";
import { KIND_LABELS } from "../../../config/emergencyTabs";
import type { EmergencyAlert } from "../../../types/pocketHealth";
import type { EmergencyAlertKind } from "../../../utils/emergencyMessage";

interface AlertHistoryProps {
  alerts: EmergencyAlert[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onSafe: (alert: EmergencyAlert) => void;
}

const COORDS = /^\s*-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?\s*$/;

export default function AlertHistory({ alerts, loading, failed, onRetry, onSafe }: AlertHistoryProps) {
  return (
    <section>
      <h3 className="mb-3 text-base font-semibold text-gray-800 dark:text-white/90">Past alerts</h3>
      {loading && alerts.length === 0 && <p className="text-sm text-gray-500 dark:text-gray-400">Loading...</p>}
      {failed && (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Couldn't load your past alerts.{" "}
          <button type="button" onClick={onRetry} className="font-semibold text-brand-600 underline dark:text-brand-400">
            Try again
          </button>
        </p>
      )}
      {!loading && !failed && alerts.length === 0 && (
        <p className="text-sm text-gray-500 dark:text-gray-400">Alerts you send will be listed here.</p>
      )}
      <div className="space-y-3">
        {alerts.map((alert) => (
          <div
            key={alert.alertId}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge color={alert.alertType === "life_in_danger" ? "error" : "warning"} size="sm">
                  {KIND_LABELS[alert.alertType as EmergencyAlertKind] ?? alert.alertType}
                </Badge>
                <Badge color={alert.status === "resolved" ? "success" : "light"} size="sm">
                  {alert.status === "resolved" ? "Closed" : "Still open"}
                </Badge>
              </div>
              {alert.notes && <p className="mt-2 text-sm text-gray-700 dark:text-gray-300">{alert.notes}</p>}
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                {new Date(alert.createdAt).toLocaleString()}
                {alert.recordingDocument && " · Recording saved"}
                {alert.location && !COORDS.test(alert.location) && ` · ${alert.location}`}
              </p>
              {alert.location && COORDS.test(alert.location) && (
                <a
                  href={`https://www.google.com/maps?q=${encodeURIComponent(alert.location.replace(/\s/g, ""))}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-block text-xs font-medium text-brand-600 underline dark:text-brand-400"
                >
                  See location on map
                </a>
              )}
            </div>
            {alert.status !== "resolved" && (
              <Button size="sm" variant="outline" onClick={() => onSafe(alert)}>
                I'm safe now
              </Button>
            )}
            <div className="w-full">
              <AlertMessage message={alert.message} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
