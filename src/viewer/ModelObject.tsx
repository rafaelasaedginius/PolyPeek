import { useEffect, useRef } from 'react';
import type { DisplayMode, ModelDocument } from '../core';
import { createDisplayModeController, type DisplayModeController } from './displayModes';

interface ModelObjectProps {
  document: ModelDocument;
  displayMode: DisplayMode;
}

export function ModelObject({ document, displayMode }: ModelObjectProps) {
  const controllerRef = useRef<DisplayModeController | null>(null);

  useEffect(() => {
    const controller = createDisplayModeController(document.object, document.originalFaces);
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, [document]);

  useEffect(() => {
    controllerRef.current?.apply(displayMode);
  }, [document, displayMode]);

  return <primitive object={document.object} />;
}
