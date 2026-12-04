# 🛠️ Utools

> **A curated web platform for developers looking for the best tools and resources for their projects.**

Utools is a modern web application that centralizes useful tools, UI components, libraries, APIs, and essential resources for web developers. With a sleek interface and a smart search system, it makes discovering resources that enhance software development effortless.

## 🌟 Main Features

### 🔍 **Smart Search System**
- Real-time search by title, description, and categories
- Advanced filtering by multiple categories simultaneously
- Paginated results for better performance

### 📱 **Premium User Experience**
- Fully responsive design (mobile, tablet, desktop)
- Modern interface with custom cursor and smooth animations
- Skeleton loading for better perceived speed
- Integrated toast notification system

### 🔐 **Multi-Platform Authentication**
- Login with Google, GitHub, and Twitch
- Personalized dashboard for each user
- Secure session management with Supabase Auth

### 📝 **Content Management**
- Post system with status (pending/published)
- Optimized image upload (maximum 100KB)
- Full CRUD for posts from authenticated users
- Content moderation system

### 🎨 **Organized Categories**
- **Colors**: Color palettes and design tools
- **Components**: UI component libraries (React, Vue, etc.)
- **Icons**: Icon collections and graphic resources
- **Typography**: Web fonts and typography tools
- **Design**: Design and prototyping tools
- **Development**: APIs, services, and development tools

## 🚀 Technologies Used

### Frontend
- **React 18** - Main library with modern hooks
- **Vite** - Ultra-fast build tool
- **Tailwind CSS 4** - Utility-first CSS framework
- **Framer Motion** - Smooth animations and gestures
- **React Router DOM** - SPA navigation

### UI/UX
- **HeroUI** - Modern UI components
- **React Icons** - Complete icon library
- **Fontsource** - Optimized web fonts

### Backend & Database
- **Supabase** - Backend-as-a-Service
- **PostgreSQL** - Relational database
- **Storage** - File and image management

### Development Tools
- **ESLint** - Code linting
- **TypeScript** - Static typing (configured)
- **PostCSS** - CSS processing

