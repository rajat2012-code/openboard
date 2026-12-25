import React from 'react';

export const OpenBoardLogo: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="w-9 h-9 rounded-lg bg-[#1d1c1a] border border-white/10 flex items-center justify-center shadow-md shrink-0">
        <svg viewBox="0 0 64 64" className="w-7 h-7">
          <path
            d="M19 49h26v5H19v-5zm3-6l2.4-14.5-7.4-3.2 4.2-10.3 9.5-4 5.3 4.2c5.4 0 9.5 4.2 9.5 10.6V43H22z"
            fill="#81b64c"
          />
          <circle cx="33" cy="18.5" r="2.7" fill="#1d1c1a" />
          <path d="M26 37l12-6" stroke="#1d1c1a" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-none">
          <div className="font-black text-xl tracking-tight text-[var(--text-primary)]">
            Open<span className="text-[#81b64c]">Board</span>
          </div>
          <div className="text-[10px] font-bold uppercase tracking-widest text-[#81b64c]/90 mt-0.5">
            100% Free • No Limits
          </div>
        </div>
      )}
    </div>
  );
};
