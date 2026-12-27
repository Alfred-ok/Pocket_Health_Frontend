import { SidebarProvider, useSidebar } from "../context/SidebarContext";
import { Outlet } from "react-router";
import AppHeader from "./AppHeader";
import Backdrop from "./Backdrop";
import AppSidebar from "./AppSidebar";
import PermissionPrimer from "../components/PocketHealth/emergency/PermissionPrimer";
import WaitingRoomBanner from "../components/PocketHealth/WaitingRoomBanner";
import ProviderSetupGate from "../components/auth/ProviderSetupGate";
import ProfileCompletionBanner from "../components/common/ProfileCompletionBanner";
import { useAuthStore } from "../store/authStore";
import { useProfileCompletionRefresh } from "../store/profileCompletionStore";

const LayoutContent: React.FC = () => {
  const { isExpanded, isHovered, isMobileOpen } = useSidebar();
  useProfileCompletionRefresh();
  const isPatient = useAuthStore((s) => s.user?.userCategory === "patient");

  return (
    <div className="min-h-screen xl:flex">
      <div>
        <AppSidebar />
        <Backdrop />
      </div>
      <div
        className={`flex-1 transition-all duration-300 ease-in-out ${isExpanded || isHovered ? "lg:ml-[290px]" : "lg:ml-[90px]"
          } ${isMobileOpen ? "ml-0" : ""}`}
      >
        <AppHeader />
        <div className="p-4 mx-auto bg-indigo-50 dark:bg-indigo-950 max-w-(--breakpoint-2xl) md:p-6">
          {isPatient && <PermissionPrimer />}
          <ProviderSetupGate>
            <WaitingRoomBanner />
            <ProfileCompletionBanner />
            <Outlet />
          </ProviderSetupGate>
        </div>
      </div>
    </div>
  );
};

const AppLayout: React.FC = () => {
  return (
    <SidebarProvider>
      <LayoutContent />
    </SidebarProvider>
  );
};

export default AppLayout;
