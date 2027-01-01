import { useEffect, useState } from 'react';
import { useAppStore } from '../state';

const ONBOARDING_STORAGE_KEY = 'polypeek_viewport_tutorial_seen';

interface TutorialStep {
  title: string;
  gesture: string;
  description: string;
  icon: 'orbit' | 'pan' | 'zoom';
}

const TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    title: 'Orbit Camera',
    gesture: 'Left-Click + Drag',
    description: 'Rotate smoothly around your 3D model from any angle. On touch devices, drag with one finger.',
    icon: 'orbit',
  },
  {
    title: 'Pan Viewport',
    gesture: 'Right-Click + Drag',
    description: 'Shift the camera left, right, up, or down across the scene. On touch devices, drag with two fingers.',
    icon: 'pan',
  },
  {
    title: 'Zoom & Quick Views',
    gesture: 'Scroll Wheel',
    description: 'Scroll to zoom in and out, or click X, Y, Z on the top-right gizmo to snap to Front, Side, or Top views.',
    icon: 'zoom',
  },
];

function hasSeenTutorial(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function markTutorialSeen(): void {
  try {
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
  } catch {
    return;
  }
}

function StepIcon({ kind }: { kind: TutorialStep['icon'] }) {
  if (kind === 'orbit') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="M21 12a9 9 0 0 1-9 9m9-9a9 9 0 0 0-9-9m9 9H3m9 9a9 9 0 0 1-9-9m9 9c1.66 0 3-4.03 3-9s-1.34-9-3-9m0 18c-1.66 0-3-4.03-3-9s1.34-9 3-9" />
      </svg>
    );
  }

  if (kind === 'pan') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="M12 3v18M3 12h18" />
        <path d="m9 6 3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5M11 8v6M8 11h6" />
    </svg>
  );
}

export function ViewportOnboarding() {
  const document = useAppStore((state) => state.document);
  const status = useAppStore((state) => state.status);

  const [isVisible, setIsVisible] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (document && status === 'ready' && !hasSeenTutorial()) {
      setStepIndex(0);
      setIsVisible(true);
    }
  }, [document, status]);

  useEffect(() => {
    if (!isVisible) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        markTutorialSeen();
        setIsVisible(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isVisible]);

  if (!isVisible) {
    return null;
  }

  const currentStep = TUTORIAL_STEPS[stepIndex]!;
  const isLastStep = stepIndex === TUTORIAL_STEPS.length - 1;

  const handleClose = () => {
    markTutorialSeen();
    setIsVisible(false);
  };

  const handleNext = () => {
    if (isLastStep) {
      handleClose();
    } else {
      setStepIndex((prev) => prev + 1);
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Viewport navigation tutorial"
      className="pointer-events-auto absolute right-4 bottom-20 z-30 w-80 max-w-[calc(100%-2rem)] rounded-2xl border border-accent/40 bg-surface/95 p-4 shadow-2xl backdrop-blur-md sm:right-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-accent/35 bg-accent/15 text-accent">
            <StepIcon kind={currentStep.icon} />
          </div>
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-accent">
              Viewport Tip {stepIndex + 1} / {TUTORIAL_STEPS.length}
            </p>
            <h3 className="text-sm font-semibold text-ink">{currentStep.title}</h3>
          </div>
        </div>

        <button
          type="button"
          onClick={handleClose}
          aria-label="Close tutorial"
          className="rounded-lg p-1 text-ink-muted transition hover:bg-surface-raised hover:text-ink"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="mt-3 rounded-lg border border-border-subtle bg-canvas/70 px-2.5 py-1.5 font-mono text-xs font-medium text-accent-hover">
        {currentStep.gesture}
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-ink-muted">{currentStep.description}</p>

      <div className="mt-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {TUTORIAL_STEPS.map((step, index) => (
            <span
              key={step.title}
              className={`h-1.5 rounded-full transition-all ${
                index === stepIndex ? 'w-5 bg-accent' : 'w-1.5 bg-border-strong'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg px-2.5 py-1.5 text-xs text-ink-muted transition hover:bg-surface-raised hover:text-ink"
          >
            Skip
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-ink transition hover:bg-accent-hover"
          >
            {isLastStep ? 'Got it' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
