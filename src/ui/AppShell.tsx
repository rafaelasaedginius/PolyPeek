import { useEffect, useRef, type ChangeEvent, type ReactNode } from 'react';
import { useAppStore } from '../state';
import { DropZone } from './DropZone';
import { FILE_INPUT_ACCEPT } from './fileAccept';
import { Header } from './Header';
import { HomePage } from './HomePage';
import { LeftToolRail } from './LeftToolRail';
import { SidePanel } from './SidePanel';
import { StatusBanners } from './StatusBanners';
import { Toolbar } from './Toolbar';
import { TransformHudBadge } from './TransformHudBadge';
import { useTransformShortcuts } from './useTransformShortcuts';
import { ViewportOnboarding } from './ViewportOnboarding';

interface AppShellProps {
  viewportSlot?: ReactNode;
}

export function AppShell({ viewportSlot }: AppShellProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeView = useAppStore((state) => state.activeView);
  const openFiles = useAppStore((state) => state.openFiles);
  const setPanelOpen = useAppStore((state) => state.setPanelOpen);

  useTransformShortcuts();

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches) {
      setPanelOpen(false);
    }
  }, [setPanelOpen]);

  const handlePickFiles = () => {
    fileInputRef.current?.click();
  };

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = event.target.files ? Array.from(event.target.files) : [];
    event.target.value = '';
    if (selectedFiles.length > 0) {
      void openFiles(selectedFiles);
    }
  };

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-canvas text-ink">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={FILE_INPUT_ACCEPT}
        onChange={handleFileInputChange}
        className="hidden"
        aria-label="Choose 3D model files"
      />

      {activeView === 'home' ? (
        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          <DropZone onPickFiles={handlePickFiles} showEmptyCard={false}>
            <HomePage onPickFiles={handlePickFiles} />
          </DropZone>
          <StatusBanners />
        </div>
      ) : (
        <>
          <Header onPickFiles={handlePickFiles} />

          <div className="relative flex min-h-0 flex-1 overflow-hidden">
            <main className="relative flex min-w-0 flex-1 overflow-hidden">
              <DropZone onPickFiles={handlePickFiles}>{viewportSlot}</DropZone>
              <LeftToolRail />
              <TransformHudBadge />
              <StatusBanners />
              <ViewportOnboarding />
              <Toolbar />
            </main>

            <SidePanel />
          </div>
        </>
      )}
    </div>
  );
}
