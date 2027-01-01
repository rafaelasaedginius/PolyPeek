import { useEffect, useRef, type CSSProperties } from 'react';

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
  depth: number;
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
    opacity: 0.42,
    animation: 'animate-hex-a',
    duration: '7.2s',
    delay: '-2s',
    depth: 18,
  },
  {
    id: 'tl-tiny',
    top: '24%',
    left: '17%',
    size: 32,
    strokeWidth: 0.9,
    stroke: '#72b5cf',
    opacity: 0.5,
    animation: 'animate-hex-b',
    duration: '5.8s',
    delay: '-4s',
    depth: 10,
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
    opacity: 0.4,
    animation: 'animate-hex-c',
    duration: '8.8s',
    delay: '-3s',
    depth: 14,
  },
  {
    id: 'bl-bold',
    top: '76%',
    left: '11%',
    size: 68,
    strokeWidth: 3.1,
    stroke: '#579eba',
    fill: 'rgba(87, 158, 186, 0.04)',
    opacity: 0.36,
    animation: 'animate-hex-b',
    duration: '7.6s',
    delay: '-5s',
    depth: 20,
  },
  {
    id: 'bl-small',
    top: '84%',
    left: '26%',
    size: 36,
    strokeWidth: 1.1,
    stroke: '#5d7b89',
    opacity: 0.44,
    animation: 'animate-hex-a',
    duration: '6.4s',
    delay: '-2.5s',
    depth: 12,
    hideOnMobile: true,
  },
  {
    id: 'tc-subtle',
    top: '13%',
    left: '64%',
    size: 40,
    strokeWidth: 0.85,
    stroke: '#89c2d9',
    opacity: 0.36,
    animation: 'animate-hex-c',
    duration: '8.2s',
    delay: '-4.5s',
    depth: 9,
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
    opacity: 0.4,
    animation: 'animate-hex-b',
    duration: '6.8s',
    delay: '-3.5s',
    depth: 18,
  },
  {
    id: 'mr-small',
    top: '41%',
    left: '89%',
    size: 44,
    strokeWidth: 1.3,
    stroke: '#72b5cf',
    opacity: 0.44,
    animation: 'animate-hex-a',
    duration: '6.2s',
    delay: '-1s',
    depth: 14,
  },
  {
    id: 'mr-thin',
    top: '61%',
    left: '80%',
    size: 60,
    strokeWidth: 0.8,
    stroke: '#579eba',
    dashed: true,
    opacity: 0.38,
    animation: 'animate-hex-c',
    duration: '9.2s',
    delay: '-6s',
    depth: 11,
    hideOnMobile: true,
  },
  {
    id: 'br-mid',
    top: '78%',
    left: '86%',
    size: 52,
    strokeWidth: 2.2,
    stroke: '#3f7f99',
    opacity: 0.4,
    animation: 'animate-hex-a',
    duration: '7.5s',
    delay: '-4.2s',
    depth: 16,
  },
  {
    id: 'bc-tiny',
    top: '87%',
    left: '68%',
    size: 28,
    strokeWidth: 1.8,
    stroke: '#72b5cf',
    opacity: 0.42,
    animation: 'animate-hex-b',
    duration: '5.5s',
    delay: '-2.2s',
    depth: 10,
    hideOnMobile: true,
  },
];

export function FloatingHexagons() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    let rafId = 0;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const tick = () => {
      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;
      container.style.setProperty('--hex-px', currentX.toFixed(4));
      container.style.setProperty('--hex-py', currentY.toFixed(4));

      if (Math.abs(targetX - currentX) > 0.001 || Math.abs(targetY - currentY) > 0.001) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      const width = window.innerWidth || 1;
      const height = window.innerHeight || 1;
      targetX = (event.clientX / width - 0.5) * 2;
      targetY = (event.clientY / height - 0.5) * 2;
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handlePointerLeave = () => {
      targetX = 0;
      targetY = 0;
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      style={{ '--hex-px': '0', '--hex-py': '0' } as CSSProperties}
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      {HEX_SHARDS.map((shard) => {
        const wrapperStyle = {
          top: shard.top,
          left: shard.left,
          transform: `translate3d(calc(var(--hex-px, 0) * ${shard.depth}px), calc(var(--hex-py, 0) * ${shard.depth}px), 0)`,
        } as CSSProperties;

        const svgStyle = {
          opacity: shard.opacity,
          '--hex-duration': shard.duration,
          '--hex-delay': shard.delay,
        } as CSSProperties;

        return (
          <div
            key={shard.id}
            style={wrapperStyle}
            className={`absolute will-change-transform ${shard.hideOnMobile ? 'hidden sm:block' : ''}`}
          >
            <svg
              width={shard.size}
              height={shard.size}
              viewBox="0 0 100 100"
              fill="none"
              style={svgStyle}
              className={shard.animation}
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
          </div>
        );
      })}
    </div>
  );
}
