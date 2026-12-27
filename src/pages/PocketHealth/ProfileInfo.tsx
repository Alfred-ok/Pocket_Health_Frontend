import { useSearchParams } from "react-router";
import PageMeta from "../../components/common/PageMeta";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import ProfileSection from "../../components/UserProfile/ProfileSection";
import HealthInfoSection from "../../components/PocketHealth/profileinfo/HealthInfoSection";
import InsuranceSection from "../../components/PocketHealth/profileinfo/InsuranceSection";
import RecordOwnerBar from "../../components/PocketHealth/profileinfo/RecordOwnerBar";
import { PROFILE_INFO_TABS, getProfileInfoTab } from "../../config/profileInfoTabs";
import { useActiveProfile } from "../../hooks/useActiveProfile";

export default function ProfileInfo() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { activeProfile } = useActiveProfile();
  const tab = getProfileInfoTab(searchParams);

  return (
    <>
      <PageMeta
        title="Profile Info | PocketHealth"
        description="Your profile, health information and insurance cover in one place."
      />
      <PageBreadcrumb pageTitle="Profile Info" />

      <nav className="mb-5 flex flex-wrap gap-2" aria-label="Profile Info sections">
        {PROFILE_INFO_TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setSearchParams({ tab: t.key })}
            aria-current={tab === t.key ? "page" : undefined}
            className={`rounded-lg px-3 py-1.5 text-sm transition ${
              tab === t.key
                ? "bg-brand-500 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-300"
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === "profile" && <ProfileSection />}

      {/* Keyed by profile so one person's records never linger on screen after switching to another. */}
      {tab !== "profile" && <RecordOwnerBar />}
      {tab === "health-info" && <HealthInfoSection key={activeProfile?.profileId} />}
      {tab === "insurance" && <InsuranceSection key={activeProfile?.profileId} />}
    </>
  );
}
