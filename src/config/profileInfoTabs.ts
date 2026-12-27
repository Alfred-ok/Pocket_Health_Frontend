/** The Profile Info module: profile, health info and insurance on one page, one tab each. */
export const PROFILE_INFO_PATH = "/profile-info";
export const HEALTH_INFO_LINK = `${PROFILE_INFO_PATH}?tab=health-info`;

export type ProfileInfoTab = "profile" | "health-info" | "insurance";

export const PROFILE_INFO_TABS: { key: ProfileInfoTab; label: string }[] = [
  { key: "profile", label: "Profile" },
  { key: "health-info", label: "Health Info" },
  { key: "insurance", label: "Insurance" },
];

/** Reads the open tab from the URL query; anything missing or unknown means Profile. */
export const getProfileInfoTab = (search: string | URLSearchParams): ProfileInfoTab => {
  const value = new URLSearchParams(search).get("tab");
  return PROFILE_INFO_TABS.find((t) => t.key === value)?.key ?? "profile";
};
