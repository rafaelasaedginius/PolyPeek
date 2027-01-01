import { useEffect } from 'react';
import { resolveTransformShortcut } from '../core';
import { useAppStore } from '../state';

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName;
  if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
    return true;
  }
  return target.isContentEditable;
}

export function useTransformShortcuts(): void {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableElement(event.target)) {
        return;
      }

      const state = useAppStore.getState();
      if (state.activeView !== 'viewer' || !state.document) {
        return;
      }

      const isModifier = event.ctrlKey || event.metaKey;
      if (isModifier && !event.altKey) {
        const lower = event.key.toLowerCase();
        if (lower === 'z' && !event.shiftKey) {
          event.preventDefault();
          state.undoTransform();
          return;
        }
        if ((lower === 'z' && event.shiftKey) || lower === 'y') {
          event.preventDefault();
          state.redoTransform();
          return;
        }
        return;
      }

      if (event.altKey) {
        return;
      }

      const action = resolveTransformShortcut(
        event.key,
        state.transformMode,
        state.transformAxisLock,
        state.isModalTransform,
      );
      if (!action) {
        return;
      }

      event.preventDefault();

      if (action.type === 'start-modal') {
        state.startModalTransform(action.mode);
      } else if (action.type === 'set-axis') {
        state.setTransformAxisLock(action.axisLock);
      } else if (action.type === 'confirm-modal') {
        state.confirmModalTransform();
      } else if (action.type === 'cancel') {
        state.cancelModalTransform();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
}
