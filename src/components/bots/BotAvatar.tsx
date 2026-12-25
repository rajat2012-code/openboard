import React from 'react';
import { BotProfile } from '../../types';

interface Props {
  bot: BotProfile;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export const BotAvatar: React.FC<Props> = ({ bot, size = 'md', className = '' }) => {
  const dims =
    size === 'sm'
      ? 'w-9 h-9'
      : size === 'md'
      ? 'w-12 h-12'
      : size === 'lg'
      ? 'w-16 h-16'
      : 'w-24 h-24';

  const isRobot = bot.title === 'BOT' || bot.title === 'ENG';

  return (
    <div
      className={`${dims} rounded-xl overflow-hidden shrink-0 shadow-md border-2 flex items-center justify-center ${className}`}
      style={{ backgroundColor: bot.avatarBg, borderColor: bot.avatarAccent }}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full">
        {/* Background glow circle */}
        <circle cx="32" cy="30" r="24" fill={bot.avatarAccent} fillOpacity="0.18" />

        {isRobot ? (
          <>
            {/* Antenna */}
            <line x1="32" y1="8" x2="32" y2="16" stroke={bot.avatarAccent} strokeWidth="3" strokeLinecap="round" />
            <circle cx="32" cy="7" r="3.5" fill={bot.avatarAccent} />
            {/* Shoulders */}
            <path d="M12 64c2-11 10-16 20-16s18 5 20 16" fill={bot.avatarHair} />
            {/* Robot Head */}
            <rect x="16" y="16" width="32" height="28" rx="8" fill={bot.avatarSkin} stroke={bot.avatarHair} strokeWidth="2" />
            {/* Visor Eyes */}
            <rect x="21" y="24" width="22" height="9" rx="4" fill="#18181b" />
            <circle cx="27" cy="28.5" r="2.8" fill={bot.avatarAccent} />
            <circle cx="37" cy="28.5" r="2.8" fill={bot.avatarAccent} />
            {/* Mouth grille */}
            <line x1="26" y1="38" x2="38" y2="38" stroke="#18181b" strokeWidth="2.5" strokeLinecap="round" />
          </>
        ) : (
          <>
            {/* Shoulders / Suit */}
            <path d="M10 64c2-12 10-18 22-18s20 6 22 18" fill={bot.avatarAccent} fillOpacity="0.9" />
            <path d="M26 46l6 10 6-10" fill="#ffffff" fillOpacity="0.85" />
            {/* Neck */}
            <rect x="27" y="40" width="10" height="8" rx="3" fill={bot.avatarSkin} />
            {/* Hair back */}
            <circle cx="32" cy="26" r="16" fill={bot.avatarHair} />
            {/* Face */}
            <ellipse cx="32" cy="29" rx="13" ry="14" fill={bot.avatarSkin} />
            {/* Hair top */}
            <path d="M18 25c2-11 26-11 28 0-6-5-22-5-28 0z" fill={bot.avatarHair} />
            {/* Eyes */}
            <circle cx="27" cy="29" r="2" fill="#222" />
            <circle cx="37" cy="29" r="2" fill="#222" />
            <circle cx="27.6" cy="28.3" r="0.6" fill="#fff" />
            <circle cx="37.6" cy="28.3" r="0.6" fill="#fff" />
            {/* Glasses for Coaches & GMs */}
            {(bot.tier === 'coach' || bot.title === 'GM') && (
              <g fill="none" stroke="#1f1d1b" strokeWidth="1.6">
                <rect x="22.5" y="25.5" width="9" height="7" rx="2" />
                <rect x="32.5" y="25.5" width="9" height="7" rx="2" />
                <line x1="31.5" y1="29" x2="32.5" y2="29" />
              </g>
            )}
            {/* Smile */}
            <path d="M27 36c2.5 2.5 7.5 2.5 10 0" fill="none" stroke="#6b3e26" strokeWidth="2" strokeLinecap="round" />
          </>
        )}
      </svg>
    </div>
  );
};
