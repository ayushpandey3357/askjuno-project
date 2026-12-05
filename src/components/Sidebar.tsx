// ============================================================================
// ASK JUNO — sidebar navigation
// ============================================================================
import {
  LayoutDashboard,
  MessageSquare,
  UserCircle2,
  Bookmark,
  GitCompare,
  GraduationCap,
  ClipboardList,
  FileText,
  Settings,
  LogOut,
  Sparkles,
} from 'lucide-react';
import type { ComponentType } from 'react';

export type NavKey =
  | 'dashboard'
  | 'counsellor'
  | 'profile'
  | 'colleges'
  | 'compare'
  | 'scholarships'
  | 'applications'
  | 'documents'
  | 'settings';

interface NavItem {
  key: NavKey;
  label: string;
  icon: ComponentType<{ className?: string; size?: number | string }>;
}

export const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { key: 'counsellor', label: 'AI Counsellor', icon: MessageSquare },
  { key: 'profile', label: 'My Profile', icon: UserCircle2 },
  { key: 'colleges', label: 'My Colleges', icon: Bookmark },
  { key: 'compare', label: 'College Comparison', icon: GitCompare },
  { key: 'scholarships', label: 'Scholarships & Loans', icon: GraduationCap },
  { key: 'applications', label: 'Application Tracker', icon: ClipboardList },
  { key: 'documents', label: 'My Documents', icon: FileText },
  { key: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  active,
  onNavigate,
  onLogout,
  userName,
}: {
  active: NavKey;
  onNavigate: (key: NavKey) => void;
  onLogout: () => void;
  userName: string;
}) {
  return (
    <aside className="hidden h-full w-60 shrink-0 flex-col border-r border-neutral-200 bg-white md:flex">
      {/* Brand */}
      <div className="flex items-center gap-2.5 px-5 py-5">
        <div className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 font-serif text-base text-white">
          J
        </div>
        <div className="leading-tight">
          <div className="font-serif text-sm font-semibold text-neutral-800">Ask Juno</div>
          <div className="text-[10px] text-neutral-400">Admission platform</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-0.5 px-3 py-2">
        {NAV_ITEMS.map((item) => {
          const isActive = active === item.key;
          return (
            <button
              key={item.key}
              onClick={() => onNavigate(item.key)}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-neutral-500 hover:bg-neutral-50 hover:text-neutral-800'
              }`}
            >
              <item.icon className="size-[18px]" />
              {item.label}
              {isActive && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-indigo-500" />}
            </button>
          );
        })}
      </nav>

      {/* User + logout */}
      <div className="border-t border-neutral-100 p-3">
        <div className="mb-1 flex items-center gap-2.5 rounded-lg px-2 py-1.5">
          <div className="grid h-8 w-8 place-items-center rounded-full bg-neutral-100 text-xs font-semibold text-neutral-600">
            {userName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 leading-tight">
            <div className="truncate text-xs font-medium text-neutral-700">{userName}</div>
            <div className="truncate text-[10px] text-neutral-400">My account</div>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-neutral-500 transition hover:bg-rose-50 hover:text-rose-600"
        >
          <LogOut className="size-[18px]" />
          Logout
        </button>
      </div>
    </aside>
  );
}

export function MobileNav({
  active,
  onNavigate,
}: {
  active: NavKey;
  onNavigate: (key: NavKey) => void;
}) {
  return (
    <nav
      aria-label="Main navigation"
      className="sticky top-0 z-20 flex gap-1 overflow-x-auto border-b border-neutral-200 bg-white px-2 py-2 md:hidden"
    >
      {NAV_ITEMS.map((item) => {
        const isActive = active === item.key;
        return (
          <button
            key={item.key}
            type="button"
            aria-current={isActive ? 'page' : undefined}
            onClick={() => onNavigate(item.key)}
            className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
              isActive
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-neutral-500 hover:bg-neutral-50 hover:text-neutral-800'
            }`}
          >
            <item.icon className="size-4" aria-hidden="true" />
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}

export { Sparkles };
