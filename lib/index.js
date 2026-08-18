/**
 * @module @deepseek-ai/dsh-mobile-ui
 *
 * Host-side entry.  Logs a startup message; the real work is in the
 * client-side bundle.
 */

function apply(ctx) {
  ctx.logger.info('dsh-mobile-ui host plugin loaded');
}

module.exports = { name: 'dsh-mobile-ui', inject: ['loader'], apply };