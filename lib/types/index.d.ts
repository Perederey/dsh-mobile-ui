/// <reference types="@deepseek-ai/cordis" />
/// <reference types="@deepseek-ai/dsh-client-runtime" />
/// <reference types="@deepseek-ai/dsh-client-ui-slots" />

import { Context, Service, type Plugin } from '@deepseek-ai/cordis'

/* ──────────────────────────────────────────────────────────────
 * Viewport service
 * ────────────────────────────────────────────────────────────── */

export const BREAKPOINTS: {
  readonly compact: 480
  readonly mobile: 768
  readonly tablet: 1024
}

export interface ViewportState {
  width: number
  height: number
  touch: boolean
  size: 'compact' | 'mobile' | 'tablet' | 'desktop'
  sidebarCollapsed: boolean
  showBottomNav: boolean
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    mobileViewport: MobileViewportService
  }
  interface Events {
    'mobile-viewport/change'(state: ViewportState): void
  }
}

export class MobileViewportService extends Service {
  static inject: ['timer']
  state: ViewportState
  constructor(ctx: Context, config?: MobileViewportService.Config)
}

export namespace MobileViewportService {
  export interface Config {
    initialWidth?: number
  }
}

/* ──────────────────────────────────────────────────────────────
 * Plugin exports
 * ────────────────────────────────────────────────────────────── */

export const inject: string[]

export function apply(ctx: Context): void

declare const plugin: Plugin<{
  initialWidth?: number
}>
export default plugin