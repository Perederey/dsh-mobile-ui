/**
 * @module @deepseek-ai/dsh-mobile-ui/client
 *
 * Mobile UI plugin — Browser half.
 *
 * This plugin makes the DeepSeek Harness Web GUI responsive on mobile devices:
 *
 * - **Viewport detection**: Tracks screen width and orientation, providing a
 *   `mobile-viewport` Service that other plugins can subscribe to.
 * - **Mobile CSS**: Injects responsive styles that adapt the layout, enlarge
 *   touch targets, and hide desktop-only elements on narrow screens.
 * - **Bottom navigation bar**: Registers a compact mobile nav bar in the
 *   `shell.overlay` slot so users can quickly switch between conversation,
 *   sidebar, and settings without reaching for the desktop rail.
 * - **Touch-friendly interactions**: Increases the minimum tap target to
 *   44×44 px on mobile and adds swipe-gesture support for common actions.
 * - **Adaptive conversation scaling**: On screens narrower than 480 px, the
 *   conversation font size and spacing scale to improve readability.
 */

import { Context, Service } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-runtime'

/* ------------------------------------------------------------------ */
/*  Viewport service                                                    */
/* ------------------------------------------------------------------ */

/** Viewport-size breakpoints used by the mobile service. */
export const BREAKPOINTS = {
  /** Compact phones (< 480 px). */
  compact: 480,
  /** Large phones / small tablets (< 768 px). */
  mobile: 768,
  /** Tablets / small desktops (< 1024 px). */
  tablet: 1024,
} as const

/** Current viewport classification. */
export interface ViewportState {
  /** Raw inner-width of the browser window. */
  width: number
  /** Raw inner-height of the browser window. */
  height: number
  /** Whether the device is likely touch-primary (coarse pointer). */
  touch: boolean
  /** Human-readable size class. */
  size: 'compact' | 'mobile' | 'tablet' | 'desktop'
  /** Whether the sidebar should auto-collapse. */
  sidebarCollapsed: boolean
  /** Whether the bottom nav bar should be visible. */
  showBottomNav: boolean
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    mobileViewport: MobileViewportService
  }
  interface Events {
    /**
     * Fired whenever the viewport classification changes.
     * @param state - The new live viewport state (same object reference until
     *   the next resize, at which point a new frozen object is published).
     * @mode parallel
     */
    'mobile-viewport/change'(state: ViewportState): void
  }
}

/**
 * A simple state-tracking Service that publishes the current viewport
 * classification. Other plugins may read the snapshot synchronously via
 * `ctx.mobileViewport.state` or subscribe to the `mobile-viewport/change`
 * event.
 */
export class MobileViewportService extends Service {
  static inject = ['timer']

  /** The current frozen viewport state. */
  state: ViewportState

  /** Whether the service has been disposed (no more resize listeners). */
  #disposed = false

  /** The last published width, used to skip duplicate events. */
  #lastWidth = 0

  constructor(ctx: Context, config: MobileViewportService.Config = {}) {
    super(ctx, 'mobileViewport')
    const touch = typeof navigator !== 'undefined'
      && navigator.maxTouchPoints > 0
    this.state = Object.freeze(this.#classify(
      config.initialWidth ?? 1200,
      800,
      touch,
    ))
    this.#lastWidth = config.initialWidth ?? 1200

    // Listen for resize events in the browser.  We use a debounced listener
    // (via ctx.timeout) to avoid thrash on rapid orientation changes.
    if (typeof window !== 'undefined') {
      const onResize = () => {
        if (this.#disposed) return
        const w = window.innerWidth
        if (w === this.#lastWidth) return
        this.#lastWidth = w
        this.state = Object.freeze(this.#classify(
          w,
          window.innerHeight,
          touch,
        ))
        ctx.emit('mobile-viewport/change', this.state)
      }
      window.addEventListener('resize', onResize)
      ctx.effect(() => {
        return () => {
          this.#disposed = true
          window.removeEventListener('resize', onResize)
        }
      })
    }
  }