[![Technologies](https://skillicons.dev/icons?i=react,vite,tailwind,supabase,postgres)](https://skillicons.dev)

## 🎯 Use Cases

### For Developers
- **Tool discovery**: Find new libraries and services
- **Resource management**: Organize your favorite tools
- **Share findings**: Contribute to the community by adding resources

### For Teams
- **Standardization**: Share approved resources with the team
- **Onboarding**: Speed up the integration of new developers
- **Productivity**: Quick access to proven tools

## 🔧 Project Architecture

```
src/
├── auth/           # Authentication context
├── components/     # Reusable components
├── lib/           # Utilities and configurations
├── pages/         # Main pages
├── sections/      # Application sections
├── styles/        # Global styles and CSS variables
└── data/          # Static post data
```

## 🌐 User Experience

### Intuitive Navigation
- **Home Page**: Resource exploration with search and filters
- **Dashboard**: Personal post management (create, edit, delete)
- **Login**: Quick authentication with OAuth providers
- **Terms & Privacy**: Full transparency on data handling

### Optimized Performance
- Lazy loading of images
- Smart pagination
- Skeleton loading states
- Bundle optimization with Vite

## 🎨 Color Palette

| Color      | Hex       | Usage                  |
| ---------- | --------- | ---------------------- |
| Background | `#010005` | Main background        |
| White      | `#FFFEFE` | Main text              |
| Dark       | `#141319` | Secondary elements     |
| Blue       | `#173EF2` | Interactive elements   |
| Pink       | `#FE4BA5` | Accents and highlights |
| Purple     | `#901BCA` | Gradients and effects  |
| Light-Blue | `#00EEF3` | Status indicators      |

## 🧑‍💻 Development

Requirements: Node ≥ 22.22, pnpm 12 (`corepack enable`), Docker Desktop.

```bash
pnpm install
pnpm db:start        # Local Supabase (Docker) with migrations + seed; writes .env.development.local
pnpm dev             # App against the local database → http://localhost:5173
pnpm dev:remote      # App against production (uses .env)
```

Local users (only shown on the login page with the local database): `admin@utools.local` and `user@utools.local`, password `password123`. Supabase Studio: http://127.0.0.1:55323 (Mailpit: http://127.0.0.1:55324)

### Pausing and resuming the local environment

The local stack takes several GB (Docker images). When the project is idle it can be removed completely: everything is rebuilt from the repo (migrations + `supabase/seed.sql`), and production is never touched.

```bash
# Pause (frees the space)
pnpm exec playwright uninstall --all  # browsers used by `pnpm perf` (~750 MB)
pnpm exec supabase stop --no-backup   # utools containers and local data
docker image prune -a                 # Docker images not used by any container (other projects re-download theirs)
rm -rf node_modules dist dist-perf

# Resume
pnpm install
pnpm db:start                         # downloads the Supabase images again (~9 GB), applies migrations + seed
pnpm exec playwright install chromium # only if you need `pnpm perf`
pnpm dev
```

### Database changes

```bash
pnpm db:new <name>   # New file in supabase/migrations/
pnpm db:reset        # Rebuild the local DB from scratch (migrations + seed)
pnpm db:test         # pgTAP tests in supabase/tests/
pnpm db:types        # Regenerate TypeScript types
pnpm db:push         # Apply pending migrations to production (after the PR is merged)
```

Never edit production from the SQL Editor: every change is a migration in a PR.

#### Data model

All names are in English (since the `contract` migration, phase 7):

| Table | Columns |
|---|---|
| `posts` | `id`, `title`, `description`, `url`, `image`, `thumbnail`, `favicon`, `status` (`pending` · `published` · `rejected`), `user_id`, `featured`, `click_count`, `rejection_reason`, `reviewed_at`, `reviewed_by`, `published_at`, `created_at`, `updated_at`, `notified_at`, `url_key` (generated, unique: duplicate detection) |
| `categories` | `id`, `name`, `slug`, `icon`, `color`, `description`, `sort_order` |
| `post_categories` | `post_id`, `category_id` (max. 3 per post) |
| `bookmarks` | `user_id`, `post_id`, `created_at` |
| `profiles` | `id`, `is_admin`, `created_at` (read-only for clients) |

The rules live in the database (RLS policies, triggers and `security definer` functions), and `pnpm db:test` checks them. The browser never decides what a user may do.

#### Deploying a breaking migration (e.g. the phase 7 `contract`)

The `contract` migration renames columns: the app deployed before it stops working until the new one is live. Merge the PR and run `pnpm db:push` right away, while Vercel builds; the gap is 1–2 minutes. If something goes wrong, `docs/rollback-contract.sql` is a ready-made reverse migration (copy it into a new migration; don't run it by hand).

### Edge Functions

`fetch-metadata` (title, description, OG image and favicon of a link, used by `/submit`) lives in `supabase/functions/`. Its pure helpers (`_shared/`) are tested with Vitest.

```bash
pnpm exec supabase functions serve   # Serve the functions against the local stack
```

To try it by hand, sign in with a local user and call it with that user's access token (the anon key is rejected):

```bash
curl -X POST http://127.0.0.1:55321/functions/v1/fetch-metadata   -H "Authorization: Bearer <access_token>" -H "content-type: application/json"   -d '{"url":"https://squoosh.app"}'
```

Deploy (production, owner only): `pnpm exec supabase functions deploy fetch-metadata`.

#### `notify-admin` (email to the admin)

> **Status:** in the repo but **not deployed** — the owner decided not to send emails for now. The app's call fails silently and submissions work normally. The steps below are for when it is enabled.

When a user submits a post, or resubmits a rejected one, the app calls `notify-admin`, which emails the admin through [Resend](https://resend.com). It only sends if the caller owns the post, the post is pending and changed in the last 5 minutes, and no email was sent for it in the last 10 minutes. If it fails, the submission is not affected.

Without `RESEND_API_KEY` (e.g. locally) nothing is sent: the email is printed in the function log (`docker logs supabase_edge_runtime_utools-react`).

Production setup (owner only):

```bash
pnpm exec supabase secrets set RESEND_API_KEY=re_xxx ADMIN_EMAIL=you@example.com
# Optional: EMAIL_FROM="Utools <utools@tonigt.dev>" (needs a verified domain) and APP_URL (default https://utools.tonigt.dev)
pnpm exec supabase functions deploy notify-admin
```

Until a domain is verified in Resend, the default sender `onboarding@resend.dev` can only deliver to the address of your own Resend account, so `ADMIN_EMAIL` must be that address. To send from `tonigt.dev`, add the domain in Resend → Domains, create the DNS records it shows and then set `EMAIL_FROM`.

### Checks

`pnpm check` runs lint + unit tests + build. CI (`.github/workflows/ci.yml`) also rebuilds the database from the migrations and runs the database tests on every PR.

### Performance budget

```bash
pnpm perf              # production build + measurement (needs `pnpm db:start`)
pnpm perf --no-build   # measure the last build again
pnpm perf --debug      # also list the slow events of each run
```

It serves a production build against the local Supabase (through a local proxy that gzips responses, like production does) and measures the home page in an emulated phone (412×823), with the CPU 4× slower and a 1.6 Mbps / 150 ms network. Each case runs 5 times and the median is reported. Budget:

| Metric | Budget |
|---|---|
| Initial JS | ≤ 110 KB gzip |
| LCP, cold | < 2.5 s |
| LCP, cached | < 1.5 s |
| CLS | < 0.05 |
| Worst interaction (tab + typing) | < 100 ms |

Keep anything not needed for the first view out of the initial bundle (`lazy()`), as is done with toasts, analytics, the custom cursor, the account menu and the list view.

## 👨‍💻 Author

**Antonio García Torres**
- GitHub: [@Tonips22](https://github.com/Tonips22)
- Project: [utools-react](https://github.com/Tonips22/utools-react)

## 🤝 Contributing

Found a useful tool missing in Utools? Contribute to the community!

1. **Sign up** on the platform
2. **Access the Dashboard**
3. **Create a new post** with the tool or resource
4. **Wait for moderation** before it appears publicly

## 📄 License

This project is licensed under the [MIT](https://choosealicense.com/licenses/mit/) license.

## ☕ Support the Project

If Utools has been useful to you, consider supporting its development:

[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/tonigt)

## 📸 Preview

![Utools Screenshot](/wallpaper.webp)

---

<div align="center">

**[🌐 Visit Utools](https://utools.tonigt.dev/)** | **[🐛 Report Issue](https://github.com/Tonips22/utools-react/issues)**

*Developed with ❤️ by the developer community*

</div>