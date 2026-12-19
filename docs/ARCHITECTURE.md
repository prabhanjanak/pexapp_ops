# Sankara Business Excellence Platform — System Architecture

The **Sankara Business Excellence Platform (`pxapp`)** is a unified, role-based operations suite serving **14 Sankara Eye Hospital units** across India. It consolidates **5S Rapid Transformation**, **Bottleneck & Patient Experience (PPE)**, and **Sankara Operational Excellence** under one authentication layer, Express API gateway, and two-schema PostgreSQL database (`sankara_px`).

## High-Level System Architecture

![Sankara Business Excellence Platform System Architecture](./architecture-diagram.jpg)

```mermaid
flowchart LR
    subgraph Users["1. Hospital Network Users (14 Units)"]
        direction TB
        U1["Super Admin / IT Admin"]
        U2["President & Executive Leadership"]
        U3["Operations Team (MHQ)"]
        U4["Auditors (5S Field Audits)"]
        U5["Unit Heads / Zone & Dept Incharges"]
    end

    subgraph Client["2. Unified Frontend SPA (React 19 + TypeScript + Vite 6 + Tailwind)"]
        direction TB
        AuthUI["LoginPage & Role-Based PortalSelector<br/>(Email / Employee ID + ApplicationLockedScreen)"]
        Mod1["Module 1: 5S Audit & NC Portal<br/>Checklists, HEIC Photo Upload (heic2any),<br/>Zonal/Dept Matrix, Contact Directory"]
        Mod2["Module 2: Bottleneck & PPE Portal<br/>Executive Scorecard, Unit Tracker,<br/>Photo Evidence, Credential Manager"]
        Mod3["Module 3: Operational Excellence<br/>Embedded iframe SSO (/op-excellence/?embedded=1)<br/>Monthly KPIs, 5-Yr Trends, Directives"]
        Cache["Client Quota-Safe Cache<br/>(localStorage fallback & image compression)"]
    end

    subgraph Server["3. Node.js 20 + Express 4 Gateway (WAN Gzip + 120s Timeout + 100MB Limit)"]
        direction TB
        MW["WAN Middleware<br/>Gzip JSON (>1KB), CORS, Auth & RBAC"]
        CoreAPI["Core REST Router (/api/*)<br/>Auth, Units, Bottlenecks, Users,<br/>Categories/Depts, 5S Mailer, Credentials"]
        OpExAPI["OpEx Sub-App Router (/op-excellence/*)<br/>SSO Bridge (/api/auth/me), State Sync,<br/>SSE Events, KPI Analytics, Sheet Fetch"]
    end

    subgraph DB["4. PostgreSQL (sankara_px)"]
        direction TB
        PGPublic[("Schema: public<br/>units, users, bottlenecks,<br/>unit_employees, categories, departments,<br/>five_s_contacts, system_credentials, audit_logs")]
        PGOpEx[("Schema: op_excellence<br/>units, users, kpi_reports,<br/>action_plans, directives,<br/>audit_logs, app_state_extras")]
        SeedJSON["sankara-db.json<br/>(Auto-migration & offline fallback)"]
    end

    subgraph Ext["5. External Services & Deployment"]
        direction TB
        Zoho["Zoho Mail SMTP<br/>smtp.zoho.com:465 (SSL via Nodemailer)<br/>5S Audit NC Photos & Alerts"]
        Sheets["Google Sheets<br/>External Data Sync"]
        Hosting["Deployment Targets<br/>PM2 / On-Prem Linux Server (:3000/:3001)<br/>& Vercel Serverless (api/index.ts)"]
    end

    Users -->|HTTPS| AuthUI
    AuthUI --> Mod1
    AuthUI --> Mod2
    AuthUI --> Mod3
    Mod1 --> Cache
    Mod2 --> Cache

    Mod1 -->|REST JSON + Photos /api/*| MW
    Mod2 -->|REST JSON + Photos /api/*| MW
    Mod3 -->|iframe SSO px_token & SSE /op-excellence/*| MW

    MW --> CoreAPI
    MW --> OpExAPI

    CoreAPI -->|pg SQL| PGPublic
    OpExAPI -->|pg SQL| PGOpEx
    SeedJSON -.->|Startup seed / fallback| PGOpEx

    CoreAPI -->|SSL 465 Email + Attachments| Zoho
    OpExAPI -->|HTTPS Fetch| Sheets
    Server -.-> Hosting
```

## Module & Layer Breakdown

1. **Unified Auth & RBAC (`LoginPage`, `PortalSelector`, `/api/auth/*`)**:
   - Authenticates via Email or Employee ID against `public.users` with cross-module fallback to `op_excellence.users` (including `MULTI`-unit Unit Head resolution).
   - Routes users by `app_access` (`5s`, `bottleneck`, `op_excellence`, `both`) and enforces role restrictions (`ApplicationLockedScreen`).
2. **WAN Resilience for Hospital Connectivity**:
   - Express Gzip compression for JSON payloads `>1 KB`, `100 MB` request limit for multi-photo audit uploads, `120s` server request timeout, client-side HEIC-to-JPEG conversion (`heic2any`), and quota-safe `localStorage` caching.
3. **Isolated Dual-Schema PostgreSQL Storage (`sankara_px`)**:
   - `public` stores Bottleneck/PPE and 5S directory/credential data (`units`, `users`, `bottlenecks`, `five_s_contacts`, `system_credentials`, `audit_logs`, etc.).
   - `op_excellence` stores Module 3 KPI, directive, and executive planner state (`kpi_reports`, `action_plans`, `directives`, `audit_logs`, `app_state_extras`).
4. **Deployment Topology**:
   - **On-Premise / PM2 Production (`pxapp/server/index.ts`)**: Single Node/Express process serving static `pxapp/dist`, `/api/*`, and `/op-excellence/*`.
   - **Vercel Cloud (`vercel.json` + `api/index.ts`)**: Serves static Vite output from `pxapp/dist` and routes `/api/*` and `/op-excellence/*` through the serverless Express handler.