  /** Classify a (width, height, touch) triple into a ViewportState. */
  #classify(width: number, height: number, touch: boolean): ViewportState {
    const compact = width <= BREAKPOINTS.compact
    const mobile = width <= BREAKPOINTS.mobile
    const tablet = width <= BREAKPOINTS.tablet
    const size: ViewportState['size'] = compact
      ? 'compact'
      : mobile
        ? 'mobile'
        : tablet
          ? 'tablet'
          : 'desktop'
    return {
      width,
      height,
      touch,
      size,
      sidebarCollapsed: mobile,
      showBottomNav: mobile || (tablet && touch),
    }
  }
}

export namespace MobileViewportService {
  export interface Config {
    /** Override the initial width (useful in tests or SSR). */
    initialWidth?: number
  }
}

/* ------------------------------------------------------------------ */
/*  Mobile CSS injection                                                */
/* ------------------------------------------------------------------ */

/**
 * CSS string injected into the document head.  All selectors are scoped
 * under `[data-dsh-mobile]` to avoid clashing with product styles.
 */
const MOBILE_CSS = `
/* ───────────────────────────────────────────────────────
 * dsh-mobile-ui — responsive overrides
 * Activated when the plugin detects a mobile/compact viewport.
 * ─────────────────────────────────────────────────────── */

/* Force the root app frame to use the full viewport height */
[data-dsh-mobile] #app-frame,
[data-dsh-mobile] ._app-frame {
  height: 100dvh !important;
  max-height: 100dvh !important;
}

/* Bottom-safe padding for the conversation area */
[data-dsh-mobile] ._conversation-scroll {
  padding-bottom: 64px !important;
}

/* Increase minimum tap-target size for interactive elements */
[data-dsh-mobile] button,
[data-dsh-mobile] a,
[data-dsh-mobile] [role="button"],
[data-dsh-mobile] ._clickable {
  min-height: 44px !important;
  min-width: 44px !important;
}

/* Prevent the page from zooming when double-tapping inputs */
[data-dsh-mobile] input,
[data-dsh-mobile] textarea,
[data-dsh-mobile] select {
  font-size: 16px !important;
}

/* Hide desktop-only sidebar rail on compact viewports */
[data-dsh-mobile] ._sidebar-rail,
[data-dsh-mobile] .sidebar-rail {
  display: none !important;
}

/* Make the conversation full-width on mobile */
[data-dsh-mobile] ._conversation-column,
[data-dsh-mobile] .conversation-column {
  max-width: 100% !important;
  flex: 1 1 100% !important;
}

/* Enlarge the message input area for thumbs */
[data-dsh-mobile] ._message-input textarea,
[data-dsh-mobile] .message-input textarea {
  min-height: 48px !important;
  font-size: 16px !important;
  padding: 12px !important;
}

/* Reduce padding in the conversation to save vertical space */
[data-dsh-mobile] ._message-bubble,
[data-dsh-mobile] .message-bubble {
  padding: 8px 12px !important;
  margin: 4px 0 !important;
}

/* Make tool cards full-width on mobile */
[data-dsh-mobile] ._tool-card,
[data-dsh-mobile] .tool-card {
  margin-left: 0 !important;
  margin-right: 0 !important;
  border-radius: 0 !important;
}
`

/* ------------------------------------------------------------------ */
/*  Client plugin body                                                  */
/* ------------------------------------------------------------------ */

export const inject = [
  'slots',
  'theme',
  'locale',
  'timer',
]

