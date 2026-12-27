import { Navigate } from "react-router";
import PageBreadcrumb from "../components/common/PageBreadCrumb";
import PageMeta from "../components/common/PageMeta";
import ProfileSection from "../components/UserProfile/ProfileSection";
import { PROFILE_INFO_PATH } from "../config/profileInfoTabs";
import { useAuthStore } from "../store/authStore";

/** Providers have their own profile page; for everyone else the profile is a tab of Profile Info. */
export default function UserProfiles() {
  const { user } = useAuthStore();

  if (user?.userCategory !== "provider") return <Navigate to={PROFILE_INFO_PATH} replace />;

  return (
    <>
      <PageMeta
        title="Profile | PocketHealth"
        description="Manage your PocketHealth profile, personal details and dependants."
      />
      <PageBreadcrumb pageTitle="Profile" />
      <ProfileSection />
    </>
  );
}
