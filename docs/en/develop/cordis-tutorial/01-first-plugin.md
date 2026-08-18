---
title: Your First Plugin — Mobile UI
description: Build your first Cordis plugin for DeepSeek Harness — a mobile-responsive UI plugin with viewport detection, touch-friendly CSS, and a bottom navigation bar.
outline: deep
---

# Your First Plugin: Building a Mobile UI Plugin

**Reference implementation**: [github.com/Perederey/dsh-mobile-ui](https://github.com/Perederey/dsh-mobile-ui)

This tutorial walks you through creating your first **Cordis plugin** for DeepSeek Harness (DSH). You'll build a `dsh-mobile-ui` plugin that makes the DSH Web GUI responsive on mobile devices — adding viewport detection, touch-friendly CSS, and a bottom navigation bar.

By the end, you'll understand:

- The difference between **Host** and **Client** plugins
- The Cordis plugin structure: `package.json`, `inject`, and `apply()`
- How to register a **Service** and fire **Events**
- How to inject **CSS** and register **Slot UI** on the client side

## Prerequisites

- A running DSH instance (v0.1.0-rc.7 or later)
- The DSH Web GUI open in your browser
- Basic familiarity with JavaScript and React

## Understanding the Two Platforms

DSH plugins run in **two separate JavaScript runtimes**:

| Platform | Runs on | Purpose |
|----------|---------|---------|
| **Host** | The DSH Node.js server | Filesystem, commands, networking, dynamic Tool registration |
| **Client** | The user's browser | UI, layout, theme, viewport, keyboard/mouse/gesture input |

A single plugin package can ship code for **both** platforms. You put shared type definitions in `src/index.ts`, the host half in the default export of `package.json`'s `"main"`, and the browser half in the `"./client"` export.

For the mobile-ui plugin, the host half is tiny — it only logs a startup message. The real work is on the **Client**.

## Package Structure

Create a new directory and these files:

```
dsh-mobile-ui/
├── package.json
└── src/
    ├── index.ts          # Host-side entry
    ├── invariant.ts      # Type-level guards (optional)
    └── client/
        └── index.ts      # Client-side plugin (the main code)
```

### package.json

```json
{
  "name": "@deepseek-ai/dsh-mobile-ui",
  "description": "Mobile-UI responsive layout plugin for DSH Web GUI",
  "version": "0.1.0-rc.1",
  "type": "module",
  "main": "lib/index.js",
  "exports": {
    ".": { "types": "./lib/types/index.d.ts", "default": "./lib/index.js" },
    "./client": { "types": "./lib/types/client/index.d.ts", "default": "./lib/client.js" },
    "./invariant": { "types": "./lib/types/invariant.d.ts", "default": "./lib/invariant.js" }
  },
  "dsh": {
    "client": {
      "inject": [
        "@deepseek-ai/dsh-client-runtime",
        "@deepseek-ai/dsh-client-ui-layout",
        "@deepseek-ai/dsh-client-ui-conversation",
        "@deepseek-ai/dsh-client-ui-sidebar",
        "@deepseek-ai/dsh-client-ui-slots",
        "@deepseek-ai/dsh-client-locale"
      ],
      "platform": "web"
    }
  },
  "peerDependencies": {
    "react": "^18.2.0",
    "@deepseek-ai/cordis": "^4.0.1",
    "@deepseek-ai/dsh-client-runtime": "^0.1.0-rc.7",
    "@deepseek-ai/dsh-client-ui-slots": "^0.1.0-rc.7"
  }
}
```

The `"dsh.client"` block tells the DSH client runtime:

- **`"inject"`**: which client packages must be loaded **before** this plugin (these provide the runtime, slot system, locales, and layout services).
- **`"platform": "web"`**: this plugin targets the browser (as opposed to Electron or other webviews).

## The Host-Side Plugin

Create `src/index.ts`:

```typescript
import { Context } from '@deepseek-ai/cordis'

export const name = 'dsh-mobile-ui'
export const inject = ['loader']

export function apply(ctx: Context) {
  ctx.logger.info('dsh-mobile-ui host plugin loaded')
}

export default { name, inject, apply }
```

Every Cordis plugin exports:

- **`name`**: A human-readable identifier.
- **`inject`** (optional): Services this plugin depends on. The `'loader'` service is always available in the DSH host.
- **`apply(ctx)`**: The function that Cordis calls to activate the plugin. It receives a `Context` object (`ctx`) which gives access to Services, Events, and lifecycle management.

> **Why `export default { ... }`?** Cordis resolves the default export of your module when loading it as a plugin. The named exports are for type-level consumption.

## The Client-Side Plugin

Now the interesting part — the browser code that makes the GUI mobile-friendly. Open `src/client/index.ts` and follow along.

### Viewport Types

First, define the viewport classification constants and data types:

```typescript
import { Context, Service } from '@deepseek-ai/cordis'

export const BREAKPOINTS = {
  compact: 480,
  mobile: 768,
  tablet: 1024,
} as const

export interface ViewportState {
  width: number
  height: number
  touch: boolean
  size: 'compact' | 'mobile' | 'tablet' | 'desktop'
  sidebarCollapsed: boolean
  showBottomNav: boolean
}
```

### Declare Custom Events and Services

Cordis uses **TypeScript declaration merging** to type custom Services and Events:

```typescript
declare module '@deepseek-ai/cordis' {
  interface Context {
    mobileViewport: MobileViewportService
  }
  interface Events {
    'mobile-viewport/change'(state: ViewportState): void
  }
}
```

- The `Context` interface merge makes `ctx.mobileViewport` available to other plugins that declare `inject: ['mobileViewport']` — but you must also use `ctx.reflect.provide()` at runtime to register it.
- The `Events` interface merge makes `ctx.emit('mobile-viewport/change', state)` and `ctx.on('mobile-viewport/change', handler)` type-safe.

### Implement the Viewport Service

A **Service** in Cordis is an injectable singleton that lives for the lifetime of the plugin:

```typescript
export class MobileViewportService extends Service {
  static inject = ['timer']

  state: ViewportState

  constructor(ctx: Context, config = {}) {
    super(ctx, 'mobileViewport')

    const touch = navigator.maxTouchPoints > 0
    this.state = Object.freeze(this.#classify(
      config.initialWidth ?? 1200, 800, touch,
    ))

    if (typeof window !== 'undefined') {
      const onResize = () => {
        const w = window.innerWidth
        if (w === this.state.width) return
        this.state = Object.freeze(this.#classify(
          w, window.innerHeight, touch,
        ))
        ctx.emit('mobile-viewport/change', this.state)
      }
      window.addEventListener('resize', onResize)
      ctx.effect(() => () => window.removeEventListener('resize', onResize))
    }
  }

  #classify(width: number, height: number, touch: boolean): ViewportState {
    const compact = width <= BREAKPOINTS.compact
    const mobile = width <= BREAKPOINTS.mobile
    const tablet = width <= BREAKPOINTS.tablet
    return {
      width, height, touch,
      size: compact ? 'compact' : mobile ? 'mobile' : tablet ? 'tablet' : 'desktop',
      sidebarCollapsed: mobile,
      showBottomNav: mobile || (tablet && touch),
    }
  }
}
```

Key Cordis APIs used:

| API | What it does |
|-----|--------------|
| `extends Service` | Makes this class injectable by other plugins. |
| `super(ctx, 'mobileViewport')` | Registers the service under the name `mobileViewport`. |
| `ctx.effect(disposer)` | Tells Cordis to call `disposer()` when the plugin is stopped or updated. |
| `ctx.emit(...)` | Fires a parallel Event to all registered listeners. |
| `Object.freeze(...)` | The returned state is immutable so subscribers can rely on referential equality. |

### Inject Mobile CSS

On compact screens we need to override some product styles. We inject a `<style>` element into the document head:

```typescript
const MOBILE_CSS = `
[data-dsh-mobile] button,
[data-dsh-mobile] a,
[data-dsh-mobile] [role="button"] {
  min-height: 44px !important;
  min-width: 44px !important;
}
[data-dsh-mobile] ._sidebar-rail,
[data-dsh-mobile] .sidebar-rail {
  display: none !important;
}
`
```

Then in `apply()`, inject it:

```typescript
const tagId = '@deepseek-ai/dsh-mobile-ui/mobile.css'
if (!document.querySelector(`style[data-plugin-css="${tagId}"]`)) {
  const tag = document.createElement('style')
  tag.dataset.pluginCss = tagId
  tag.textContent = MOBILE_CSS
  document.head.appendChild(tag)
}
```

The `data-dsh-mobile` attribute on `<html>` acts as a scoping hook. Toggle it with:

```typescript
const setAttr = (state: ViewportState) => {
  document.documentElement.toggleAttribute('data-dsh-mobile',
    state.size === 'compact' || state.size === 'mobile')
}
setAttr(service.state)
ctx.on('mobile-viewport/change', setAttr)
```

### Register a Bottom Navigation Slot

The **Slot system** is how client plugins contribute UI elements to predefined locations in the page. Each Slot has a `name` (the location) and a `key` (which occupant fills it).

We register a bottom nav bar in the `shell.overlay` slot, which renders on top of the main frame:

```typescript
slots.inject('shell.overlay', () => {
  const dispose = slots.register(
    { name: 'shell.overlay', key: 'mobile-bottom-nav' },
    function BottomNav() {
      const [state, setState] = React.useState(service.state)
      React.useEffect(() => {
        ctx.on('mobile-viewport/change', (s) => setState(s))
      }, [])

      if (!state.showBottomNav) return null

      return React.createElement('div', {
        style: {
          position: 'fixed', bottom: 0, left: 0, right: 0,
          height: 56, display: 'flex',
          background: 'var(--dsw-alias-bg-primary)',
          zIndex: 1000,
        },
      },
        React.createElement('button', { style: { flex: 1, minHeight: 44 } }, '💬 Chat'),
        React.createElement('button', { style: { flex: 1, minHeight: 44 } }, '📋 Sidebar'),
      )
    },
  )
  return () => { dispose() }
})
```

Two important points:

1. **`slots.inject(target, callback)`**: Registers the callback to run once the `shell.overlay` Slot is declared by the layout plugin. This avoids a race condition.
2. **`slots.register({ name, key }, Component)`**: Places our component in that Slot. The component uses `React.createElement()` — Cordis client plugins cannot use JSX directly.

### The apply() Entry Point

Pull it all together:

```typescript
export const inject = ['slots', 'locale', 'timer']

export function apply(ctx: Context) {
  // 1. Register the viewport service
  const service = new MobileViewportService(ctx)
  ctx.reflect.provide('mobileViewport', service)

  // 2. Register i18n dictionaries
  ctx.effect(() => ctx.locale.register('mobile-ui', {
    zh: { 'nav.chat': '对话', 'nav.settings': '设置' },
    en: { 'nav.chat': 'Chat', 'nav.settings': 'Settings' },
  }))

  // 3. Inject CSS
  // 4. Toggle data-dsh-mobile attribute
  // 5. Register bottom nav slot
}
```

The `inject` array declares hard dependencies. Cordis will wait until all of them are available before calling `apply()`.

## Build and Run

### Build

If you're using the DSH monorepo build system, run `tsdown` to compile the client bundle:

```bash
pnpm run build
```

Otherwise, create `lib/client.js` directly in the `window.__ModuleLoader__.load()` format.

### Install as a Profile Plugin

```bash
# Add the plugin to your profile's dependencies
dsh plugin --profile web add git+https://github.com/Perederey/dsh-mobile-ui.git

# Restart DSH
dsh web
```

When DSH starts, the host-side `apply()` is called and logs a message. In the browser, the client bundle loads, registers the viewport service, injects CSS, and — if you resize the window below 768 px — the bottom nav bar appears.

### Verify It Works

1. Open the DSH Web GUI in Chrome DevTools' device mode (Ctrl+Shift+M).
2. Select a phone preset (e.g., iPhone 14, 390×844 px).
3. You should see:
   - The bottom navigation bar with icon+label buttons.
   - Larger touch targets on buttons.
   - The conversation area becomes full-width.
   - The sidebar rail is hidden.

4. In the browser console, type `dsh.get('mobileViewport').state`:

```json
{ "width": 390, "height": 844, "touch": true, "size": "compact", "sidebarCollapsed": true, "showBottomNav": true }
```

## Extending the Plugin

Here are ideas to extend your mobile-ui plugin:

| Feature | What to use |
|---------|-------------|
| Pull-to-refresh gesture | `ctx.get('slots')` + `conversation.chat` slot props |
| Persist sidebar preference per device | `ctx.get('storage')` host-side Remote |
| Add a "scroll to bottom" FAB on mobile | `shell.overlay` slot with a different key |
| Change theme when device is in dark mode | `ctx.get('theme')` `setToken()` API |

Share your plugin:

```bash
dsh plugin --profile web add git+https://github.com/your-scope/dsh-mobile-ui.git
```

## Key Cordis API Reference

| API | Purpose |
|-----|---------|
| `ctx.on(event, handler)` | Subscribe to a parallel/waterfall Event |
| `ctx.emit(event, payload)` | Fire an event to all subscribers |
| `ctx.effect(disposer)` | Register a cleanup function for plugin teardown |
| `ctx.get(name)` | Retrieve an optional Service (returns `undefined` if absent) |
| `ctx.reflect.provide(name, instance)` | Make a Service available for injection |
| `slots.inject(name, factory)` | Wait for a Slot to be declared, then run `factory` |
| `slots.register({ name, key }, Component)` | Place a React component in that Slot |
| `ctx.locale.register(ns, dict)` | Add i18n translations |
| `class extends Service` | Create an injectable Service |

## Troubleshooting

| Symptom | Likely cause |
|---------|--------------|
| Bottom nav never appears | The viewport width is ≥ 768 px; resize or use DevTools device mode. |
| `ctx.slots` is undefined | `inject` array doesn't include `'slots'`, or slots service failed to load. |
| CSS not applied | Check that no prior `style[data-plugin-css]` tag exists; clear cache and reload. |
| Host plugin doesn't log | Package not in `dsh.profile.bundles`; re-run `dsh plugin add`. |

## Complete Source

The full source code for this tutorial plugin:

- **Plugin directory**: `plugins/dsh-mobile-ui` in the [deepseek-harness](https://github.com/deepseek-ai/deepseek-harness) repo
- **Client source**: `src/client/index.ts`
- **Built bundle**: `lib/client.js`

---

You've built your first Cordis plugin for DeepSeek Harness. You learned how to write client-side plugins, register services, inject CSS, and contribute UI through the Slot system. The same patterns apply to any plugin — whether it's a settings panel, a tool card, or a full sidebar replacement.