# Your First Cordis Plugin: Building a Mobile UI Plugin

**Repo**: [github.com/Perederey/dsh-mobile-ui](https://github.com/Perederey/dsh-mobile-ui)

This tutorial walks you through creating your first **Cordis plugin** for DeepSeek Harness (DSH). You'll build a `dsh-mobile-ui` plugin that makes the DSH Web GUI responsive on mobile devices — adding viewport detection, touch-friendly CSS, and a bottom navigation bar.

By the end, you'll understand:

- The difference between **Host** and **Client** plugins
- The Cordis plugin structure: `package.json`, `inject`, and `apply()`
- How to register a **Service** and fire **Events**
- How to inject **CSS** and register **Slot UI** on the client side

---

## Prerequisites

- A running DSH instance (v0.1.0-rc.7 or later)
- The [DSH Web GUI](http://127.0.0.1:3080) open in your browser
- Basic familiarity with JavaScript and React

---

## Step 1: Understanding the Two Platforms

DSH plugins run in **two separate JavaScript runtimes**:

| Platform | Runs on | Purpose |
| -------- | ------- | ------- |
| **Host** | The DSH Node.js server | Filesystem, commands, networking, dynamic Tool registration |
| **Client** | The user's browser | UI, layout, theme, viewport, keyboard/mouse/gesture input |

A single plugin package can ship code for **both** platforms. You put shared type definitions in `src/index.ts`, the host half in the default export of `package.json`'s `"main"`, and the browser half in the `"./client"` export.

For the mobile-ui plugin, the host half is tiny — it only logs a startup message. The real work is on the **Client**.

---

## Step 2: Package Structure

Create a new directory and these files:

```
dsh-mobile-ui/
├── package.json
└── src/
    ├── index.ts          # Host-side entry
    ├── invariant.ts      # Type-level guards
    └── client/
        └── index.ts      # Client-side plugin (the main code)
```

### `package.json`

```json
{
  "name": "@deepseek-ai/dsh-mobile-ui",
  "description": "Mobile-UI responsive layout plugin for DSH Web GUI",
  "version": "0.1.0-rc.1",
  "type": "module",
  "main": "lib/index.js",
  "exports": {
    ".": {
      "types": "./lib/types/index.d.ts",
      "default": "./lib/index.js"
    },
    "./client": {
      "types": "./lib/types/client/index.d.ts",
      "default": "./lib/client.js"
    },
    "./invariant": {
      "types": "./lib/types/invariant.d.ts",
      "default": "./lib/invariant.js"
    }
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

- `"inject"`: which client packages must be loaded **before** this plugin (these provide the runtime, slot system, locales, and layout services).
- `"platform": "web"`: this plugin targets the browser (as opposed to Electron or other webviews).

---

## Step 3: The Host-Side Plugin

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

---

## Step 4: The Client-Side Plugin — Viewport Service

Now the interesting part. Create `src/client/index.ts`. We'll build it piece by piece.

### 4.1 Viewport Types

First, define the viewport classification:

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

### 4.2 Declare Custom Events and Services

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

### 4.3 Implement the Viewport Service

A **Service** in Cordis is an object that lives for the lifetime of the plugin and can be injected by other plugins:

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

Key APIs used:

| API | What it does |
| --- | ------------ |
| `extends Service` | Makes this class injectable by Cordis. |
| `super(ctx, 'mobileViewport')` | Registers the service under the name `mobileViewport`. |
| `ctx.effect(disposer)` | Tells Cordis to call `disposer()` when the plugin is stopped or updated. |
| `ctx.emit(...)` | Fires a parallel Event to all registered listeners. |
| `Object.freeze(...)` | The returned state is immutable so that subscribers can rely on referential equality for change detection. |

### 4.4 Inject Mobile CSS

On compact screens we need to override some product styles. We inject a `<style>` element into the document head:

```typescript
const MOBILE_CSS = `
[data-dsh-mobile] button,
[data-dsh-mobile] a,
[data-dsh-mobile] [role="button"] {
  min-height: 44px !important;
  min-width: 44px !important;
}
/* ... more styles ... */
`
```

And in `apply()`:

```typescript
const tagId = '@deepseek-ai/dsh-mobile-ui/mobile.css'
if (!document.querySelector(`style[data-plugin-css="${tagId}"]`)) {
  const tag = document.createElement('style')
  tag.dataset.pluginCss = tagId
  tag.textContent = MOBILE_CSS
  document.head.appendChild(tag)
}

const setAttr = (state: ViewportState) => {
  document.documentElement.toggleAttribute('data-dsh-mobile',
    state.size === 'compact' || state.size === 'mobile')
}
setAttr(service.state)
ctx.on('mobile-viewport/change', setAttr)
```

The `data-dsh-mobile` attribute on `<html>` acts as a scoping hook: all CSS rules are prefixed with `[data-dsh-mobile]` so they only apply when the viewport is narrow.

### 4.5 Register a Bottom Navigation Slot

The **Slot system** is how client plugins contribute UI elements to pre-defined locations in the page. Each Slot has a `name` (the location) and a `key` (which occupant fills it).

We register a bottom nav bar in the `shell.overlay` slot, which renders on top of the main frame:

```typescript
slots.inject('shell.overlay', () => {
  const dispose = slots.register(
    { name: 'shell.overlay', key: 'mobile-bottom-nav' },
    function BottomNav() {
      // React component: renders four nav buttons
      // Only visible when state.showBottomNav is true
      return React.createElement('div', { style: { /* ... */ } },
        React.createElement('button', { onClick: /* ... */ }, '💬 Chat'),
        React.createElement('button', { onClick: /* ... */ }, '📋 Sidebar'),
        // ...
      )
    },
  )
  return () => { dispose() }
})
```

Two important points:

1. **`slots.inject(target, callback)`**: Registers the callback to run once the `shell.overlay` Slot is declared by the layout plugin. This avoids a race condition where our plugin loads before the layout.
2. **`slots.register({ name, key }, Component)`**: Places our component in that Slot. The second argument is a React component (not JSX — Cordis client plugins cannot use JSX directly).

### 4.6 The `apply()` Entry Point

Pull it all together:

```typescript
export const inject = ['slots', 'theme', 'locale', 'timer']

export function apply(ctx: Context) {
  // 1. Register the viewport service
  ctx.reflect.provide('mobileViewport', new MobileViewportService(ctx))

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

The `inject` array declares hard dependencies. Cordis will wait until all of them are available before calling `apply()`. If any are missing, the plugin enters a **waiting** state and retries automatically.

---

## Step 5: Build and Run

### 5.1 Install as a Profile Plugin

From your DSH project root:

```bash
# Add the plugin to your profile's dependencies
dsh plugin --profile web add git+https://github.com/Perederey/dsh-mobile-ui.git

# Restart DSH
dsh web
```

When DSH starts, the host-side `apply()` is called and logs a message. In the browser, the client bundle loads, registers the viewport service, injects CSS, and — if you resize the window below 768 px — the bottom nav bar appears.

### 5.2 Verify It Works

1. Open the DSH Web GUI in Chrome DevTools' device mode (Ctrl+Shift+M).
2. Select a phone preset (e.g., iPhone 14, 390×844 px).
3. You should see:
   - The bottom navigation bar with four icon+label buttons.
   - Larger touch targets on buttons.
   - The conversation area becomes full-width.
   - The sidebar rail is hidden.

4. In the browser console, type:

   ```js
   dsh.get('mobileViewport').state
   ```

   You should see something like:

   ```json
   { "width": 390, "height": 844, "touch": true, "size": "compact", "sidebarCollapsed": true, "showBottomNav": true }
   ```

---

## Step 6: Next Steps

Your mobile-ui plugin is up and running. Here are ideas to extend it:

| Feature | What to use |
| ------- | ----------- |
| Add a pull-to-refresh gesture | `ctx.get('slots')` + `conversation.chat` slot props |
| Persist sidebar preference per device | `ctx.get('storage')` host-side Remote |
| Register a Tool that adapts markdown for mobile | `harness` Builtin + `ctx.get('tool')` |
| Add a "scroll to bottom" FAB on mobile | `shell.overlay` slot with a different key |
| Change the theme when the device is in dark mode | `ctx.get('theme')` `setToken()` API |

To share your plugin with the community, publish it to npm and tell users to run:

```bash
dsh plugin add @your-scope/dsh-mobile-ui
```

---

## Reference: Key Cordis APIs Used

| API | Purpose |
| --- | ------- |
| `ctx.on(event, handler)` | Subscribe to a parallel/waterfall Event |
| `ctx.emit(event, payload)` | Fire an event to all subscribers |
| `ctx.effect(disposer)` | Register a cleanup function for plugin teardown |
| `ctx.get(name)` | Retrieve an optional Service (returns `undefined` if absent) |
| `ctx.reflect.provide(name, instance)` | Make a Service available for injection |
| `slots.inject(name, factory)` | Wait for a Slot to be declared, then run `factory` |
| `slots.register({ name, key }, Component)` | Place a React component in that Slot |
| `ctx.locale.register(ns, dict)` | Add i18n translations |
| `class extends Service` | Create an injectable Service |

---

## Troubleshooting

| Symptom | Likely cause |
| ------- | ------------ |
| Bottom nav never appears | The viewport width is ≥ 768 px; resize or use DevTools device mode. |
| `ctx.slots` is undefined | `inject` array doesn't include `'slots'`, or the `slots` service failed to load. |
| CSS not applied | Check that `document.querySelector` found no prior `style[data-plugin-css]` tag; clear the cache and reload. |
| `ctx.locale` undefined | The `locale` service is missing from `inject`. |
| Host plugin doesn't log | The package isn't listed in `dsh.profile.bundles`; re-run `dsh plugin add` and check `dsh.yml`. |

---

This mobile-ui plugin is your first Cordis plugin for DeepSeek Harness. You've learned how to write client-side plugins, register services, inject CSS, and contribute UI through the Slot system. The same patterns apply to any plugin — whether it's a settings panel, a tool card, or a full sidebar replacement.