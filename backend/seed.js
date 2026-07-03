const pool = require('./db');
const bcrypt = require('bcrypt');

async function seed() {
  console.log('🏥 Seeding Hospital Revenue Database...\n');

  try {
    // ── Create tables ────────────────────────────────────────────────────
    console.log('📋 Creating tables...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        username VARCHAR(50) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(20) DEFAULT 'staff',
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS doctors (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        hospital_affiliation VARCHAR(150),
        phone VARCHAR(20),
        commission_percent NUMERIC(5,2) DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS scan_types (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        category VARCHAR(50),
        base_price NUMERIC(10,2) NOT NULL
      );

      CREATE TABLE IF NOT EXISTS patients (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        age INT,
        gender VARCHAR(10),
        phone VARCHAR(20),
        address TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS entries (
        id SERIAL PRIMARY KEY,
        patient_id INT REFERENCES patients(id),
        scan_type_id INT REFERENCES scan_types(id),
        doctor_id INT REFERENCES doctors(id),
        entered_by INT REFERENCES users(id),
        amount_charged NUMERIC(10,2) NOT NULL,
        discount NUMERIC(10,2) DEFAULT 0,
        amount_paid NUMERIC(10,2) NOT NULL,
        payment_mode VARCHAR(20) NOT NULL,
        payment_status VARCHAR(20) DEFAULT 'paid',
        entry_date DATE DEFAULT CURRENT_DATE,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_entries_date ON entries(entry_date);
      CREATE INDEX IF NOT EXISTS idx_entries_doctor ON entries(doctor_id);
      CREATE INDEX IF NOT EXISTS idx_entries_scan_type ON entries(scan_type_id);
      CREATE INDEX IF NOT EXISTS idx_entries_status ON entries(payment_status);
    `);
    console.log('   ✓ Tables created\n');

    // ── Seed users ───────────────────────────────────────────────────────
    console.log('👤 Seeding users...');
    const adminHash = await bcrypt.hash('admin123', 10);
    const staffHash = await bcrypt.hash('staff123', 10);

    await pool.query(`
      INSERT INTO users (name, username, password_hash, role) VALUES
        ('Administrator', 'admin', $1, 'admin'),
        ('Front Desk Staff', 'staff', $2, 'staff')
      ON CONFLICT (username) DO NOTHING
    `, [adminHash, staffHash]);
    console.log('   ✓ Admin (admin/admin123) and Staff (staff/staff123) created\n');

    // ── Seed scan types ──────────────────────────────────────────────────
    console.log('🔬 Seeding scan types...');
    await pool.query(`
      INSERT INTO scan_types (name, category, base_price) VALUES
        ('MRI Brain', 'MRI', 8000.00),
        ('MRI Spine', 'MRI', 9000.00),
        ('MRI Knee', 'MRI', 7500.00),
        ('MRI Abdomen', 'MRI', 8500.00),
        ('CT Head', 'CT', 3500.00),
        ('CT Chest', 'CT', 4000.00),
        ('CT Abdomen', 'CT', 4500.00),
        ('CT KUB', 'CT', 3500.00),
        ('X-Ray Chest', 'X-Ray', 500.00),
        ('X-Ray Spine', 'X-Ray', 600.00),
        ('X-Ray Limbs', 'X-Ray', 450.00),
        ('Ultrasound Abdomen', 'Ultrasound', 1200.00),
        ('Ultrasound Pelvis', 'Ultrasound', 1000.00),
        ('Ultrasound Thyroid', 'Ultrasound', 800.00),
        ('Echo', 'Cardiology', 2000.00),
        ('ECG', 'Cardiology', 300.00),
        ('Mammography', 'Mammography', 2500.00),
        ('Bone Densitometry (DEXA)', 'DEXA', 2000.00)
      ON CONFLICT DO NOTHING
    `);
    console.log('   ✓ 18 scan types seeded\n');

    // ── Seed doctors ─────────────────────────────────────────────────────
    console.log('🩺 Seeding referring doctors...');
    await pool.query(`
      INSERT INTO doctors (name, hospital_affiliation, phone, commission_percent) VALUES
        ('Dr. Anil Kumar', 'City Hospital', '9876543210', 10.00),
        ('Dr. Priya Menon', 'District Medical College', '9876543211', 8.00),
        ('Dr. Rajesh Nair', 'Nair Clinic', '9876543212', 12.00),
        ('Dr. Meera Thomas', 'Thomas Hospital', '9876543213', 10.00),
        ('Dr. Suresh Pillai', 'Pillai Medical Center', '9876543214', 15.00),
        ('Dr. Lakshmi Devi', 'General Hospital', '9876543215', 8.00),
        ('Dr. Mohammed Ashraf', 'Ashraf Poly Clinic', '9876543216', 10.00),
        ('Dr. Deepa Rajan', 'Rajan Hospital', '9876543217', 12.00),
        ('Self Referral', NULL, NULL, 0.00)
      ON CONFLICT DO NOTHING
    `);
    console.log('   ✓ 9 doctors seeded\n');

    // ── Seed sample patients ─────────────────────────────────────────────
    console.log('🧑 Seeding sample patients...');
    await pool.query(`
      INSERT INTO patients (name, age, gender, phone, address) VALUES
        ('Ramesh Kumar', 45, 'Male', '9111111111', 'MG Road, Kochi'),
        ('Suja Mathew', 32, 'Female', '9222222222', 'Broadway, Ernakulam'),
        ('Vijay Krishnan', 58, 'Male', '9333333333', 'Palarivattom, Kochi'),
        ('Anitha Nair', 29, 'Female', '9444444444', 'Kakkanad, Kochi'),
        ('Joseph Thomas', 67, 'Male', '9555555555', 'Fort Kochi')
      ON CONFLICT DO NOTHING
    `);
    console.log('   ✓ 5 sample patients seeded\n');

    // ── Seed sample entries ──────────────────────────────────────────────
    console.log('📝 Seeding sample entries...');
    const today = new Date();
    const entries = [];

    // Generate entries for the last 30 days
    for (let i = 0; i < 30; i++) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];

      // 2-5 entries per day
      const entriesPerDay = Math.floor(Math.random() * 4) + 2;
      for (let j = 0; j < entriesPerDay; j++) {
        const patientId = Math.floor(Math.random() * 5) + 1;
        const scanTypeId = Math.floor(Math.random() * 18) + 1;
        const doctorId = Math.floor(Math.random() * 9) + 1;
        const userId = Math.random() > 0.5 ? 1 : 2;

        // Get base price for scan type (approximate for seeding)
        const basePrices = [8000, 9000, 7500, 8500, 3500, 4000, 4500, 3500, 500, 600, 450, 1200, 1000, 800, 2000, 300, 2500, 2000];
        const basePrice = basePrices[scanTypeId - 1] || 1000;
        const discount = Math.random() > 0.7 ? Math.floor(basePrice * 0.1) : 0;
        const amountCharged = basePrice;
        const amountPaid = amountCharged - discount;
        const modes = ['Cash', 'Card', 'UPI', 'Insurance'];
        const mode = modes[Math.floor(Math.random() * 4)];
        const statuses = ['paid', 'paid', 'paid', 'paid', 'partial', 'pending'];
        const status = statuses[Math.floor(Math.random() * 6)];

        entries.push(`(${patientId}, ${scanTypeId}, ${doctorId}, ${userId}, ${amountCharged}, ${discount}, ${status === 'pending' ? 0 : amountPaid}, '${mode}', '${status}', '${dateStr}')`);
      }
    }

    await pool.query(`
      INSERT INTO entries (patient_id, scan_type_id, doctor_id, entered_by, amount_charged, discount, amount_paid, payment_mode, payment_status, entry_date)
      VALUES ${entries.join(',\n        ')}
    `);
    console.log(`   ✓ ${entries.length} sample entries seeded across 30 days\n`);

    console.log('═══════════════════════════════════════════════════');
    console.log('  ✅ Database seeded successfully!');
    console.log('');
    console.log('  Login credentials:');
    console.log('    Admin → admin / admin123');
    console.log('    Staff → staff / staff123');
    console.log('═══════════════════════════════════════════════════');

  } catch (err) {
    console.error('❌ Seed error:', err);
  } finally {
    await pool.end();
    process.exit(0);
  }
}

seed();
