import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Home,
  Swords,
  Puzzle,
  GraduationCap,
  SearchCheck,
  Microscope,
  Archive,
  Trophy,
  Settings,
  Link2,
  Bot,
  Menu,
  X,
  UserCircle2,
  Minimize2,
} from 'lucide-react';
import { OpenBoardLogo } from './OpenBoardLogo';
import { useApp } from '../../context/AppContext';

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true, tint: '#81b64c' },
  { to: '/play', label: 'Play', icon: Swords, tint: '#81b64c' },
  { to: '/bots', label: 'Bots & Coach', icon: Bot, tint: '#96bc4b' },
  { to: '/puzzles', label: 'Puzzles', icon: Puzzle, tint: '#f59e0b' },
  { to: '/learn', label: 'Learn', icon: GraduationCap, tint: '#38bdf8' },
  { to: '/review', label: 'Game Review', icon: SearchCheck, tint: '#1baca6' },
  { to: '/analysis', label: 'Analysis', icon: Microscope, tint: '#a855f7' },
  { to: '/archive', label: 'Archive', icon: Archive, tint: '#c3c2be' },
  { to: '/profile', label: 'Trophies & Stats', icon: Trophy, tint: '#eab308' },
  { to: '/settings', label: 'Settings', icon: Settings, tint: '#989795' },
];

export const Sidebar: React.FC = () => {
  const { connectedAccount, setConnectModalOpen, focusMode, setFocusMode } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (focusMode) {
    return (
      <button
        onClick={() => setFocusMode(false)}
        className="fixed top-3 right-3 z-50 px-3 py-1.5 rounded-full bg-[#262522]/90 hover:bg-[#3c3a37] text-white/90 text-xs font-bold border border-white/15 shadow-xl backdrop-blur flex items-center gap-1.5 transition-all"
        title="Exit Focus Mode"
      >
        <Minimize2 className="w-3.5 h-3.5 text-[#81b64c]" /> Exit Focus
      </button>
    );
  }

  const renderLinks = (onClick?: () => void) => (
    <nav className="flex-1 px-2.5 py-2 space-y-0.5 overflow-y-auto">
      {NAV_ITEMS.map(({ to, label, icon: Icon, end, tint }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onClick}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-lg text-[14px] font-extrabold transition-colors ${
              isActive
                ? 'bg-[var(--bg-hover)] text-[var(--text-primary)] shadow-inner border-l-4 border-[#81b64c]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]/75 hover:text-[var(--text-primary)]'
            }`
          }
        >
          <Icon className="w-5 h-5 shrink-0" style={{ color: tint }} />
          <span className="truncate">{label}</span>
        </NavLink>
      ))}
    </nav>
  );

  const renderAccountFooter = () => (
    <div className="p-3 border-t border-[var(--border-color)] space-y-2">
      <button
        onClick={() => {
          setMobileOpen(false);
          setConnectModalOpen(true);
        }}
        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] transition-colors text-left"
      >
        {connectedAccount?.profile?.avatar ? (
          <img
            src={connectedAccount.profile.avatar}
            alt={connectedAccount.username}
            className="w-8 h-8 rounded-lg object-cover shrink-0 border border-[#81b64c]/60"
          />
        ) : (
          <div className="w-8 h-8 rounded-lg bg-[#81b64c]/20 text-[#81b64c] flex items-center justify-center shrink-0">
            {connectedAccount ? <UserCircle2 className="w-5 h-5" /> : <Link2 className="w-4 h-4" />}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="text-xs font-extrabold truncate text-[var(--text-primary)]">
            {connectedAccount ? `@${connectedAccount.username}` : 'Connect Chess.com'}
          </div>
          <div className="text-[10px] font-semibold text-[#81b64c] truncate">
            {connectedAccount
              ? `${connectedAccount.stats?.chess_rapid?.last?.rating || connectedAccount.stats?.chess_blitz?.last?.rating || 'Synced'} • Change`
              : 'Sync username free'}
          </div>
        </div>
      </button>
      <div className="text-[10px] text-center text-[var(--text-muted)] font-semibold">
        All Features Unlocked Forever
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-[224px] shrink-0 h-screen sticky top-0 bg-[var(--bg-sidebar)] border-r border-[var(--border-color)]">
        <div className="px-4 py-4">
          <OpenBoardLogo />
        </div>
        {renderLinks()}
        {renderAccountFooter()}
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-40 h-14 px-3 flex items-center justify-between bg-[var(--bg-sidebar)] border-b border-[var(--border-color)]">
        <OpenBoardLogo />
        <div className="flex items-center gap-2">
          <button
            onClick={() => setConnectModalOpen(true)}
            className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#81b64c]/20 text-[#81b64c] border border-[#81b64c]/30"
          >
            {connectedAccount ? `@${connectedAccount.username}` : 'Connect'}
          </button>
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-lg hover:bg-[var(--bg-hover)]"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 max-w-[82vw] h-full bg-[var(--bg-sidebar)] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-4 py-4 border-b border-[var(--border-color)]">
              <OpenBoardLogo />
              <button
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderLinks(() => setMobileOpen(false))}
            {renderAccountFooter()}
          </div>
        </div>
      )}
    </>
  );
};
