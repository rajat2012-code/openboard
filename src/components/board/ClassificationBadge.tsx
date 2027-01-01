import React from 'react';
import { MoveClassification } from '../../types';
import { CLASSIFICATION_META } from '../../data/themes';

interface Props {
  classification: MoveClassification;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'fill';
  className?: string;
}

/**
 * Crisp custom vector icons for all 10 move classifications:
 * - Book: open book icon
 * - Best: 5-point star icon
 * - Excellent: thumbs-up icon
 * - Good: checkmark icon
 * - Brilliant: bold italic !!
 * - Great: bold italic !
 * - Inaccuracy: ?!
 * - Mistake: ?
 * - Miss: bold ×
 * - Blunder: ??
 */
export const ClassificationBadge: React.FC<Props> = ({
  classification,
  size = 'md',
  className = '',
}) => {
  const meta = CLASSIFICATION_META[classification];
  const dims =
    size === 'fill'
      ? 'w-full h-full'
      : size === 'xs'
      ? 'w-[18px] h-[18px]'
      : size === 'sm'
      ? 'w-[22px] h-[22px]'
      : size === 'lg'
      ? 'w-8 h-8'
      : size === 'xl'
      ? 'w-10 h-10'
      : 'w-6 h-6';

  const iconDims =
    size === 'fill'
      ? 'w-[60%] h-[60%]'
      : size === 'xs'
      ? 'w-[11px] h-[11px]'
      : size === 'sm'
      ? 'w-[13px] h-[13px]'
      : size === 'lg'
      ? 'w-[18px] h-[18px]'
      : size === 'xl'
      ? 'w-6 h-6'
      : 'w-3.5 h-3.5';

  const textSize =
    size === 'fill'
      ? 'text-[clamp(11px,1.45vw,16px)]'
      : size === 'xs'
      ? 'text-[9px]'
      : size === 'sm'
      ? 'text-[10px]'
      : size === 'lg'
      ? 'text-[14px]'
      : size === 'xl'
      ? 'text-[17px]'
      : 'text-[11px]';

  const renderGlyph = () => {
    switch (classification) {
      case 'book':
        // Authentic Open Book icon
        return (
          <svg viewBox="0 0 24 24" className={iconDims} fill="currentColor">
            <path d="M12 6.2c-1.8-1.4-4.5-2.1-8.2-2.2a1 1 0 0 0-1 1v12.8a1 1 0 0 0 1 1c3.4.1 6 .7 7.6 1.9a1 1 0 0 0 1.2 0c1.6-1.2 4.2-1.8 7.6-1.9a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1c-3.7.1-6.4.8-8.2 2.2Zm-1 12.1c-1.5-.8-3.6-1.3-6.2-1.4V6.1c2.7.1 4.8.6 6.2 1.6v10.6Zm8.2-1.4c-2.6.1-4.7.6-6.2 1.4V7.7c1.4-1 3.5-1.5 6.2-1.6v10.8Z" />
          </svg>
        );

      case 'best':
        // Crisp 5-point Star icon
        return (
          <svg viewBox="0 0 24 24" className={iconDims} fill="currentColor">
            <path d="M12 2.6l2.85 5.77 6.37.93-4.61 4.49 1.09 6.35L12 17.14l-5.7 3 1.09-6.35-4.61-4.49 6.37-.93L12 2.6z" />
          </svg>
        );

      case 'excellent':
        // Crisp Thumbs-Up icon
        return (
          <svg viewBox="0 0 24 24" className={iconDims} fill="currentColor">
            <path d="M2 10h3.5v10H2V10zm18.5 1.2c0-.9-.7-1.7-1.6-1.7h-5.3l.8-3.8.03-.3c0-.4-.16-.76-.42-1.02L13 3.3 7.6 8.7C7.22 9.08 7 9.6 7 10.17V18c0 1.1.9 2 2 2h7.4c.83 0 1.54-.5 1.84-1.22l2.14-5c.08-.2.12-.41.12-.63v-1.95z" />
          </svg>
        );

      case 'good':
        // Clean bold Checkmark icon
        return (
          <svg viewBox="0 0 24 24" className={iconDims} fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4.5 12.5l5 5 10-10.5" />
          </svg>
        );

      case 'miss':
        // Crisp bold × (Cross) icon
        return (
          <svg viewBox="0 0 24 24" className={iconDims} fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round">
            <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
          </svg>
        );

      case 'brilliant':
        return (
          <span className={`${textSize} font-black italic tracking-tighter leading-none pr-0.5`}>
            !!
          </span>
        );

      case 'great':
        return (
          <span className={`${textSize} font-black italic leading-none`}>!</span>
        );

      case 'inaccuracy':
        return (
          <span className={`${textSize} font-black tracking-tighter leading-none`}>?!</span>
        );

      case 'mistake':
        return <span className={`${textSize} font-black leading-none`}>?</span>;

      case 'blunder':
        return (
          <span className={`${textSize} font-black tracking-tighter leading-none`}>??</span>
        );
    }
  };

  return (
    <span
      title={`${meta.label}: ${meta.desc}`}
      className={`inline-flex items-center justify-center rounded-full select-none shadow-[0_2px_4px_rgba(0,0,0,0.35)] border border-white/25 shrink-0 ${dims} ${className}`}
      style={{ backgroundColor: meta.bg, color: meta.color }}
    >
      {renderGlyph()}
    </span>
  );
};
