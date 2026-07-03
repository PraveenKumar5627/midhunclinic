# Hospital Revenue Management System — Blueprint

## 1. Overview

An internal web application for hospital/diagnostic staff to log daily transactions (scans, payments, referring doctors) and visualize revenue trends. Single hospital, internal network use — no public-facing pages needed.

**Core idea:** Reception/billing staff make entries → data goes into Postgres → dashboard visualizes revenue by day, scan type, doctor, and payment mode.

---

## 2. Tech Stack

| Layer | Choice | Notes |
|---|---|---|
| Frontend | HTML + CSS + Vanilla JS | No framework — keep it simple and dependency-light |
| Backend | Node.js + Express | Needed as a bridge — browser JS **cannot** talk to Postgres directly. This is the one addition to your stack; it's a thin REST API layer, not a framework to learn deeply |
| Database | PostgreSQL | Structured, relational — fits billing/entry data well |
| Charts | Chart.js | Lightweight, works with plain `<canvas>`, no build step |
| Auth | Simple session-based login (express-session) | Since it's internal, keep it light — just enough to know who entered what |

> Note: If you truly want **zero backend**, you'd need something like Supabase (Postgres + auto-generated API) instead of raw Postgres + Node. I'm assuming you're fine with a small Express layer since you specifically said Postgres.

---

## 3. Database Schema (Postgres)

```sql
-- Staff who log in and make entries
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) DEFAULT 'staff', -- staff / admin
    created_at TIMESTAMP DEFAULT NOW()
);

-- Referring doctors
CREATE TABLE doctors (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    hospital_affiliation VARCHAR(150),
    phone VARCHAR(20),
    commission_percent NUMERIC(5,2) DEFAULT 0
);

-- Types of scans/services offered
CREATE TABLE scan_types (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,      -- e.g. "MRI Brain", "CT Chest", "X-Ray"
    category VARCHAR(50),            -- e.g. "MRI", "CT", "X-Ray", "Ultrasound"
    base_price NUMERIC(10,2) NOT NULL
);

-- Patients
CREATE TABLE patients (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    age INT,
    gender VARCHAR(10),
    phone VARCHAR(20),
    address TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- The core transaction/entry table
CREATE TABLE entries (
    id SERIAL PRIMARY KEY,
    patient_id INT REFERENCES patients(id),
    scan_type_id INT REFERENCES scan_types(id),
    doctor_id INT REFERENCES doctors(id),          -- nullable, self-referred is fine
    entered_by INT REFERENCES users(id),
    amount_charged NUMERIC(10,2) NOT NULL,
    discount NUMERIC(10,2) DEFAULT 0,
    amount_paid NUMERIC(10,2) NOT NULL,
    payment_mode VARCHAR(20) NOT NULL,              -- Cash / Card / UPI / Insurance
    payment_status VARCHAR(20) DEFAULT 'paid',      -- paid / partial / pending
    entry_date DATE DEFAULT CURRENT_DATE,
    created_at TIMESTAMP DEFAULT NOW()
);
```

**Why this shape:** `entries` is the transaction table everything hangs off — patient, scan type, doctor, payment mode all as foreign keys. This makes every visualization (by doctor, by scan type, by payment mode, by date) a simple `GROUP BY` query. Add indexes on `entry_date`, `doctor_id`, `scan_type_id` once data grows.

---

## 4. Pages / Screens

1. **Login** — staff username + password
2. **New Entry Form** — the daily-use screen:
   - Patient details (name, age, gender, phone) — with option to search existing patient
   - Scan type (dropdown, auto-fills base price)
   - Referring doctor (dropdown, searchable)
   - Amount charged / discount / amount paid (auto-calc balance)
   - Payment mode (Cash/Card/UPI/Insurance)
   - Save button
3. **Entries List** — table of all entries, filterable by date range, doctor, scan type, payment status. Edit/void option for admins.
4. **Dashboard** — the visualization screen (see below)
5. **Master Data (Admin only)** — manage scan types & prices, doctors, staff users

---

## 5. Dashboard — What to Visualize

Since you weren't sure, here's what's actually useful for a hospital/scan-center revenue dashboard, in priority order:

1. **Revenue trend over time** — line chart, daily revenue for the current month, with a toggle for weekly/monthly view. This is the single most-used view — "are we up or down vs last month."
2. **Revenue by scan type** — bar chart. Shows which services (MRI vs CT vs X-Ray) drive the most money.
3. **Revenue by referring doctor** — bar/table, top 10 doctors by revenue. Useful for tracking referral patterns and doctor commissions.
4. **Payment mode split** — pie/donut chart (Cash vs Card vs UPI vs Insurance). Useful for reconciliation.
5. **KPI cards at the top** — Today's revenue, This month's revenue, Outstanding/pending payments, Total entries today. These four numbers are what most staff glance at first thing.
6. *(Optional, later)* Pending/partial payments list — a small table of unpaid balances so front desk can follow up.

Layout suggestion: KPI cards across the top → trend line chart full-width below → scan-type bar chart and payment-mode donut chart side by side → doctor table at the bottom.

---

## 6. API Endpoints (Express)

```
POST   /api/login
POST   /api/logout

GET    /api/patients?search=
POST   /api/patients

GET    /api/doctors
POST   /api/doctors        (admin)

GET    /api/scan-types
POST   /api/scan-types     (admin)

GET    /api/entries?from=&to=&doctor_id=&scan_type_id=
POST   /api/entries
PUT    /api/entries/:id
DELETE /api/entries/:id    (admin, soft-delete/void preferred)

GET    /api/dashboard/summary?from=&to=      -> KPI numbers
GET    /api/dashboard/trend?from=&to=        -> daily revenue series
GET    /api/dashboard/by-scan-type?from=&to=
GET    /api/dashboard/by-doctor?from=&to=
GET    /api/dashboard/by-payment-mode?from=&to=
```

---

## 7. Folder Structure

```
hospital-revenue-app/
├── backend/
│   ├── server.js
│   ├── db.js                 (pg connection pool)
│   ├── routes/
│   │   ├── auth.js
│   │   ├── entries.js
│   │   ├── patients.js
│   │   ├── doctors.js
│   │   ├── scanTypes.js
│   │   └── dashboard.js
│   └── .env                  (DB credentials — never commit)
├── frontend/
│   ├── index.html            (login)
│   ├── entry.html             (new entry form)
│   ├── entries.html           (entries list/table)
│   ├── dashboard.html         (visualization)
│   ├── admin.html             (master data)
│   ├── css/
│   │   └── style.css
│   └── js/
│       ├── entry.js
│       ├── entries.js
│       ├── dashboard.js
│       └── api.js             (shared fetch helper)
└── README.md
```

---

## 8. Build Order (Roadmap)

1. Set up Postgres, run schema above, seed a few scan types & doctors manually
2. Build Express backend + test endpoints with Postman/curl
3. Build entry form (highest-value screen — staff need this on day one)
4. Build entries list with filters
5. Build dashboard with Chart.js, wired to the `/api/dashboard/*` endpoints
6. Add login/auth + admin master-data screens last

---

## 9. Open Questions to Settle Before Coding

- Single hospital/branch, or multiple locations sharing this system?
- Do you need doctor commission tracking/payout reports, or just revenue visibility?
- Should partial/pending payments be tracked and followed up, or is everything paid at time of entry?

Let me know if you'd like me to scaffold the actual project (folders + starter files) next.