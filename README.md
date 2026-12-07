# Caterly — Catering Management SaaS Platform

**Caterly** is a mobile-first, multi-tenant Catering Management SaaS platform built for caterers, banquet managers, and event culinary operators.

---

## 1. Monorepo Topology

```text
catering-saas/
├── apps/
│   ├── api/             # NestJS modular backend + TypeORM + PostgreSQL
│   ├── mobile/          # Bare React Native Community CLI mobile app (iOS & Android)
│   ├── portal/          # Next.js App Router public caterer landing pages (/c/[slug])
│   └── admin/           # React 18 + Vite super-admin management panel
├── packages/
│   ├── contracts/       # Shared TypeScript types, enums, DTOs, and Zod schemas
│   ├── config/          # Shared ESLint, Prettier, and TypeScript configurations
│   └── ui-tokens/       # Cross-platform Caterly design tokens (colors, spacing, typography)
├── docs/                # Architecture, DB schema, API contracts, ADRs, test plan
├── pnpm-workspace.yaml  # pnpm workspace definition
├── turbo.json           # Turborepo task pipeline configuration
├── .env.example         # Environment variables template
└── README.md
```

---

## 2. Prerequisites for macOS

Ensure the following tools are installed on your macOS system:

1. **Node.js & Package Manager:**
   - Node.js 24 and pnpm 11.22.0 (`npm install --global pnpm@11.22.0`)
2. **PostgreSQL:**
   - PostgreSQL 15+ running locally or in Docker
3. **Mobile Native Prerequisites (Bare React Native Community CLI):**
   - **iOS:** macOS with Xcode, an installed iOS simulator, and CocoaPods. The app's minimum iOS version is 15.
   - **Android:** Android Studio, Android SDK (API 34), Build Tools `34.0.0`, JDK 17 (`JAVA_HOME` configured)
   - *Note:* Do **NOT** use Expo Go or create-expo-app. The mobile app strictly uses bare React Native CLI.

---

## 3. Quick Start & Setup

### 3.1 Install Dependencies
```bash
# Clone and enter the repository
git clone <repo-url> caterly
cd caterly

# Copy environment template
cp .env.example .env

# Install monorepo workspace dependencies
pnpm install --frozen-lockfile

# Create caterly_dev in your PostgreSQL server and set DATABASE_* in .env
pnpm --filter @caterly/api migration:run
```

---

## 4. Running Applications

### 4.1 Start All Services in Development Mode
To launch all services concurrently using Turborepo:
```bash
pnpm dev
```

### 4.2 Run Applications Independently

| Application | Command | Access URL |
|---|---|---|
| **Core API** (NestJS) | `pnpm --filter @caterly/api dev` | `http://localhost:4000/api/v1` |
| **Super Admin** (React + Vite) | `pnpm --filter @caterly/admin dev` | `http://localhost:5173` |
| **Public Portal** (Next.js) | `pnpm --filter @caterly/portal dev` | `http://localhost:3000` |
| **Caterer Mobile** (Metro Bundler) | `pnpm --filter @caterly/mobile start` | Metro on `:8081` |
| **Caterer Mobile** (Android) | `pnpm --filter @caterly/mobile android` | Android Emulator / Device |
| **Caterer Mobile** (iOS) | `pnpm --filter @caterly/mobile ios` | iOS Simulator |

#### iOS Native Setup (First Time)
```bash
cd apps/mobile/ios
pod install
cd ../../..
pnpm --filter @caterly/mobile ios
```

The local development OTP comes from `OTP_DEV_CODE` in the root `.env`. The Android emulator uses `10.0.2.2` and the iOS simulator uses `localhost` by default. On a physical iPhone, the debug app uses the Mac's private IPv4 address or `.local` name from its Metro connection. The iPhone and Mac need to share a trusted network. Start the development API with `HOST=0.0.0.0 pnpm --filter @caterly/api dev` on that network and confirm that `http://<Mac Wi-Fi IP>:4000/api/v1/health/ready` opens on the phone. Stop the LAN listener when the device session ends.

For a different address or port, export `MOBILE_API_URL` in the terminal that starts Metro, then restart Metro and reload the app. Set the same variable when building a release bundle. Release bundles require an HTTPS API URL.

Create the first platform administrator with `pnpm --filter @caterly/api admin:create` after injecting the `CATERLY_ADMIN_*` values from a secret store or local ignored `.env`. Remove the bootstrap password from the shell and environment file after provisioning.

---

## 5. Quality, Linting & Typechecking

Run monorepo-wide checks cached by Turborepo:

```bash
# Typecheck all packages and applications
pnpm typecheck

# Run linting
pnpm lint

# Run automated tests
pnpm test

# Build all applications and packages
pnpm build
```

Set `TEST_DATABASE_URL` to a dedicated PostgreSQL test database when running `pnpm test`. CI provisions its own database. The integration suite migrates that database and runs the full inquiry-to-settlement, role, tenant isolation, and trial/admin workflows. See the [pilot runbook](docs/PILOT-RUNBOOK.md) for staging and device checks.

---

## 6. Architecture & Product References

Consult the specifications in the `docs/` directory before proposing or implementing changes:

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — System boundaries, screen inventories, state machines.
- [`docs/DB-SCHEMA.md`](docs/DB-SCHEMA.md) — PostgreSQL data model, indexes, constraints.
- [`docs/API-CONTRACTS.md`](docs/API-CONTRACTS.md) — Endpoints, payloads, machine-readable error codes.
- [`docs/FEATURE-MATRIX.md`](docs/FEATURE-MATRIX.md) — Plan tiers, trial rules, access overrides.
- [`docs/DECISIONS.md`](docs/DECISIONS.md) — ADR-001 through ADR-010.
- [`docs/TEST-PLAN.md`](docs/TEST-PLAN.md) — Verification criteria, financial math, tenant isolation.
- [`docs/PHASE-STATUS.md`](docs/PHASE-STATUS.md) — Phase status tracking and acceptance gates.

