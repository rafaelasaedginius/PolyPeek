import type { CSSProperties } from 'react';

interface HexShard {
  id: string;
  top: string;
  left: string;
  size: number;
  strokeWidth: number;
  stroke: string;
  fill?: string;
  opacity: number;
  dashed?: boolean;
  animation: 'animate-hex-a' | 'animate-hex-b' | 'animate-hex-c';
  duration: string;
  delay: string;
  hideOnMobile?: boolean;
}

const HEX_SHARDS: HexShard[] = [
  {
    id: 'tl-large',
    top: '12%',
    left: '7%',
    size: 86,
    strokeWidth: 2.6,
    stroke: '#579eba',
    fill: 'rgba(87, 158, 186, 0.05)',
    opacity: 0.4,
    animation: 'animate-hex-a',
    duration: '14s',
    delay: '-2s',
  },
  {
    id: 'tl-tiny',
    top: '24%',
    left: '17%',
    size: 32,
    strokeWidth: 0.9,
    stroke: '#72b5cf',
    opacity: 0.48,
    animation: 'animate-hex-b',
    duration: '11s',
    delay: '-6s',
    hideOnMobile: true,
  },
  {
    id: 'ml-mid',
    top: '48%',
    left: '5%',
    size: 54,
    strokeWidth: 1.5,
    stroke: '#3f7f99',
    dashed: true,
    opacity: 0.38,
    animation: 'animate-hex-c',
    duration: '17s',
    delay: '-4s',
  },
  {
    id: 'bl-bold',
    top: '76%',
    left: '11%',
    size: 68,
    strokeWidth: 3.1,
    stroke: '#579eba',
    fill: 'rgba(87, 158, 186, 0.04)',
    opacity: 0.34,
    animation: 'animate-hex-b',
    duration: '15s',
    delay: '-9s',
  },
  {
    id: 'bl-small',
    top: '84%',
    left: '26%',
    size: 36,
    strokeWidth: 1.1,
    stroke: '#5d7b89',
    opacity: 0.42,
    animation: 'animate-hex-a',
    duration: '12s',
    delay: '-3s',
    hideOnMobile: true,
  },
  {
    id: 'tc-subtle',
    top: '13%',
    left: '64%',
    size: 40,
    strokeWidth: 0.85,
    stroke: '#89c2d9',
    opacity: 0.32,
    animation: 'animate-hex-c',
    duration: '16s',
    delay: '-7s',
    hideOnMobile: true,
  },
  {
    id: 'tr-bold',
    top: '15%',
    left: '84%',
    size: 74,
    strokeWidth: 2.9,
    stroke: '#579eba',
    fill: 'rgba(87, 158, 186, 0.045)',
    opacity: 0.38,
    animation: 'animate-hex-b',
    duration: '13s',
    delay: '-5s',
  },
  {
    id: 'mr-small',
    top: '41%',
    left: '89%',
    size: 44,
    strokeWidth: 1.3,
    stroke: '#72b5cf',
    opacity: 0.42,
    animation: 'animate-hex-a',
    duration: '12s',
    delay: '-1s',
  },
  {
    id: 'mr-thin',
    top: '61%',
    left: '80%',
    size: 60,
    strokeWidth: 0.8,
    stroke: '#579eba',
    dashed: true,
    opacity: 0.36,
    animation: 'animate-hex-c',
    duration: '18s',
    delay: '-10s',
    hideOnMobile: true,
  },
  {
    id: 'br-mid',
    top: '78%',
    left: '86%',
    size: 52,
    strokeWidth: 2.2,
    stroke: '#3f7f99',
    opacity: 0.38,
    animation: 'animate-hex-a',
    duration: '15s',
    delay: '-8s',
  },
  {
    id: 'bc-tiny',
    top: '87%',
    left: '68%',
    size: 28,
    strokeWidth: 1.8,
    stroke: '#72b5cf',
    opacity: 0.4,
    animation: 'animate-hex-b',
    duration: '10s',
    delay: '-4s',
    hideOnMobile: true,
  },
];

export function FloatingHexagons() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {HEX_SHARDS.map((shard) => {
        const style = {
          top: shard.top,
          left: shard.left,
          opacity: shard.opacity,
          '--hex-duration': shard.duration,
          '--hex-delay': shard.delay,
        } as CSSProperties;

        return (
          <svg
            key={shard.id}
            width={shard.size}
            height={shard.size}
            viewBox="0 0 100 100"
            fill="none"
            style={style}
            className={`absolute ${shard.animation} ${shard.hideOnMobile ? 'hidden sm:block' : ''}`}
          >
            <polygon
              points="50,6 88,28 88,72 50,94 12,72 12,28"
              stroke={shard.stroke}
              strokeWidth={shard.strokeWidth}
              strokeLinejoin="round"
              strokeDasharray={shard.dashed ? '6 5' : undefined}
              fill={shard.fill ?? 'none'}
            />
          </svg>
        );
      })}
    </div>
  );
}
