import { useSearchParams } from "react-router";
import PageMeta from "../../components/common/PageMeta";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import SosTab from "../../components/PocketHealth/emergency/SosTab";
import ServicesTab from "../../components/PocketHealth/emergency/ServicesTab";
import ContactsTab from "../../components/PocketHealth/emergency/ContactsTab";
import HealthInfoTab from "../../components/PocketHealth/emergency/HealthInfoTab";
import { EMERGENCY_TABS, getEmergencyTab } from "../../config/emergencyTabs";

export default function Emergency() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = getEmergencyTab(searchParams);

  return (
    <>
      <PageMeta
        title="Emergency | PocketHealth"
        description="Send emergency alerts, find emergency services, and manage emergency contacts and health info."
      />
      <PageBreadcrumb pageTitle="Emergency" />

      <nav aria-label="Emergency sections" className="mb-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {EMERGENCY_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            aria-current={tab === t.key ? "page" : undefined}
            onClick={() => setSearchParams(t.key === "sos" ? {} : { tab: t.key })}
            className={`min-h-11 rounded-lg px-4 text-sm font-medium transition ${
              tab === t.key
                ? "bg-brand-500 text-white"
                : "bg-white text-gray-600 hover:bg-gray-100 dark:bg-white/5 dark:text-gray-300"
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === "sos" && <SosTab />}
      {tab === "services" && <ServicesTab />}
      {tab === "contacts" && <ContactsTab />}
      {tab === "health" && <HealthInfoTab />}
    </>
  );
}
