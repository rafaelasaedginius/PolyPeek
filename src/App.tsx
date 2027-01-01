import { AppShell } from './ui';
import { ViewerCanvas } from './viewer';

export function App() {
  return <AppShell viewportSlot={<ViewerCanvas />} />;
}
