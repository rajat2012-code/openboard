import React from 'react';
import { EvalScore } from '../../types';
import { evalToWhitePercent, formatEvalScore } from '../../engine/stockfishWorker';

interface Props {
  score: EvalScore;
  orientation?: 'w' | 'b';
  className?: string;
}

export const EvalBar: React.FC<Props> = ({ score, orientation = 'w', className = '' }) => {
  const whitePct = evalToWhitePercent(score);
  const label = formatEvalScore(score);
  const whiteAdvantage = (score.type === 'mate' ? score.value > 0 : score.value >= 0);

  // If board is flipped, white fills from top instead of bottom
  const topIsWhite = orientation === 'b';
  const topPct = topIsWhite ? whitePct : 100 - whitePct;

  return (
    <div
      className={`relative w-6 sm:w-7 rounded overflow-hidden select-none border border-black/30 shadow-inner flex flex-col shrink-0 ${className}`}
      style={{ backgroundColor: '#262421' }}
      title={`Evaluation: ${label}`}
    >
      <div
        className="w-full transition-all duration-300 ease-out"
        style={{
          height: `${topPct}%`,
          backgroundColor: topIsWhite ? '#f2f1ed' : '#3a3835',
        }}
      />
      <div
        className="w-full flex-1 transition-all duration-300 ease-out"
        style={{
          backgroundColor: topIsWhite ? '#3a3835' : '#f2f1ed',
        }}
      />
      <div
        className={`absolute left-0 right-0 text-center text-[10px] font-extrabold tracking-tight leading-none pointer-events-none px-0.5 ${
          (whiteAdvantage && !topIsWhite) || (!whiteAdvantage && topIsWhite)
            ? 'bottom-1.5'
            : 'top-1.5'
        }`}
        style={{
          color: whiteAdvantage ? '#262421' : '#f5f5f5',
        }}
      >
        {label.replace('+', '')}
      </div>
    </div>
  );
};
