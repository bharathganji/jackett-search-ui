# Jackett Search UI

A modern, responsive React-based UI for searching torrents using Jackett with real-time streaming results, advanced filtering, and efficient caching.

## ✨ Features

- **Real-time Search**: Stream search results as they come in from multiple indexers, with structured Movie/TV search (`imdbId`, `tmdbId`, `tvdbId`, season/episode, year) and live indexer health testing
- **Modern UI**: Built with React 19, TypeScript, and Tailwind CSS with WCAG 2.2 AA keyboard navigation, focus restoration, and non-color status indicators
- **Responsive Design**: Mobile-first design that works on all devices
- **Advanced Filtering**: Fuzzy title filtering, structured facets (hide dead, minimum seeders, custom size/year ranges, quality/codec chips, freeleech), custom quality profiles, release block rules, and per-indexer filtering
- **Virtualized Results**: Efficient rendering of large result sets using react-virtuoso
- **Download Clients & Routing**: Multi-client support (qBittorrent and Transmission) with per-client Torznab category routing rules, inline send destination overrides, batch routing preview, and a live Downloads Queue drawer with telemetry, alt-speed toggle, and bulk actions
- **Torrent Inspector & Bookmarks**: Inspect `.torrent` file trees with extension filtering and suspicious-file warnings, bookmark torrents locally, inspect metadata in a slide-over drawer, and export/import JSON backups (including routing preferences)
- **Keyboard Shortcuts**: Navigate results, copy magnets, open details, and focus filters from the keyboard
- **Dark/Light Theme**: Toggle between themes with next-themes
- **Copy to Clipboard**: Easy copying of magnet links and source URLs
- **Modern Components**: Built with shadcn/ui components

## 🚀 Getting Started

### Prerequisites

- Node.js >= 22.14.0
- npm >= 9

### Installation

