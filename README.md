# RGB Gradient Generator for Minecraft

A browser-based Minecraft text gradient editor built with `@birdflop/rgbirdflop`. The editor supports MiniMessage and `&#rrggbb` output and bundles the engine, styles, and preview fonts as static assets.

## Build

The build requires Node.js 24.13.0 or newer, npm, and `tar`.

```sh
npm ci
npm test
npm run build
```

The build writes a static site to `dist/` with the license, notices, and a source archive. The `RGB_SOURCE_URL` environment variable sets the source link to the GitHub repository or its matching revision. The default link points to the bundled archive.

The editor runs on its own or in an iframe with `allow="clipboard-write"`. An embedded editor posts its content height to its parent through `rgbirdflop:resize` messages.

Licenses and credits are documented in [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md).
