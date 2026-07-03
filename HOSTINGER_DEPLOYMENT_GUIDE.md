# 🚀 Complete Guide: Deploying Omnicentric DMS on Hostinger

Your application is now configured for **production-ready deployment** on Hostinger. Next.js standalone output (`output: 'standalone'`) and automated Prisma client generation have been enabled.

Choose the deployment method that matches your Hostinger plan below:

---

## Option 1: Hostinger VPS (Recommended - Ubuntu 22.04 / 24.04)

If you have a Hostinger VPS (Virtual Private Server), follow these steps:

### Step 1: Connect & Install Node.js 20+
Connect via SSH to your VPS and install Node.js 20 LTS, Git, and PM2 process manager:
```bash
# Update packages
sudo apt update && sudo apt upgrade -y

# Install Node.js 20 LTS via NodeSource
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs git

# Install PM2 Process Manager globally
sudo npm install -g pm2
```

### Step 2: Upload or Clone Project
Clone your repository or upload your files via FileZilla / SFTP to `/var/www/omnicentric-dms`:
```bash
sudo mkdir -p /var/www/omnicentric-dms
# Copy project files here or git clone
cd /var/www/omnicentric-dms
```

### Step 3: Install Dependencies & Build
Create your `.env` file and build the project for production:
```bash
# Copy template and edit if needed
cp .env.example .env

# Install production dependencies and build Next.js
npm install
npm run db:push    # Push database schema
npm run build      # Build optimized Next.js production bundle
```

### Step 4: Start with PM2
Use the pre-configured `ecosystem.config.js` file to start and persist the app:
```bash
# Start app in cluster mode
pm2 start ecosystem.config.js

# Save PM2 process list and configure startup on server reboot
pm2 save
pm2 startup
```
Your app is now running on `http://localhost:3000`. You can configure **Nginx** or **Cloudflare Tunnels** to point your custom domain (e.g., `dms.yourdomain.com`) to port `3000` with automated SSL.

---

## Option 2: Hostinger Web Hosting Panel (Node.js Application Feature)

If you have Hostinger Business / Cloud hosting with the **Node.js App** feature in hPanel:

1. **Create Node.js Application**:
   - Go to your Hostinger hPanel &rarr; **Advanced** &rarr; **Node.js**.
   - Set **Node.js Version**: `20.x` or `22.x`.
   - Set **Application Mode**: `Production`.
   - Set **Application Root**: `/public_html/dms` (or wherever you upload your files).
   - Set **Application Startup File**: `node_modules/next/dist/bin/next` (with arguments `start` if supported, or point to a wrapper script like `server.js`).

2. **Upload Files**:
   - Use Hostinger File Manager or FTP to upload all project files (except `node_modules` and `.next`).
   - Create a `.env` file in the root folder with `NODE_ENV="production"` and `DATABASE_URL="file:./dev.db"`.

3. **Install & Build via Terminal**:
   - In Hostinger hPanel under **Node.js**, click **NPM Install** or open the Web Terminal.
   - Run:
     ```bash
     npm install
     npm run db:push
     npm run build
     ```

4. **Restart App**:
   - Click **Restart** in the Node.js hPanel dashboard. Your application will be live immediately!

---

## Summary of Production Readiness Changes Made:
- **`next.config.ts`**: Enabled `output: 'standalone'` for minimal server bundle footprint and disabled telemetry.
- **`package.json`**: Added automated `"postinstall": "prisma generate"` and updated `"build": "prisma generate && next build"` so Prisma database bindings never break in production.
- **`ecosystem.config.js`**: Created PM2 cluster mode configuration for maximum server reliability and automatic crash restarts.
- **`.env.example`**: Provided clear templates for both SQLite and Hostinger MySQL/PostgreSQL databases.
