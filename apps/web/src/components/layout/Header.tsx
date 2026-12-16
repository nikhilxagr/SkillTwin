import React, { useState } from "react";
import {
  RefreshCw,
  Menu,
  User,
  LogOut,
  ChevronDown,
  ShieldCheck,
} from "lucide-react";
import { Button } from "../common/Button.js";
import type { SafeUser } from "@skilltwin/contracts";
import type { ActiveScreen } from "../../types/navigation.js";

interface HeaderProps {
  activeRole: string;
  hasResume: boolean;
  hasJob: boolean;
  onReset?: () => void;
  onToggleMobileMenu?: () => void;
  currentUser?: SafeUser | null;
  onLogout?: () => void;
  onNavigate?: (screen: ActiveScreen) => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeRole,
  hasResume,
  onReset,
  onToggleMobileMenu,
  currentUser,
  onLogout,
  onNavigate,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const initials = (currentUser?.name || "U")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();

  return (
    <header className="top-bar">
      <div className="flex items-center gap-3 min-w-0">
        {/* Mobile Hamburger Button */}
        {onToggleMobileMenu && (
          <button
            onClick={onToggleMobileMenu}
            className="md:hidden p-2 rounded-md border border-border-subtle text-content-primary hover:bg-surface-subtle transition-colors"
            aria-label="Toggle navigation menu"
          >
            <Menu size={18} strokeWidth={1.5} />
          </button>
        )}

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`w-2 h-2 rounded-full ${
              hasResume ? "bg-status-success" : "bg-status-warning"
            }`}
          />
          <span className="text-xs text-content-secondary font-medium">
            {hasResume ? "Evidence Active" : "No Resume"}
          </span>
        </div>

        <div className="h-4 w-px bg-border-subtle hidden sm:block" />

        <div className="hidden sm:flex items-center gap-2 min-w-0">
          <span className="text-xs text-content-muted shrink-0">Target Role:</span>
          <span className="text-sm text-content-primary font-medium font-mono truncate">
            {activeRole}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {onReset && (
          <Button
            variant="outline"
            size="sm"
            icon={<RefreshCw size={14} strokeWidth={1.5} />}
            onClick={onReset}
          >
            Reset
          </Button>
        )}

        {/* User Account / Auth Section */}
        {currentUser ? (
          <div className="relative">
            <button
              onClick={() => setDropdownOpen((prev) => !prev)}
              className="h-9 flex items-center gap-2 px-2.5 rounded-md border border-border-subtle bg-surface-canvas hover:bg-surface-subtle transition-colors text-left"
              data-testid="user-menu-btn"
            >
              <div className="w-6 h-6 rounded-sm bg-brand-light text-brand-dark font-medium text-xs flex items-center justify-center shrink-0">
                {initials}
              </div>
              <span className="text-sm font-medium text-content-primary max-w-[140px] truncate hidden sm:inline">
                {currentUser.name}
              </span>
              <ChevronDown size={14} strokeWidth={1.5} className="text-content-muted shrink-0" />
            </button>

            {dropdownOpen && (
              <div
                className="absolute right-0 mt-2 w-64 bg-surface-canvas border border-border-subtle rounded-lg shadow-popover p-2 z-50 text-sm"
                data-testid="user-dropdown-menu"
              >
                <div className="px-3 py-2 border-b border-border-subtle mb-1">
                  <div className="font-medium text-content-primary text-sm truncate">{currentUser.name}</div>
                  <div className="text-xs text-content-secondary truncate mt-0.5">{currentUser.email}</div>
                  <div className="mt-1.5 flex items-center gap-1.5 text-xs text-status-success font-medium">
                    <ShieldCheck size={14} strokeWidth={1.5} />
                    <span>Verified Account</span>
                  </div>
                </div>

                {onNavigate && (
                  <button
                    onClick={() => {
                      setDropdownOpen(false);
                      onNavigate("profile");
                    }}
                    className="w-full text-left px-3 py-2 rounded-sm hover:bg-surface-subtle text-content-primary font-medium text-sm flex items-center gap-2.5 transition-colors"
                    data-testid="menu-profile-btn"
                  >
                    <User size={16} strokeWidth={1.5} className="text-content-muted" />
                    <span>Developer Profile</span>
                  </button>
                )}

                {onLogout && (
                  <button
                    onClick={() => {
                      setDropdownOpen(false);
                      onLogout();
                    }}
                    className="w-full text-left px-3 py-2 rounded-sm hover:bg-red-50 text-status-error font-medium text-sm flex items-center gap-2.5 transition-colors"
                    data-testid="menu-logout-btn"
                  >
                    <LogOut size={16} strokeWidth={1.5} />
                    <span>Sign Out</span>
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          onNavigate && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate("login")}
                data-testid="header-login-btn"
              >
                Sign In
              </Button>
            </div>
          )
        )}
      </div>
    </header>
  );
};
