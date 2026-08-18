/**
 * @module @deepseek-ai/dsh-mobile-ui
 *
 * Mobile-UI responsive layout plugin for DeepSeek Harness.
 *
 * ## Host-side entry
 *
 * The host-side half registers the `mobileViewport` check method so the
 * Cordis inject checker can validate dependencies.  All actual viewport
 * detection and UI lives in the client-side bundle.
 *
 * ## Usage
 *
 * Add this package to your DSH profile:
 *
 * ```sh
 * dsh plugin add @deepseek-ai/dsh-mobile-ui
 * dsh start
 * ```
 *
 * The plugin activates automatically on the browser client.  On narrow
 * viewports (≤ 768 px) it injects responsive CSS, a bottom navigation bar,
 * and publishes a `mobile-viewport/change` Event that other plugins can
 * subscribe to.
 */

import { Context, Service } from '@deepseek-ai/cordis'

export const name = 'dsh-mobile-ui'
export const inject = ['loader']

export function apply(ctx: Context) {
  ctx.logger.info('dsh-mobile-ui host plugin loaded')
}

export default { name, inject, apply }