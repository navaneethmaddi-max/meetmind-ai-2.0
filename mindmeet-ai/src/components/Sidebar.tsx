import {
  LayoutDashboard,
  PlusCircle,
  History,
  FileText,
  CheckSquare,
  ShieldCheck,
  X,
} from "lucide-react";
import type { NavSection } from "../types.ts";

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  meetingCount: number;
  pendingTaskCount: number;
  hasActiveMeeting: boolean;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "new-meeting", label: "New Meeting", icon: PlusCircle },
  { id: "history", label: "Meeting History", icon: History },
  { id: "summary", label: "Meeting Summary", icon: FileText },
  { id: "tasks", label: "Task Manager", icon: CheckSquare },
  { id: "privacy", label: "Privacy Settings", icon: ShieldCheck },
];

export function Sidebar({
  activeSection,
  onSelect,
  mobileOpen,
  onCloseMobile,
  meetingCount,
  pendingTaskCount,
  hasActiveMeeting,
}: SidebarProps) {
  const handleNav = (id: NavSection) => {
    onSelect(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-[#E4DEF2]">
      {/* Brand header */}
      <div className="flex items-center justify-between px-6 py-5 border-b border-[#E4DEF2]">
        <button
          type="button"
          onClick={() => handleNav("dashboard")}
          className="flex items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 rounded-lg"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#6344E6] text-white">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 10v4" />
              <path d="M9 6v12" />
              <path d="M13 8v8" />
              <path d="M17 5v14" />
              <path d="M21 10v4" />
            </svg>
          </span>
          <span className="font-[family-name:var(--font-display)] text-[16px] font-bold tracking-tight text-[#1E1B2E] whitespace-nowrap">
            MEETMIND AI
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg text-[#6E6787] hover:bg-[#F2EFFA] hover:text-[#1E1B2E] transition-colors"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation links */}
      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          const metaCount =
            item.id === "history" && meetingCount > 0
              ? meetingCount
              : item.id === "tasks" && pendingTaskCount > 0
                ? pendingTaskCount
                : null;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              aria-current={isActive ? "page" : undefined}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-[14px] font-medium transition-colors duration-150 whitespace-nowrap ${
                isActive
                  ? "bg-[#EFEAFF] text-[#4529B8]"
                  : "text-[#524B6B] hover:bg-[#F2EFFA] hover:text-[#1E1B2E]"
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 ${
                    isActive ? "text-[#6344E6]" : "text-[#6E6787]"
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {metaCount !== null && (
                <span
                  className={`text-[12px] font-tabular font-medium shrink-0 ${
                    isActive ? "text-[#4529B8]" : "text-[#6E6787]"
                  }`}
                >
                  {metaCount}
                </span>
              )}
              {item.id === "summary" && !hasActiveMeeting && metaCount === null && (
                <span className="text-[11px] text-[#6E6787] shrink-0">—</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer note */}
      <div className="px-5 py-4 border-t border-[#E4DEF2] bg-[#FAF9FD]">
        <p className="text-[12px] leading-relaxed text-[#6E6787]">
          IGNITE 2026 Project Demo. Meetings and tasks are saved locally in your browser.
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Dismiss navigation backdrop"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-[#1E1B2E]/30 backdrop-blur-[1px]"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
