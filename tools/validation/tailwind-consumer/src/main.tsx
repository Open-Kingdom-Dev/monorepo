import React from 'react';
import { createRoot } from 'react-dom/client';
import {
  initializeColorMode,
  useColorMode,
} from '@open-kingdom/shared-frontend-ui-theme';
import {
  Button,
  Card,
  Input,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@open-kingdom/shared-frontend-ui-primitives';
import { NotificationToast } from '@open-kingdom/shared-frontend-ui-notifications';
import '../styles.css';

initializeColorMode();
function App() {
  const { mode, resolvedMode, setMode } = useColorMode();
  return (
    <Card>
      <p data-testid="mode" className="dark:opacity-90">
        {mode}/{resolvedMode}
      </p>
      {(['light', 'dark', 'system'] as const).map((value) => (
        <Button key={value} onClick={() => setMode(value)}>
          {value}
        </Button>
      ))}
      <Button data-testid="success" variant="success">
        Success button
      </Button>
      <Input aria-label="Name" placeholder="Name" />
      <Dialog>
        <DialogTrigger asChild>
          <Button>Open dialog</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>Shared dialog</DialogTitle>
          <DialogDescription>Animated content</DialogDescription>
        </DialogContent>
      </Dialog>
      {(['success', 'warning', 'error'] as const).map((type) => (
        <NotificationToast
          key={type}
          notification={{
            id: type,
            type,
            message: `${type} notification`,
            timestamp: 0,
          }}
          onDismissed={() => undefined}
          onRemoved={() => undefined}
        />
      ))}
    </Card>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
