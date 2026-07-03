# Complete Hostinger Deployment Guide (Option B: MySQL on localhost)

Your application is completely configured for production deployment on Hostinger using MySQL (`u359364974_DMS`).

---

## 1. Environment Configuration (`.env`)

On your Hostinger server, create or verify your `.env` file contains:
```env
DATABASE_URL="mysql://u359364974_DMS:%40Fatindash12@localhost:3306/u359364974_DMS"
JWT_SECRET="omnicentric-super-secret-key-change-in-prod-2026"
NODE_ENV="production"
```

---

## 2. Deployment Steps on Hostinger (VPS or Node.js Hosting)

### Step 1: Upload Files
Upload your project files via Git, SSH, or Hostinger File Manager.
*(You do not need to upload `node_modules` or `.next` folders if you build on the server).*

### Step 2: Install Dependencies & Generate Prisma
Open your terminal inside Hostinger (via SSH or Node.js App Panel terminal) and run:
```bash
npm install
npx prisma generate
```

### Step 3: Push Database Schema to Hostinger MySQL
Push all 16+ core modules, RBAC user tables, and financial ledgers into your Hostinger MySQL database:
```bash
npx prisma db push
```
*(When the app starts, it will automatically seed your default Super Admin user: `admin@omnicentric.com` / `admin123`).*

### Step 4: Build for Standalone Production
Build the optimized Next.js 16 standalone production bundle directly on Hostinger:
```bash
npm run build
```

### Step 5: Start Application with PM2
Start and keep the application running continuously using the included `ecosystem.config.js`:
```bash
npm install -g pm2
pm2 start ecosystem.config.js
pm2 save
```

Your system will now be live on your Hostinger domain/PORT with full MySQL persistence and enterprise RBAC security!
