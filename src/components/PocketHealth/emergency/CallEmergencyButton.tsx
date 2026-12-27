import { EMERGENCY_NUMBER, EMERGENCY_NUMBER_ALT } from "../../../constants/emergencyServices";
import { telHref } from "../../../utils/phone";

/** The fastest route to help: dials the national emergency line, and works without internet. */
export default function CallEmergencyButton() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-error-600 p-5 text-white">
      <div className="min-w-0">
        <p className="text-lg font-semibold">In immediate danger? Call first.</p>
        <p className="mt-0.5 text-sm text-white/90">
          Ambulance, police and fire. If {EMERGENCY_NUMBER} doesn't answer, call{" "}
          <a href={telHref(EMERGENCY_NUMBER_ALT)} className="font-semibold underline">
            {EMERGENCY_NUMBER_ALT}
          </a>
          .
        </p>
      </div>
      <a
        href={telHref(EMERGENCY_NUMBER)}
        className="inline-flex min-h-14 w-full items-center justify-center rounded-xl bg-white px-8 text-lg font-bold text-error-700 transition hover:bg-error-50 focus:outline-hidden focus:ring-4 focus:ring-white/50 sm:w-auto"
      >
        Call {EMERGENCY_NUMBER}
      </a>
    </div>
  );
}
