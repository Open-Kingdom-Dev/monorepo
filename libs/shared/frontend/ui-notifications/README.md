# @open-kingdom/shared-frontend-ui-notifications

Primitive React UI notification component (`NotificationToast`) that renders a single notification entry with type-specific styling, an animated enter/exit transition, and a dismiss button. Used as the rendering layer by `@open-kingdom/shared-frontend-feature-notifications`.

---

## Exports

| Export              | Type                               | Description                                                                |
| ------------------- | ---------------------------------- | -------------------------------------------------------------------------- |
| `NotificationToast` | `React.FC<NotificationToastProps>` | Renders a single toast notification with type styling and dismiss behavior |

---

## Type Definitions

### `NotificationToastProps`

| Property       | Type                   | Required | Description                                                                     |
| -------------- | ---------------------- | -------- | ------------------------------------------------------------------------------- |
| `notification` | `NotificationEntry`    | Yes      | The notification entry to render (from `@open-kingdom/shared-poly-util-types`)  |
| `onDismissed`  | `(id: string) => void` | Yes      | Called immediately when the user clicks dismiss or auto-dismiss fires           |
| `onRemoved`    | `(id: string) => void` | Yes      | Called after the 300ms exit animation delay, signalling safe removal from state |

### `NotificationEntry` (from `@open-kingdom/shared-poly-util-types`)

| Property    | Type                                | Required | Description                              |
| ----------- | ----------------------------------- | -------- | ---------------------------------------- |
| `id`        | `string`                            | Yes      | Unique identifier                        |
| `message`   | `string`                            | Yes      | The notification text                    |
| `type`      | `'success' \| 'warning' \| 'error'` | Yes      | Controls icon and color styling          |
| `timestamp` | `number`                            | Yes      | Unix millisecond timestamp               |
| `dismissed` | `boolean`                           | No       | When `true`, triggers the exit animation |

---

## Usage

### Direct usage (without Redux)

```tsx
import { NotificationToast } from '@open-kingdom/shared-frontend-ui-notifications';
import type { NotificationEntry } from '@open-kingdom/shared-poly-util-types';

const notification: NotificationEntry = {
  id: '1',
  message: 'File uploaded successfully',
  type: 'success',
  timestamp: Date.now(),
};

function CustomNotificationContainer() {
  const handleDismissed = (id: string) => {
    // Called immediately on dismiss — update your state to mark dismissed
    console.log('Dismissed:', id);
  };

  const handleRemoved = (id: string) => {
    // Called after 300ms (exit animation) — remove from state
    console.log('Removed:', id);
  };

  return <NotificationToast notification={notification} onDismissed={handleDismissed} onRemoved={handleRemoved} />;
}
```

### In a positioned container (mirrors feature-notifications layout)

```tsx
import { NotificationToast } from '@open-kingdom/shared-frontend-ui-notifications';

function NotificationStack({ notifications, onDismiss, onRemove }) {
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-3 pointer-events-none">
      {notifications.map((n) => (
        <div key={n.id} className="pointer-events-auto">
          <NotificationToast notification={n} onDismissed={onDismiss} onRemoved={onRemove} />
        </div>
      ))}
    </div>
  );
}
```

---

## Component Behavior

- Animates in with a slide-right + fade-in transition on mount (10ms delay to trigger CSS transition)
- Animates out with slide-right + fade-out when `dismissed` is triggered (manually or by parent)
- Calls `onDismissed(id)` immediately when the dismiss button is clicked
- Calls `onRemoved(id)` after 300ms to allow exit animation to complete
- Width: `min-w-[320px] max-w-[480px] w-full`
- `role="alert"` and `aria-live="assertive"` for accessibility

## Type-Specific Styling

| Type        | Background          | Border                  | Icon               |
| ----------- | ------------------- | ----------------------- | ------------------ |
| `'success'` | `bg-success/10`     | `border-success/20`     | Checkmark SVG      |
| `'warning'` | `bg-warning/10`     | `border-warning/20`     | Triangle/alert SVG |
| `'error'`   | `bg-destructive/10` | `border-destructive/20` | Circle/X SVG       |

All color classes reference CSS variables from `@open-kingdom/shared-frontend-ui-theme`. Import the shared `ui-theme/styles.css` entry point so these classes are generated.

---

## Tailwind 4 setup

Use Tailwind CSS 4.3+ and import the shared theme in your application's main CSS:

```css
@import 'tailwindcss' source('./src');
@import '@open-kingdom/shared-frontend-ui-theme/styles.css';
```

The theme import registers installed frontend packages for class scanning and provides semantic tokens and animations. No Tailwind 3 preset or consumer package globs are needed. See the [theme setup and migration guide](../ui-theme/README.md) for build integration and light/dark/system initialization.

---

## Testing

```bash
nx test shared-frontend-ui-notifications
```
