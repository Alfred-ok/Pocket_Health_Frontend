import { useAuthStore } from "../../store/authStore";
import UserMetaCard, { SECTION_IDS } from "./UserMetaCard";
import UserInfoCard from "./UserInfoCard";
import ProviderInfoCard from "./ProviderInfoCard";
import DependantsCard from "./DependantsCard";
import NextOfKinCard from "./NextOfKinCard";

// Leaves room under the sticky header when the completion checklist scrolls to a section.
const anchor = "scroll-mt-24";

export default function ProfileSection() {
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
  );
}