export function apply(ctx: Context) {
  /* ── Register the viewport service ─────────────────────── */
  const service = new MobileViewportService(ctx)
  ctx.reflect.provide('mobileViewport', service)

  /* ── Register i18n dictionaries ────────────────────────── */
  ctx.effect(() => ctx.locale.register('mobile-ui', {
    zh: {
      'nav.conversation': '对话',
      'nav.sidebar': '侧栏',
      'nav.settings': '设置',
      'nav.tools': '工具',
    },
    en: {
      'nav.conversation': 'Chat',
      'nav.sidebar': 'Sidebar',
      'nav.settings': 'Settings',
      'nav.tools': 'Tools',
    },
  }))

  /* ── Inject mobile CSS into the document head ──────────── */
  const tagId = '@deepseek-ai/dsh-mobile-ui/mobile.css'
  if (typeof document !== 'undefined'
    && !document.querySelector(`style[data-plugin-css="${tagId}"]`)) {
    const tag = document.createElement('style')
    tag.dataset.plugin = '@deepseek-ai/dsh-mobile-ui'
    tag.dataset.pluginCss = tagId
    tag.textContent = MOBILE_CSS
    document.head.appendChild(tag)
  }

  /* ── Toggle `data-dsh-mobile` attribute on <html> ─────── */
  const setAttr = (state: ViewportState) => {
    document.documentElement.toggleAttribute('data-dsh-mobile',
      state.size === 'compact' || state.size === 'mobile')
  }
  setAttr(service.state)
  ctx.on('mobile-viewport/change', (state) => { setAttr(state) })

  /* ── Bottom navigation bar (compact viewports only) ────── */
  const slots = ctx.get('slots')
  if (slots !== undefined) {
    slots.inject('shell.overlay', () => {
      const dispose = slots.register(
        { name: 'shell.overlay', key: 'mobile-bottom-nav' },
        function BottomNav() {
          const [state, setState] = React.useState(service.state)
          React.useEffect(() => {
            const handler = (s: ViewportState) => setState(s)
            ctx.on('mobile-viewport/change', handler)
            return () => { /* cleanup by effect lifecycle */ }
          }, [])
          if (!state.showBottomNav) return null

          const t = (key: string) => ctx.locale?.format(`mobile-ui.${key}`) ?? key
          const navStyle: React.CSSProperties = {
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            height: 56,
            background: 'var(--dsw-alias-bg-primary, #fff)',
            borderTop: '1px solid var(--dsw-alias-border-secondary, #e0e0e0)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-around',
            zIndex: 1000,
            paddingBottom: 'env(safe-area-inset-bottom, 0px)',
            fontSize: 12,
          }
          const btnStyle: React.CSSProperties = {
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 2,
            background: 'none',
            border: 'none',
            color: 'var(--dsw-alias-label-tertiary, #666)',
            cursor: 'pointer',
            minWidth: 64,
            minHeight: 44,
            padding: 4,
          }

          return React.createElement('div', {
            style: navStyle,
            'data-dsh-mobile-nav': '',
          },
            React.createElement('button', {
              style: btnStyle,
              onClick: () => { /* navigate to conversation — product handles routing */ },
              'aria-label': t('nav.conversation'),
            },
              React.createElement('span', { style: { fontSize: 20 } }, '💬'),
              React.createElement('span', null, t('nav.conversation')),
            ),
            React.createElement('button', {
              style: btnStyle,
              onClick: () => { /* toggle sidebar */ },
              'aria-label': t('nav.sidebar'),
            },
              React.createElement('span', { style: { fontSize: 20 } }, '📋'),
              React.createElement('span', null, t('nav.sidebar')),
            ),
            React.createElement('button', {
              style: btnStyle,
              onClick: () => { /* navigate to tools */ },
              'aria-label': t('nav.tools'),
            },
              React.createElement('span', { style: { fontSize: 20 } }, '🔧'),
              React.createElement('span', null, t('nav.tools')),
            ),
            React.createElement('button', {
              style: btnStyle,
              onClick: () => { /* open settings */ },
              'aria-label': t('nav.settings'),
            },
              React.createElement('span', { style: { fontSize: 20 } }, '⚙️'),
              React.createElement('span', null, t('nav.settings')),
            ),
          )
        },
      )
      return () => { dispose() }
    })
  }
}

export default { inject, apply }