1. **Clone the repository:**

   ```bash
   git clone https://github.com/bharathganji/jackett-search-ui.git
   cd jackett-search-ui
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

3. **Set up environment variables:**

   Copy the example environment file and configure it:

   ```bash
   cp .env.example .env
   ```

   Edit `.env` to configure your local development proxy (when `VITE_JACKETT_API_URL` is omitted, the UI calls same-origin `/api/*` and Vite proxies requests to `JACKETT_API_URL`, defaulting to `http://localhost:9889`):

   ```env
   # Server-side proxy settings used by Vite dev server (NEVER prefix with VITE_):
   JACKETT_API_URL=http://localhost:9889
   APP_AUTH_TOKEN=your-server-side-bearer-token

   # Or, optional direct browser override against an unauthenticated backend:
   # VITE_JACKETT_API_URL=http://localhost:9889
   ```

   For authenticated production deployments on **Cloudflare Pages**, never expose `APP_AUTH_TOKEN` as a `VITE_*` build variable. Instead, configure the server-side Pages Functions (routed via `public/_routes.json` for `/api/*`, `/mcp`, and `/mcp/`) with these encrypted environment secrets in your Cloudflare Pages project settings:
   - `JACKETT_API_URL`: Upstream `jackett-python` base URL (e.g., `https://your-jackett-python-endpoint.com`)
   - `APP_AUTH_TOKEN`: Server-side Bearer token injected by the `/api/*` Pages Function (`functions/api/[[path]].ts`)

   In addition to `/api/*`, the Cloudflare Pages `/mcp` edge proxy (`functions/mcp.ts`, routing both `/mcp` and `/mcp/` via `public/_routes.json`) forwards unauthenticated Streamable HTTP MCP requests (`GET`, `POST`, `DELETE`, `OPTIONS`) to `${JACKETT_API_URL}/mcp`. It forwards `CF-Connecting-IP` on all allowed methods and forwards `Content-Type` and `Content-Length` only on `POST` requests while preserving the unauthenticated boundary (it never injects `APP_AUTH_TOKEN` and never forwards caller `Cookie` or `Authorization` headers). Non-`GET` MCP requests (`POST`, `DELETE`, `OPTIONS`) enforce a 35-second upstream timeout returning HTTP 504 JSON, while `GET` SSE streams remain untimed. When exposing `/mcp` through Cloudflare Pages, configure `MCP_ALLOWED_HOSTS`, `MCP_ALLOWED_ORIGINS`, and `MCP_TRUSTED_PROXY_IPS` on `jackett-python`: `MCP_ALLOWED_HOSTS` must allow the upstream `JACKETT_API_URL` hostname (because the proxy rewrites `Host` to the upstream target), `MCP_ALLOWED_ORIGINS` must allow your Cloudflare Pages browser origin, and `MCP_TRUSTED_PROXY_IPS` allows per-IP rate limiting to honor `CF-Connecting-IP`.

   For more information about the Python endpoint, see: https://github.com/bharathganji/jackett-python/

4. **Start the development server:**

   ```bash
   npm run dev
   ```

   The app will be available at `http://localhost:5173`.

## 📖 Usage

1. **Search**: Enter your search query in the input field
2. **Real-time Results**: Watch as results stream in from multiple indexers
3. **Filter**: Use the filter bar and facet controls to narrow down results by:
   - Fuzzy title query (with `/` shortcut)
   - Health (hide dead torrents, minimum seeders presets)
   - File size presets (`< 2 GB`, `2-10 GB`, `10+ GB`), quality/codec chips, release year, and freeleech
   - Specific indexers
4. **Copy & Save**: Copy magnet links or source URLs, inspect full torrent metadata, or bookmark torrents for later
5. **Theme Toggle**: Switch between light and dark themes using the theme toggle

## 🛠️ Available Scripts

- `npm run dev` - Start development server (with `/api/*` proxy)
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint
- `npm run lint:fix` - Fix ESLint issues
- `npm run typecheck` - Run TypeScript typechecking (`tsc -b --noEmit`)
- `npm run format` - Format code with Prettier
- `npm run format:check` - Check code formatting
- `npm run test` - Run Vitest in watch mode
- `npm run test:run` - Run Vitest unit tests once
- `npm run test:coverage` - Run Vitest unit tests with v8 coverage report
- `npm run check:test-ratio` - Enforce the 70% tested-module ratio floor across `src/` and `functions/` (and `--diff-base <ref>` in CI to require sibling tests for new production modules)

## 🛠️ Tech Stack

### Core

- **React 19** - Latest React with concurrent features
- **TypeScript** - Type-safe development
- **Vite** - Fast build tool and dev server

### UI & Styling

- **Tailwind CSS** - Utility-first CSS framework
- **shadcn/ui** - Modern component library
- **Radix UI** - Accessible component primitives
- **Lucide React** - Beautiful icons
- **next-themes** - Theme management

### Performance & UX

- **react-virtuoso** - Virtualized scrolling for large lists
- **Fuse.js** - Incremental fuzzy filtering
- **Accessible Toast Notifications** - Lightweight `aria-live="polite"` toast system
- **Class Variance Authority** - Component variants

### Development Tools

- **ESLint** - Code linting
- **Prettier** - Code formatting
- **Vitest** - Unit and component testing with v8 coverage
- **Husky** - Git hooks
- **Commitlint** - Conventional commits
- **semantic-release** - Automated versioning and GitHub releases

![local view](local-image.png)

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Run the linter, typecheck, formatter, and tests (`npm run lint && npm run typecheck && npm run format:check && npm run test:run`)
5. Commit your changes using conventional commits
6. Push to the branch (`git push origin feature/amazing-feature`)
7. Open a Pull Request

### Development Guidelines

- Follow the existing code style
- Write meaningful commit messages using [Conventional Commits](https://www.conventionalcommits.org/)
- Add tests for new features
- Update documentation as needed

## 📄 License

This project is licensed under the [MIT License](LICENSE).

## ⚠️ Disclaimer

This project is for educational purposes and is not intended for illegal activities. Please respect the copyright and intellectual property rights of others.

## 🙏 Acknowledgments

- [Jackett](https://github.com/Jackett/Jackett) - The awesome torrent indexer aggregator
- [shadcn/ui](https://ui.shadcn.com/) - For the beautiful component library
- [Lucide](https://lucide.dev/) - For the clean icons

## 📞 Support

If you encounter any issues or have questions:

1. Check the [Issues](https://github.com/bharathganji/jackett-search-ui/issues) page
2. Create a new issue if your problem isn't already reported
3. Provide as much detail as possible including:
   - Your environment (OS, Node.js version, browser)
   - Steps to reproduce the issue
   - Expected vs actual behavior

---

Made with ❤️ by [Bharath Ganji](https://github.com/bharathganji)
