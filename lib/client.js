window.__ModuleLoader__.load({
  id: '@deepseek-ai/dsh-mobile-ui',
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });

    var react = require('react');

    // ──────────────────────────────────────────────────────────
    // Viewport service
    // ──────────────────────────────────────────────────────────

    const BREAKPOINTS = {
      compact: 480,
      mobile: 768,
      tablet: 1024,
    };

    function classify(width, height, touch) {
      if (width <= BREAKPOINTS.compact) {
        return {
          width, height, touch,
          size: 'compact',
          sidebarCollapsed: true,
          showBottomNav: true,
        };
      }
      if (width <= BREAKPOINTS.mobile) {
        return {
          width, height, touch,
          size: 'mobile',
          sidebarCollapsed: true,
          showBottomNav: true,
        };
      }
      if (width <= BREAKPOINTS.tablet) {
        return {
          width, height, touch,
          size: 'tablet',
          sidebarCollapsed: false,
          showBottomNav: touch,
        };
      }
      return {
        width, height, touch,
        size: 'desktop',
        sidebarCollapsed: false,
        showBottomNav: false,
      };
    }

    // ──────────────────────────────────────────────────────────
    // Mobile CSS
    // ──────────────────────────────────────────────────────────

    const MOBILE_CSS = [
      '[data-dsh-mobile] #app-frame,',
      '[data-dsh-mobile] ._app-frame {',
      '  height: 100dvh !important;',
      '  max-height: 100dvh !important;',
      '}',
      '',
      '[data-dsh-mobile] ._conversation-scroll {',
      '  padding-bottom: 64px !important;',
      '}',
      '',
      '[data-dsh-mobile] button,',
      '[data-dsh-mobile] a,',
      '[data-dsh-mobile] [role="button"] {',
      '  min-height: 44px !important;',
      '  min-width: 44px !important;',
      '}',
      '',
      '[data-dsh-mobile] input,',
      '[data-dsh-mobile] textarea,',
      '[data-dsh-mobile] select {',
      '  font-size: 16px !important;',
      '}',
      '',
      '[data-dsh-mobile] ._sidebar-rail,',
      '[data-dsh-mobile] .sidebar-rail {',
      '  display: none !important;',
      '}',
      '',
      '[data-dsh-mobile] ._conversation-column,',
      '[data-dsh-mobile] .conversation-column {',
      '  max-width: 100% !important;',
      '  flex: 1 1 100% !important;',
      '}',
      '',
      '[data-dsh-mobile] ._message-input textarea,',
      '[data-dsh-mobile] .message-input textarea {',
      '  min-height: 48px !important;',
      '  font-size: 16px !important;',
      '  padding: 12px !important;',
      '}',
      '',
      '[data-dsh-mobile] ._message-bubble,',
      '[data-dsh-mobile] .message-bubble {',
      '  padding: 8px 12px !important;',
      '  margin: 4px 0 !important;',
      '}',
      '',
      '[data-dsh-mobile] ._tool-card,',
      '[data-dsh-mobile] .tool-card {',
      '  margin-left: 0 !important;',
      '  margin-right: 0 !important;',
      '  border-radius: 0 !important;',
      '}',
    ].join('\n');

    // ──────────────────────────────────────────────────────────
    // Plugin entry
    // ──────────────────────────────────────────────────────────

    const inject = ['slots', 'locale', 'timer'];

    function apply(ctx) {
      // 1. Publish initial viewport state and listen for resize
      const touch = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
      var currentState = classify(window.innerWidth, window.innerHeight, touch);

      var onResize = function () {
        var next = classify(window.innerWidth, window.innerHeight, touch);
        if (next.size === currentState.size && next.showBottomNav === currentState.showBottomNav) return;
        currentState = next;
        try { ctx.emit('mobile-viewport/change', next); } catch (_) { /* no subscribers yet */ }
      };
      window.addEventListener('resize', onResize);
      ctx.effect(function () { window.removeEventListener('resize', onResize); });

      // 2. Toggle data-dsh-mobile attribute
      var applyAttr = function () {
        var isMobile = currentState.size === 'compact' || currentState.size === 'mobile';
        document.documentElement.toggleAttribute('data-dsh-mobile', isMobile);
      };
      applyAttr();
      ctx.on('mobile-viewport/change', applyAttr);

      // 3. Inject CSS
      var tagId = '@deepseek-ai/dsh-mobile-ui/mobile.css';
      if (typeof document !== 'undefined' && !document.querySelector('style[data-plugin-css="' + tagId + '"]')) {
        var tag = document.createElement('style');
        tag.dataset.plugin = '@deepseek-ai/dsh-mobile-ui';
        tag.dataset.pluginCss = tagId;
        tag.textContent = MOBILE_CSS;
        document.head.appendChild(tag);
      }

      // 4. Register bottom navigation bar
      var slots = ctx.get('slots');
      if (slots !== undefined) {
        slots.inject('shell.overlay', function () {
          var dispose = slots.register(
            { name: 'shell.overlay', key: 'mobile-bottom-nav' },
            function BottomNav() {
              var useState = react.useState;
              var useEffect = react.useEffect;
              var state = useState(currentState)[0];
              useEffect(function () {
                var handler = function (s) { useState.current = s; };
                ctx.on('mobile-viewport/change', handler);
              }, []);

              if (!currentState.showBottomNav) return null;

              var navStyle = {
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
              };

              var btnStyle = {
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
              };

              var iconStyle = { fontSize: 20 };
              var labelStyle = {};

              return react.createElement('div', { style: navStyle, 'data-dsh-mobile-nav': '' },
                react.createElement('button', {
                  style: btnStyle,
                  'aria-label': 'Chat',
                },
                  react.createElement('span', { style: iconStyle }, '\uD83D\uDCAC'),
                  react.createElement('span', { style: labelStyle }, 'Chat'),
                ),
                react.createElement('button', {
                  style: btnStyle,
                  'aria-label': 'Sidebar',
                },
                  react.createElement('span', { style: iconStyle }, '\uD83D\uDCCB'),
                  react.createElement('span', { style: labelStyle }, 'Sidebar'),
                ),
                react.createElement('button', {
                  style: btnStyle,
                  'aria-label': 'Tools',
                },
                  react.createElement('span', { style: iconStyle }, '\uD83D\uDD27'),
                  react.createElement('span', { style: labelStyle }, 'Tools'),
                ),
                react.createElement('button', {
                  style: btnStyle,
                  'aria-label': 'Settings',
                },
                  react.createElement('span', { style: iconStyle }, '\u2699\uFE0F'),
                  react.createElement('span', { style: labelStyle }, 'Settings'),
                ),
              );
            },
          );
          return function () { dispose(); };
        });
      }
    }

    // ──────────────────────────────────────────────────────────
    // Exports
    // ──────────────────────────────────────────────────────────

    exports.inject = inject;
    exports.apply = apply;

    return module.exports;
  },
});