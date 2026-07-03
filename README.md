# Omnicentric DMS

**Enterprise Distribution Management System** — A full-stack desktop application for managing distribution operations including companies, order bookers, bank accounts, inventory, HR, and financials.

## Tech Stack

- **Frontend/Backend**: Next.js 16 (App Router) + TypeScript
- **Desktop Shell**: Tauri 2 (Rust)
- **Primary DB**: SQLite (local, offline-first via Prisma)
- **Cloud Backup**: Hostinger MySQL (auto-syncs when online)
- **Auth**: JWT-based RBAC (Super Admin / Operations Manager / HR Manager)

## Architecture

```
Local SQLite (C:/ProgramData/OmnicentricDMS/data.db)
    ↕ Auto-sync every 60s when internet available
Hostinger MySQL Cloud Backup
```

- Works **100% offline** — all reads/writes go to local SQLite
- **Auto-seeded on first launch** from Hostinger (requires internet once)
- **Sync status badge** in the sidebar shows live cloud sync state

## Getting Started

### Prerequisites
- Node.js 18+ (https://nodejs.org)
- Rust (https://rustup.rs) — for building the desktop app

### Development

```bash
npm install
npm run dev
```

### Build Desktop MSI

```bash
npm run tauri:build
```

MSI output: `src-tauri/target/release/bundle/msi/`

### Database

```bash
# Push SQLite schema (local)
npm run db:push:local

# Seed local SQLite from Hostinger
npm run db:seed-local

# Generate Prisma clients
npx prisma generate
npm run db:generate-local
```

## Environment Variables

Create a `.env` file:

```env
DATABASE_URL="mysql://user:pass@host:3306/dbname"
CLOUD_DATABASE_URL="mysql://user:pass@host:3306/dbname"
LOCAL_DATABASE_URL="file:C:/ProgramData/OmnicentricDMS/data.db"
JWT_SECRET="your-secret-key"
```

## Features

- 📦 **Company & Product Management** — inventory, stock, claims
- 💼 **Order Booker Management** — sales ledgers, credit tracking
- 🏦 **Bank Accounts & Transactions** — daily sheets, reconciliation
- 👥 **HR & Payroll** — attendance, salary advances, monthly salaries
- 🚗 **Vehicle Expense Tracking**
- 📊 **ROI & Financial Reports**
- 🔄 **Offline-First with Cloud Sync**
- 🔐 **Role-Based Access Control**
