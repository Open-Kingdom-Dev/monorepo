# @open-kingdom/shared-frontend-ui-theme

Semantic HSL tokens, Tailwind CSS 4 utilities, animations, and light/dark/system mode helpers.

## Install and configure

```bash
npm install @open-kingdom/shared-frontend-ui-theme tailwindcss@^4.3 tailwindcss-animate
npm install -D @tailwindcss/vite@^4.3
```

Add `tailwindcss()` from `@tailwindcss/vite` to your Vite plugins. For PostCSS apps, use `@tailwindcss/postcss` instead of the old `tailwindcss` PostCSS plugin. Tailwind 4 handles imports and prefixing itself.

In your app's main CSS (adjust `source()` to your app source directory):

```css
@import 'tailwindcss' source('./src');
@import '@open-kingdom/shared-frontend-ui-theme/styles.css';
```

The second import provides tokens, semantic color/radius utilities, class-based dark variants, accordion animations, and `tailwindcss-animate` utilities used by Radix popovers and dialogs. It also registers installed `@open-kingdom` frontend packages' `dist` files with `@source`, so their component classes survive production builds without copying package globs into every app. This covers shared frontend, shared feature, and CRM frontend packages under npm's scoped package layout.

For workspace packages resolved directly to TypeScript source, register their frontend source directories using `@source` in the application's stylesheet; see `apps/demo-scaffold/styles.css`. Custom package layouts or symlinked packages outside the npm scope may need an explicit `@source` to their actual location.

## Theme initialization

Call `initializeColorMode()` once before rendering the app. It applies the saved preference, follows OS changes in system mode, and synchronizes changes from other tabs. Its return value removes the listeners.

```tsx
import { initializeColorMode, useColorMode } from '@open-kingdom/shared-frontend-ui-theme';

initializeColorMode();

function ThemePicker() {
  const { mode, resolvedMode, setMode } = useColorMode();
  return (
    <select
      aria-label="Theme"
      value={mode}
      onChange={(event) => {
        const value = event.target.value;
        if (value === 'light' || value === 'dark' || value === 'system') setMode(value);
      }}
    >
      <option value="light">Light</option>
      <option value="dark">Dark</option>
      <option value="system">System ({resolvedMode})</option>
    </select>
  );
}
```

To avoid a flash before React runs, put this inline script in `<head>` before your stylesheet:

```html
<script>
  var mode;
  try {
    mode = localStorage.getItem('theme-mode');
  } catch (e) {}
  document.documentElement.classList.toggle('dark', mode === 'dark' || (mode !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches));
</script>
```

Missing or invalid stored preferences use system mode. Explicit light/dark choices persist across reloads; when storage is blocked they remain usable for the current session. SSR snapshots use system/light until hydration.

## Customize colors

Override variables after the imports. Existing token names and HSL triplet values remain supported:

```css
:root {
  --primary: 262 83% 58%;
  --primary-foreground: 0 0% 100%;
}
.dark {
  --primary: 262 70% 68%;
}
```

Semantic utilities such as `bg-primary`, `text-foreground`, `border-input`, and `bg-primary/50` use these variables at runtime.

## Migration from Tailwind 3

- Requires Tailwind CSS 4.3+; Tailwind 3 is no longer supported. See Tailwind's [upgrade guide](https://tailwindcss.com/docs/upgrade-guide) for browser requirements and utility changes.
- Replace the old `./tailwind.config.js` preset and `@tailwind` directives with the two CSS imports above. The JavaScript preset export has been removed.
- Remove the old Tailwind PostCSS plugin and autoprefixer configuration when using the Vite plugin. Keep other PostCSS plugins your app needs.
- Remove consumer `content` globs for these published packages; source registration is included in `styles.css` (related issue #218).
- The `./styles/tokens.css` export remains available for token-only uses: it contains only the CSS variables (no `@apply`), so it works without the theme's utilities. It doesn't register semantic utilities, base border/body styles, animations, or package sources; normal Tailwind consumers should import `./styles.css` instead.
- The default color preference is now `system`. `getColorMode()` and the hook's `mode` return the preference; use `getResolvedColorMode()` or `resolvedMode` for the effective light/dark appearance.
- `cn` uses tailwind-merge 3, matching Tailwind 4.

## API

| Export                 | Description                                                             |
| ---------------------- | ----------------------------------------------------------------------- |
| `cn`                   | Merge class names and resolve Tailwind conflicts                        |
| `ColorMode`            | `'light' \| 'dark' \| 'system'`                                         |
| `getColorMode`         | Read the saved preference, defaulting to system                         |
| `getResolvedColorMode` | Resolve the preference to light/dark                                    |
| `setColorMode`         | Persist and apply the preference, notify subscribers                    |
| `initializeColorMode`  | Apply the preference and listen for OS/storage changes; returns cleanup |
| `useColorMode`         | React hook returning `{ mode, resolvedMode, setMode }`                  |
