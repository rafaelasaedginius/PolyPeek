import { useAppStore } from '../state';
import { FloatingHexagons } from './FloatingHexagons';
import { HeroTitleFrame } from './HeroTitleFrame';

interface HomePageProps {
  onPickFiles: () => void;
}

const FORMATS = ['GLB', 'FBX', 'OBJ'] as const;

const HIGHLIGHTS = [
  {
    title: 'Multi-Format',
    description: 'GLB (Draco, Meshopt, KTX2), FBX & OBJ + MTL.',
  },
  {
    title: 'True Topology',
    description: 'Original quad & n-gon edges with mesh stats.',
  },
  {
    title: '100% Local',
    description: 'Processed in your browser with zero uploads.',
  },
] as const;

export function HomePage({ onPickFiles }: HomePageProps) {
  const enterViewer = useAppStore((state) => state.enterViewer);
  const openSampleModel = useAppStore((state) => state.openSampleModel);

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 68% 52% at 50% -5%, rgba(87, 158, 186, 0.22), transparent 64%), radial-gradient(circle at 15% 86%, rgba(114, 181, 207, 0.13), transparent 46%), radial-gradient(circle at 85% 80%, rgba(63, 127, 153, 0.14), transparent 46%), linear-gradient(180deg, #0b0d0e 0%, #090a0b 55%, #070809 100%)',
      }}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(87, 158, 186, 0.10) 1px, transparent 1px), linear-gradient(to bottom, rgba(87, 158, 186, 0.10) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          maskImage: 'radial-gradient(ellipse 75% 70% at 50% 45%, #000 30%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 75% 70% at 50% 45%, #000 30%, transparent 100%)',
        }}
        aria-hidden="true"
      />

      <FloatingHexagons />

      <header className="relative z-10 mx-auto flex h-18 w-full max-w-6xl shrink-0 items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-accent/45 bg-accent/15 text-accent shadow-sm shadow-accent/15">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              className="h-4.5 w-4.5"
              aria-hidden="true"
            >
              <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z" />
              <path d="M12 12 4 7.5M12 12l8-4.5M12 12v9" />
            </svg>
          </div>
          <span className="font-display text-xl font-normal tracking-wider text-ink">
            PolyPeek
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-1.5 sm:flex">
            {FORMATS.map((format) => (
              <span
                key={format}
                className="rounded-md border border-border-subtle bg-surface/80 px-2.5 py-1 text-xs font-medium text-ink-muted backdrop-blur-sm"
              >
                {format}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={enterViewer}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border-strong bg-surface/90 px-4 py-2 text-xs font-medium text-ink backdrop-blur-sm transition hover:border-accent/60 hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:text-sm"
          >
            <span>Open Viewer</span>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              className="h-3.5 w-3.5 text-accent"
              aria-hidden="true"
            >
              <path d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col items-center justify-center px-4 pb-6 text-center sm:px-6">
        <HeroTitleFrame>
          <div className="inline-flex items-center gap-2 rounded-full border border-border-strong/80 bg-surface/85 px-3.5 py-1 text-xs text-ink-muted shadow-sm backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
            <span>Client-side 3D model inspector</span>
          </div>

          <h1 className="mt-3.5 font-display text-4xl font-normal tracking-wider text-ink sm:text-5xl lg:text-6xl">
            Drop, spin, <span className="animate-inspect-shimmer">inspect.</span>
          </h1>

          <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-ink-muted sm:text-base">
            Inspect GLB, FBX, and OBJ models directly in your browser with material modes, quad
            &amp; n-gon topology, and live mesh statistics.
          </p>
        </HeroTitleFrame>

        <div className="mt-4 flex w-full max-w-md flex-col items-center justify-center gap-2.5 sm:w-auto sm:max-w-none sm:flex-row">
          <button
            type="button"
            onClick={onPickFiles}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-6 py-2.5 text-sm font-medium text-accent-ink shadow-lg shadow-accent/20 transition hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:w-auto"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path d="M12 16V4m0 0-4 4m4-4 4 4" />
              <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
            </svg>
            <span>Upload Your 3D Model</span>
          </button>

          <button
            type="button"
            onClick={() => void openSampleModel()}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface/85 px-6 py-2.5 text-sm font-medium text-ink backdrop-blur-sm transition hover:border-accent/50 hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:w-auto"
          >
            <span>Try Sample Model</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onPickFiles}
          className="group mt-5 flex w-full max-w-lg flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong bg-surface/75 px-5 py-4 text-center shadow-xl shadow-black/40 backdrop-blur-md transition hover:border-accent/70 hover:bg-surface/95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:py-5"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-border-strong bg-surface-raised text-accent transition group-hover:border-accent/50 group-hover:bg-accent/15">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z" />
              <path d="M12 12 4 7.5M12 12l8-4.5M12 12v9" />
            </svg>
          </div>
          <p className="mt-2 text-sm text-ink">
            Or drag and drop your 3D files anywhere on this page
          </p>
          <p className="mt-0.5 text-xs text-ink-subtle">
            .glb · .fbx · .obj + optional .mtl, .png, .jpg
          </p>
        </button>

        <section
          aria-label="Key capabilities"
          className="mt-6 grid w-full max-w-3xl grid-cols-3 gap-2 text-left sm:mt-7 sm:gap-3.5"
        >
          {HIGHLIGHTS.map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-border-subtle/90 bg-surface/75 px-3 py-2.5 backdrop-blur-md transition-all duration-200 ease-out hover:-translate-y-0.5 hover:scale-[1.04] hover:border-accent/55 hover:bg-surface hover:shadow-lg hover:shadow-accent/10 sm:px-4 sm:py-3.5"
            >
              <h2 className="font-display text-xs font-normal tracking-wider text-accent sm:text-sm">
                {item.title}
              </h2>
              <p className="mt-1 hidden text-xs leading-snug text-ink-muted sm:block">
                {item.description}
              </p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
