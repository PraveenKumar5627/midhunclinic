# Hospital Revenue Management System

A complete web application for hospital/diagnostic center staff to log daily transactions (scans, payments, referring doctors) and visualize revenue trends. Built with Node.js, Express, PostgreSQL, and a vanilla JS frontend with a premium dark medical UI.

## Features

- **New Entry Form:** Quickly log patient details, scan types, referring doctors, and payments (cash/card/UPI/insurance).
- **Revenue Dashboard:** Visualize revenue trends, top referring doctors, scan type performance, and payment modes using Chart.js.
- **Entries Management:** Filter, sort, edit, and void entries.
- **Master Data Admin:** Manage scan types (with base prices) and referring doctors.
- **Role-based Auth:** Separate Admin and Staff roles.
- **Premium UI:** Dark medical theme with glassmorphism effects and responsive design.

## Prerequisites

- [Node.js](https://nodejs.org/) (v16 or higher)
- [PostgreSQL](https://www.postgresql.org/) (v12 or higher)

## Setup Instructions

### 1. Database Setup

Ensure PostgreSQL is running on your machine. Create a new database for the application:

```sql
CREATE DATABASE midhun_clinic;
```

### 2. Configure Environment

Edit the `backend/.env` file and update the database credentials if they differ from the defaults:

```env
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASS=your_postgres_password
DB_NAME=midhun_clinic
SESSION_SECRET=change-this-to-a-random-string-in-production
PORT=3000
```

### 3. Install Dependencies

Install the backend dependencies:

```bash
npm install
```

### 4. Seed the Database

Run the seed script to create all necessary tables and populate the database with sample data (scan types, doctors, users, and 30 days of sample revenue entries):

```bash
npm run seed
```

### 5. Start the Server

Start the application:

```bash
npm start
```
*For development with auto-restart, use `npm run dev`.*

The application will be available at [http://localhost:3000](http://localhost:3000).

## Default Credentials

The seed script creates two default users:

- **Admin Account** (Has access to master data and edit/void capabilities)
  - Username: `admin`
  - Password: `admin123`
- **Staff Account** (For daily entry logging)
  - Username: `staff`
  - Password: `staff123`

## Tech Stack

- **Frontend:** HTML5, CSS3 (Custom Variables, Glassmorphism), Vanilla JavaScript, Chart.js
- **Backend:** Node.js, Express.js
- **Database:** PostgreSQL (using `pg` driver)
- **Authentication:** `express-session`, `bcrypt`
