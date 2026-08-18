/**
 * @module @deepseek-ai/dsh-mobile-ui/invariant
 *
 * Type-level invariant helpers for the mobile-ui plugin.
 *
 * These are static guards that prevent the plugin from loading in an
 * unsupported environment.  They are stripped at build time.
 */

import type {} from '@deepseek-ai/dsh-client-runtime'
import type {} from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-layout'
import type {} from '@deepseek-ai/dsh-client-ui-conversation'
import type {} from '@deepseek-ai/dsh-client-locale'

/**
 * Assert at type level that a value is never reached (exhaustiveness check).
 * The implementation is a no-op; this is purely for compile-time safety.
 */
export function assertNever(_value: never): void {
  /* noop */
}