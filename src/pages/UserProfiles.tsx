import PageBreadcrumb from "../components/common/PageBreadCrumb";
import PageMeta from "../components/common/PageMeta";
import { useAuthStore } from "../store/authStore";

import UserMetaCard, { SECTION_IDS } from "../components/UserProfile/UserMetaCard";
import UserInfoCard from "../components/UserProfile/UserInfoCard";
import ProviderInfoCard from "../components/UserProfile/ProviderInfoCard";
import DependantsCard from "../components/UserProfile/DependantsCard";
import NextOfKinCard from "../components/UserProfile/NextOfKinCard";

// Leaves room under the sticky header when the completion checklist scrolls to a section.
const anchor = "scroll-mt-24";

export default function UserProfiles() {
  const { user } = useAuthStore();
  const isProvider = user?.userCategory === "provider";

  const personal = (
    <section id={SECTION_IDS.personal} className={anchor}>
      <UserInfoCard />
    </section>
  );
  const provider = (
    <section id={SECTION_IDS.provider} className={anchor}>
      <ProviderInfoCard />
    </section>
  );

  return (
    <>
      <PageMeta
        title="Profile | PocketHealth"
        description="Manage your PocketHealth profile, personal details and dependants."
      />

      <PageBreadcrumb pageTitle="Profile" />

      <div className="space-y-6">
        <UserMetaCard />

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* Main details: providers see their practice first */}
          <div className="space-y-6 xl:col-span-2">
            {isProvider ? (
              <>
                {provider}
                {personal}
              </>
            ) : (
              personal
            )}
          </div>

          {/* People */}
          <div className="space-y-6">
            <section id={SECTION_IDS.nextOfKin} className={anchor}>
              <NextOfKinCard />
            </section>
            <DependantsCard />
          </div>
        </div>
      </div>
    </>
  );
}
