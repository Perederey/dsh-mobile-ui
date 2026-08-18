# dsh-mobile-ui

A responsive mobile-UI plugin for [DeepSeek Harness](https://deepseek-harness.github.io/deepseek-harness/).

**GitHub**: [github.com/Perederey/dsh-mobile-ui](https://github.com/Perederey/dsh-mobile-ui)

Makes the DSH Web GUI touch-friendly on phones and tablets by:

- **Detecting viewport size** — publishes a `mobile-viewport/change` Event
- **Injecting responsive CSS** — larger touch targets, full-width conversation, bottom-safe padding
- **Adding a bottom navigation bar** — compact nav overlay for phone screens
- **Providing a `mobileViewport` Service** — other plugins can read or subscribe to the current viewport state

## Installation

```bash
dsh plugin --profile web add git+https://github.com/Perederey/dsh-mobile-ui.git
dsh web
```

## Usage

Once installed and loaded, open the DSH Web GUI. The plugin activates automatically when the viewport is ≤ 768 px wide. Resize your browser or use Chrome DevTools device mode to test.

Other plugins can subscribe to viewport changes:

```typescript
ctx.on('mobile-viewport/change', (state) => {
  if (state.size === 'compact') {
    // Adapt your UI for small screens
  }
})
```

## Structure

```
src/
├── index.ts        # Host-side entry (minimal — just logs startup)
├── invariant.ts    # Type-level guards (stripped at build)
└── client/
    └── index.ts    # Client bundle: service, CSS, slot registration

TUTORIAL.md         # Full walkthrough for plugin developers
```

## Requirements

- DeepSeek Harness v0.1.0-rc.7 or later
- React 18 (bundled with the DSH web frontend)

## License

MIT