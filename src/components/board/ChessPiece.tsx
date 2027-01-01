import React from 'react';
import { PieceColor, PieceSetId, PieceType } from '../../types';

interface Props {
  type: PieceType;
  color: PieceColor;
  pieceSet?: PieceSetId;
  className?: string;
}

/**
 * High-craft rounded vector chess pieces with layered shading, crisp silhouettes,
 * and subtle bevel highlights so every pawn, knight, bishop, rook, queen, and king
 * looks balanced and tactile at every board size.
 */
export const ChessPiece: React.FC<Props> = ({
  type,
  color,
  pieceSet = 'staunton',
  className = '',
}) => {
  if (pieceSet === 'blindfold') {
    return (
      <div
        className={`flex items-center justify-center rounded-full opacity-20 ${className}`}
        aria-label={`${color === 'w' ? 'White' : 'Black'} ${type}`}
      >
        <div
          className="w-2.5 h-2.5 rounded-full"
          style={{ background: color === 'w' ? '#fff' : '#000' }}
        />
      </div>
    );
  }

  const style = (() => {
    switch (pieceSet) {
      case 'cburnett':
        return {
          wFill: '#ffffff',
          bFill: '#201f1e',
          wStroke: '#1a1a1a',
          bStroke: '#141414',
          wShade: '#e5e3dc',
          bDetail: '#e8e6e1',
          sw: 1.5,
        };
      case 'merida':
        return {
          wFill: '#fff7e6',
          bFill: '#242020',
          wStroke: '#231f20',
          bStroke: '#100f0f',
          wShade: '#ebdcb9',
          bDetail: '#e5dfd3',
          sw: 1.85,
        };
      case 'alpha':
        return {
          wFill: '#f5f7f9',
          bFill: '#2c323d',
          wStroke: '#242933',
          bStroke: '#13161b',
          wShade: '#dce2ea',
          bDetail: '#d5deea',
          sw: 1.35,
        };
      case 'neo':
      case 'staunton':
      default:
        return {
          wFill: '#fcfbf7',
          bFill: '#4f4e4b',
          wStroke: '#383633',
          bStroke: '#2c2a28',
          wShade: '#e6e3dc',
          bDetail: '#c7c5c0',
          sw: 1.65,
        };
    }
  })();

  const isW = color === 'w';
  const fill = isW ? style.wFill : style.bFill;
  const stroke = isW ? style.wStroke : style.bStroke;
  const detail = isW ? style.wStroke : style.bDetail;
  const shade = isW ? style.wShade : '#3c3b38';
  const sw = style.sw;
  const gradId = `pg-${pieceSet}-${color}-${type}`;

  const renderPaths = () => {
    switch (type) {
      case 'k':
        return (
          <g fill={`url(#${gradId})`} stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <path d="M22.5 11.4V5.6M19.8 8.2h5.4" fill="none" stroke={stroke} strokeWidth={sw + 0.65} />
            <path d="M22.5 25s4.6-7.6 3.1-10.7c0 0-1.1-2.6-3.1-2.6s-3.1 2.6-3.1 2.6c-1.5 3.1 3.1 10.7 3.1 10.7" />
            <path d="M12.2 37.2c5.6 3.4 15 3.4 20.6 0v-7.1s9.1-4.5 6.1-10.6c-4-6.4-13.7-3.4-16.4 4.1V27v-3.4c-2.7-7.5-12.4-10.5-16.4-4.1-3 6.1 6.1 10.6 6.1 10.6v7.1" />
            <path d="M12.2 30.2c5.6-2.9 15-2.9 20.6 0" fill="none" stroke={detail} strokeWidth={1.35} />
            <path d="M12.2 33.7c5.6-2.9 15-2.9 20.6 0" fill="none" stroke={detail} strokeWidth={1.35} />
            <path d="M12.2 37.2c5.6-2.9 15-2.9 20.6 0" fill="none" stroke={detail} strokeWidth={1.35} />
            <path d="M22.5 24.4v-4.2" fill="none" stroke={detail} strokeWidth={1.2} />
          </g>
        );

      case 'q':
        return (
          <g fill={`url(#${gradId})`} stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <circle cx="6" cy="12" r="2.75" />
            <circle cx="14" cy="9" r="2.75" />
            <circle cx="22.5" cy="7.8" r="2.8" />
            <circle cx="31" cy="9" r="2.75" />
            <circle cx="39" cy="12" r="2.75" />
            <path d="M9 26c8.5-1.6 21-1.6 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z" />
            <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1.2 16.5 1.2 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.6-18.5-1.6-27 0z" />
            <path d="M11 38.5a35 35 1 0 0 23 0" fill="none" stroke={detail} strokeWidth={1.25} />
            <path d="M11.5 30c3.5-1 18.5-1 22 0" fill="none" stroke={detail} strokeWidth={1.25} />
            <path d="M12 33.5c6-1 15-1 21 0" fill="none" stroke={detail} strokeWidth={1.25} />
          </g>
        );

      case 'r':
        return (
          <g fill={`url(#${gradId})`} stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 39.2h27v-3.1H9v3.1zM12 36.1v-4.2h21v4.2H12zM11 14V8.8h4.2v2.1h4.9V8.8h4.8v2.1h4.9V8.8H34V14" />
            <path d="M34 14l-3 3.2H14L11 14" />
            <path d="M31 17.2v12.3H14V17.2" />
            <path d="M31 29.5l1.6 2.5H12.4l1.6-2.5" />
            <path d="M11 14h23" fill="none" stroke={detail} strokeWidth={1.2} />
            <path d="M14 17.2h17" fill="none" stroke={detail} strokeWidth={1.15} />
            <path d="M14 29.5h17" fill="none" stroke={detail} strokeWidth={1.15} />
            <path d="M12 36.1h21" fill="none" stroke={detail} strokeWidth={1.15} />
          </g>
        );

      case 'b':
        return (
          <g fill={`url(#${gradId})`} stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 36.2c3.4-1 10.1.4 13.5-2 3.4 2.4 10.1 1 13.5 2 0 0 1.6.5 3 2-.7 1-1.6 1-3 .5-3.4-1-10.1.5-13.5-1-3.4 1.5-10.1 0-13.5 1-1.4.5-2.3.5-3-.5 1.4-1.9 3-2 3-2z" />
            <path d="M15 32.2c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
            <circle cx="22.5" cy="8" r="2.6" />
            <path d="M17.5 26.2h10M15 30.2h15m-7.5-14.5v5M20 18.2h5" fill="none" stroke={detail} strokeWidth={1.5} />
          </g>
        );

      case 'n':
        return (
          <g fill={`url(#${gradId})`} stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 10c10.5 1 16.5 8 16 29.2H14.8c0-9.1 10.2-6.6 8.2-21.2" />
            <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" />
            <circle cx="9.6" cy="25.5" r="0.9" fill={detail} stroke={detail} />
            <path
              d="M15 15.5c-.41 1.48-1.35 2.79-1.76 3.55"
              fill="none"
              stroke={detail}
              strokeWidth={1.35}
            />
            {!isW && (
              <path
                d="M24.55 10.4l-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39l-.05.5h2.25l.05-.5c.5-10.06-.88-16.85-3.25-21.34-2.37-4.49-5.79-6.64-9.19-7.16l-.51-.1z"
                fill={detail}
                fillOpacity="0.65"
                stroke="none"
              />
            )}
            <path d="M12 39.2h27" fill="none" stroke={stroke} strokeWidth={sw} />
          </g>
        );

      case 'p':
      default:
        return (
          <g fill={`url(#${gradId})`} stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <path d="M22.5 9c-2.5 0-4.5 2-4.5 4.5 0 .95.3 1.85.82 2.58-1.75 1.02-3.07 3.05-3.07 5.5 0 2.05.98 3.9 2.5 5.1-3.15 1.12-7.5 5.55-7.5 12.82h23.5c0-7.27-4.35-11.7-7.5-12.82 1.52-1.2 2.5-3.05 2.5-5.1 0-2.45-1.32-4.48-3.07-5.5.52-.73.82-1.63.82-2.58 0-2.5-2-4.5-4.5-4.5z" />
            <path
              d="M17.2 26.8c2.2 1.1 8.4 1.1 10.6 0"
              fill="none"
              stroke={detail}
              strokeOpacity={isW ? 0.28 : 0.45}
              strokeWidth={1.15}
            />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 45 45"
      className={`select-none pointer-events-none ${className}`}
      style={{
        filter:
          pieceSet === 'alpha'
            ? 'drop-shadow(0 1px 1.2px rgba(0,0,0,0.22))'
            : 'drop-shadow(0 2px 1.5px rgba(0,0,0,0.26))',
      }}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={fill} />
          <stop offset="65%" stopColor={fill} />
          <stop offset="100%" stopColor={shade} />
        </linearGradient>
      </defs>
      {renderPaths()}
    </svg>
  );
};
