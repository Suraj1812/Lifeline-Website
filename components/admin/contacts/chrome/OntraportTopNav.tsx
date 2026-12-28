import { useNavigate } from "react-router-dom";
import { Heart, Bell, Pin, UserCircle2, Sun, Moon } from "lucide-react";
import { useTheme } from "@/components/ThemeContext";

/**
 * Ontraport-style top navigation bar (pixel-exact clone of app.ontraport.com chrome).
 *
 * Scope of this clone is the Contacts section only, so "Contacts" is the single
 * active tab; the rest are present-but-inactive for visual fidelity. The blue `on`
 * logo doubles as the exit back to the standard Lifeline admin (we render full-bleed,
 * bypassing the Lifeline sidebar).
 */

const NAV_ITEMS = [
  "Dashboard",
  "Contacts",
  "Virtual Events",
  "Surveys",
  "Inbox",
  "Tasks",
  "Sales",
  "Sites",
  "Calendar",
  "Systems",
] as const;

const ACTIVE = "Contacts";

export default function OntraportTopNav() {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();

  return (
    <header
      className="sticky top-0 z-30 flex items-center h-14 pr-2 border-b bg-[var(--on-nav-bg)] border-[var(--on-border)]"
    >
      {/* Lifeline logo - exits to standard admin */}
      <button
        type="button"
        onClick={() => navigate("/admin")}
        title="Back to Lifeline admin"
        className="flex items-center px-4 h-14 mr-2 shrink-0 hover:bg-[var(--on-row-hover)] transition-colors"
      >
        <img src="/logo-dark.png" alt="Lifeline" className="h-8 dark:hidden" />
        <img src="/logo.png" alt="Lifeline" className="h-8 hidden dark:block" />
      </button>

      {/* Section tabs */}
      <nav className="flex items-center gap-6 flex-1 overflow-x-auto h-full px-1">
        {NAV_ITEMS.map((item) => {
          const isActive = item === ACTIVE;
          return (
            <span
              key={item}
              className={
                "relative h-full flex items-center text-sm whitespace-nowrap select-none " +
                (isActive
                  ? "text-[var(--on-blue)] font-semibold cursor-default"
                  : "text-[var(--on-text-muted)] opacity-70 cursor-default")
              }
            >
              {item}
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[var(--on-blue)]" />
              )}
            </span>
          );
        })}
      </nav>

      {/* Right-side icons */}
      <div className="flex items-center gap-4 px-4 text-[var(--on-text-muted)] shrink-0">
        <button
          type="button"
          onClick={toggleTheme}
          title="Toggle theme"
          className="hover:text-[var(--on-text)] transition-colors"
        >
          {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>
        <Heart className="w-5 h-5" />
        <Bell className="w-5 h-5" />
        <Pin className="w-5 h-5" />
        <UserCircle2 className="w-6 h-6" />
      </div>
    </header>
  );
}
