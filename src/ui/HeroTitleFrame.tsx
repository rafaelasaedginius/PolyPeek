import type { ReactNode } from 'react';

interface HeroTitleFrameProps {
  children: ReactNode;
}

export function HeroTitleFrame({ children }: HeroTitleFrameProps) {
  return (
    <div className="relative flex w-full max-w-2xl flex-col items-center px-5 py-5 sm:px-10 sm:py-6">
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 360 220"
          fill="none"
          className="h-52 w-84 opacity-55 sm:h-60 sm:w-96"
        >
          <defs>
            <radialGradient id="polyPeekEmblemGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#579eba" stopOpacity="0.22" />
              <stop offset="62%" stopColor="#579eba" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#579eba" stopOpacity="0" />
            </radialGradient>
          </defs>

          <ellipse cx="180" cy="110" rx="140" ry="84" fill="url(#polyPeekEmblemGlow)" />

          <g transform="translate(180 110)">
            <g transform="scale(1 0.52) rotate(-14)">
              <g className="animate-orbit-slow">
                <circle
                  cx="0"
                  cy="0"
                  r="116"
                  stroke="#579eba"
                  strokeOpacity="0.34"
                  strokeWidth="1.2"
                  strokeDasharray="6 7"
                />
                <circle cx="116" cy="0" r="3.4" fill="#72b5cf" />
                <circle cx="-116" cy="0" r="2.4" fill="#579eba" fillOpacity="0.75" />
              </g>
            </g>

            <g transform="scale(1 0.56) rotate(22)">
              <g className="animate-orbit-reverse">
                <circle
                  cx="0"
                  cy="0"
                  r="86"
                  stroke="#72b5cf"
                  strokeOpacity="0.24"
                  strokeWidth="1"
                />
                <circle cx="0" cy="-86" r="2.8" fill="#9ad4ea" fillOpacity="0.85" />
              </g>
            </g>

            <g className="animate-emblem-float">
              <polygon
                points="0,-54 47,-27 47,27 0,54 -47,27 -47,-27"
                stroke="#579eba"
                strokeOpacity="0.4"
                strokeWidth="1.35"
                fill="rgba(87, 158, 186, 0.045)"
              />
              <polygon
                points="0,-54 47,27 -47,27"
                stroke="#72b5cf"
                strokeOpacity="0.22"
                strokeWidth="0.9"
              />
              <polygon
                points="0,54 47,-27 -47,-27"
                stroke="#579eba"
                strokeOpacity="0.2"
                strokeWidth="0.9"
              />
              <line
                x1="0"
                y1="-54"
                x2="0"
                y2="54"
                stroke="#579eba"
                strokeOpacity="0.24"
                strokeWidth="0.9"
              />
              <line
                x1="-47"
                y1="-27"
                x2="47"
                y2="27"
                stroke="#579eba"
                strokeOpacity="0.2"
                strokeWidth="0.9"
              />
              <line
                x1="47"
                y1="-27"
                x2="-47"
                y2="27"
                stroke="#579eba"
                strokeOpacity="0.2"
                strokeWidth="0.9"
              />
              <circle cx="0" cy="-54" r="2.3" fill="#72b5cf" fillOpacity="0.85" />
              <circle cx="47" cy="-27" r="2" fill="#579eba" fillOpacity="0.7" />
              <circle cx="47" cy="27" r="2" fill="#579eba" fillOpacity="0.7" />
              <circle cx="0" cy="54" r="2.3" fill="#72b5cf" fillOpacity="0.85" />
              <circle cx="-47" cy="27" r="2" fill="#579eba" fillOpacity="0.7" />
              <circle cx="-47" cy="-27" r="2" fill="#579eba" fillOpacity="0.7" />
            </g>
          </g>
        </svg>
      </div>

      <span
        className="pointer-events-none absolute top-0 left-0 h-4 w-4 rounded-tl-sm border-t border-l border-accent/55"
        aria-hidden="true"
      />
      <span
        className="pointer-events-none absolute top-0 right-0 h-4 w-4 rounded-tr-sm border-t border-r border-accent/55"
        aria-hidden="true"
      />
      <span
        className="pointer-events-none absolute bottom-0 left-0 h-4 w-4 rounded-bl-sm border-b border-l border-accent/55"
        aria-hidden="true"
      />
      <span
        className="pointer-events-none absolute right-0 bottom-0 h-4 w-4 rounded-br-sm border-r border-b border-accent/55"
        aria-hidden="true"
      />

      <div
        className="pointer-events-none absolute top-1.5 left-5 hidden items-center gap-1.5 font-mono text-[10px] tracking-widest text-ink-subtle/80 sm:flex"
        aria-hidden="true"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-[#e05d5d]/80" />
        <span className="h-1.5 w-1.5 rounded-full bg-[#5cb88a]/80" />
        <span className="h-1.5 w-1.5 rounded-full bg-[#579eba]/90" />
        <span className="ml-0.5">XYZ</span>
      </div>

      <span
        className="pointer-events-none absolute top-1.5 right-5 hidden font-mono text-[10px] tracking-widest text-ink-subtle/80 sm:inline"
        aria-hidden="true"
      >
        Z-UP · PBR
      </span>

      <div className="relative z-10 flex flex-col items-center">{children}</div>
    </div>
  );
}
