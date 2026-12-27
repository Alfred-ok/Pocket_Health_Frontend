import { EMERGENCY_SERVICE_GROUPS } from "../../../constants/emergencyServices";
import { telHref } from "../../../utils/phone";
import AlertInsurerButton from "./AlertInsurerButton";
import CallEmergencyButton from "./CallEmergencyButton";

export default function ServicesTab() {
  return (
    <div className="space-y-6">
      <CallEmergencyButton />
      {EMERGENCY_SERVICE_GROUPS.map((group) => (
        <section key={group.title}>
          <h3 className="mb-3 text-base font-semibold text-gray-800 dark:text-white/90">{group.title}</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {group.services.map((service) => (
              <div
                key={service.name}
                className="flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]"
              >
                <div>
                  <h4 className="text-base font-semibold text-gray-800 dark:text-white/90">{service.name}</h4>
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{service.description}</p>
                </div>
                {service.action === "alert-insurer" ? (
                  <AlertInsurerButton />
                ) : service.phone ? (
                  <a
                    href={telHref(service.phone)}
                    aria-label={`Call ${service.name} on ${service.phone}`}
                    className="mt-4 inline-flex min-h-12 items-center justify-center rounded-lg bg-error-600 px-4 text-base font-semibold text-white transition hover:bg-error-700"
                  >
                    Call {service.phone}
                  </a>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ))}
      <p className="text-xs text-gray-500 dark:text-gray-400">These numbers are for Kenya.</p>
    </div>
  );
}
