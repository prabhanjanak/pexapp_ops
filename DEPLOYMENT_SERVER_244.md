# Sankara Eye Foundation - Production Deployment Guide
**Target Server:** On-Premise Production Server (`192.168.1.244`)  
**Application Port:** `8500` (Docker Container mapped to internal port `3000`)  
**Target Environment:** Patient Experience (PPE) & 5S Audit Operations Portal  
**Target Git Branch:** `main`  
**Master Credential Manager Passcode:** `Sankara_Admin@2026`  

---

## ⚠️ Critical Root Cause Identified
Your live production environment at `http://192.168.1.244:8500` runs inside **Docker Compose**.
When previous updates were made on the host via `npm run build` or `pm2`, **the running Docker container on port 8500 was not rebuilt**, meaning the live site continued serving the outdated bundle `index-CA9naYcg.js`.

To deploy the new code to port `8500`, the **Docker container must be rebuilt with `--no-cache`** as shown in **Step 2** below.

---

## ⚠️ Data Safety Guarantee
* **NO DATABASE DATA WILL BE ERASED OR RESET.**
* Existing PostgreSQL database (`sankara_px`), all historical bottleneck records, photo URLs, and 5S audit logs are stored in the persistent volume `postgres_data` and remain 100% untouched.

---

## What Has Been Fixed in This Release
1. **Eliminated Blank Screen on Photo Upload / Bottleneck Click:**
   * Installed a high-availability React `ErrorBoundary` across all views.
   * If any temporary error occurs, the screen **never goes blank** and never kicks the user out to the 2-module selector page; it displays an in-page recovery banner with a 1-click reload button.
2. **Fixed "Uncaught TypeError: Cannot read properties of undefined (reading 'toLowerCase')":**
   * Added defensive string casting (`String(x || '')`) across all search, category, department, and employee filter pipelines in `UnitHeadView.tsx`, `OperationsTeamView.tsx`, and `SuperAdminView.tsx`.
3. **Fixed Photo Upload "Invalid JSON" 500 Error:**
   * Backend `routes.ts` strictly serializes all `JSONB` fields (`before_photos`, `after_photos`, `tasks`, `history`) via `safeJsonString()`.
4. **Universal Photo Conversion for All Units (HEIC, HEIF, JPG, PNG, WEBP):**
   * Client automatically converts iPhone/iOS `.heic` and `.heif` camera photos to progressive JPEGs and scales them to <120KB for instant WAN transmission.
5. **Array Guard Protections on Bottlenecks:**
   * Guaranteed safe array checking (`Array.isArray()`) for `beforePhotos`, `afterPhotos`, `tasks`, and `history` across all cards, modals, and task checklists.
6. **Redesigned Institutional Login Page:**
   * Full Sankara logo, emblem, 14 hospital units showcase, and quick role selection assistant.

---

## 🚀 Instant Deployment Instructions (For Admin Siva)

### Step 1: SSH into Production Server
```bash
ssh <username>@192.168.1.244
```

### Step 2: Navigate to Directory & Pull Latest Code
```bash
cd /path/to/operationsapp
# (Typically: cd /var/www/operationsapp or ~/operationsapp)

git pull origin main
```

---

### Step 3: Rebuild the Docker Container (CRITICAL FOR PORT 8500)
Run these two commands to rebuild and restart the Docker container on port `8500`:
```bash
docker compose build --no-cache app
docker compose up -d app
```

*(Note: The database container `postgres` remains untouched. Only the web application container `app` is rebuilt with the new code.)*

---

### Step 4: Verify the New Build is Live
Run this command on the server to verify that the new bundle is being served:
```bash
curl -s http://127.0.0.1:8500/ | grep -o 'index-[^"]*\.js'
```
* **Expected Result:** Should output `index-4436mWhp.js` (or newer).
* **If it still outputs `index-CA9naYcg.js`**, the old container was not stopped. Run:
  ```bash
  docker compose down app && docker compose up -d --build app
  ```

---

### Step 5: Check Container Logs
```bash
docker compose logs -f --tail=30 app
```
*(Press `Ctrl + C` to exit once you see `[Server] Express & SPA running on http://0.0.0.0:3000`)*

---

### Fallback: If Not Using Docker (Direct PM2 on Host)
If for any reason port 8500 is managed via host PM2 rather than Docker:
```bash
cd pxapp
npm install
npm run build
pm2 restart sankara-pexapp || pm2 restart all
```
