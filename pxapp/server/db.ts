import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool, Client } = pg;

// Database connection config
const DB_NAME = process.env.PGDATABASE || 'sankara_px';
const DB_USER = process.env.PGUSER || process.env.USER || 'postgres';
const DB_HOST = process.env.PGHOST || 'localhost';
const DB_PORT = parseInt(process.env.PGPORT || '5432', 10);
const DB_PASSWORD = process.env.PGPASSWORD || '';

const useSsl = process.env.PGSSL === 'true' || Boolean(process.env.DATABASE_URL && !process.env.DATABASE_URL.includes('localhost'));

export const pool = new Pool(
  process.env.DATABASE_URL
    ? {
      connectionString: process.env.DATABASE_URL,
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
      max: 30,
      idleTimeoutMillis: 60000,
      connectionTimeoutMillis: 15000,
      query_timeout: 30000,
    }
    : {
      user: DB_USER,
      host: DB_HOST,
      database: DB_NAME,
      password: DB_PASSWORD,
      port: DB_PORT,
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
      max: 30,
      idleTimeoutMillis: 60000,
      connectionTimeoutMillis: 15000,
      query_timeout: 30000,
    }
);

// Comprehensive list of 14 Sankara Eye Hospital Units with CMO and Unit Head Leadership
export const SANKARA_INITIAL_UNITS = [
  {
    id: 'unit-coimbatore',
    name: 'Sankara Eye Hospital Coimbatore',
    city: 'Coimbatore',
    state: 'Tamil Nadu',
    cmo: 'Dr. Shruthi Tara',
    unit_head: 'Ms. Binitha Harish',
    contact_head: 'Ms. Binitha Harish',
    is_assessed: false,
    established_year: 1977,
    bed_capacity: 250
  },
  {
    id: 'unit-coimbatore-city',
    name: 'Sankara Eye Hospital Coimbatore (RS Puram)',
    city: 'Coimbatore',
    state: 'Tamil Nadu',
    cmo: 'Dr. Devi Priya',
    unit_head: 'Ms. Kanmani S',
    contact_head: 'Ms. Kanmani S',
    is_assessed: false,
    established_year: 1985,
    bed_capacity: 80
  },
  {
    id: 'unit-guntur',
    name: 'Sankara Eye Hospital Guntur',
    city: 'Guntur',
    state: 'Andhra Pradesh',
    cmo: 'Dr. Sudhakar Potti',
    unit_head: 'Ms. Tripura / Ms. Madhavi Machavarapu',
    contact_head: 'Ms. Tripura / Ms. Madhavi Machavarapu',
    is_assessed: false,
    established_year: 2014,
    bed_capacity: 115
  },
  {
    id: 'unit-bangalore',
    name: 'Sankara Eye Hospital Bengaluru',
    city: 'Bengaluru',
    state: 'Karnataka',
    cmo: 'Dr. Yeddula Umesh',
    unit_head: 'Lt. Col. S. Guruprasad (Retd.)',
    contact_head: 'Lt. Col. S. Guruprasad (Retd.)',
    is_assessed: false,
    established_year: 2008,
    bed_capacity: 150
  },
  {
    id: 'unit-shimoga',
    name: 'Sankara Eye Hospital Shivamogga',
    city: 'Shivamogga',
    state: 'Karnataka',
    cmo: 'Dr. S. Mahesha',
    unit_head: 'Ms. Gayatri Shantharam / Ms. Anitha',
    contact_head: 'Ms. Gayatri Shantharam / Ms. Anitha',
    is_assessed: false,
    established_year: 2011,
    bed_capacity: 100
  },
  {
    id: 'unit-anand',
    name: 'Sankara Eye Hospital Anand',
    city: 'Anand',
    state: 'Gujarat',
    cmo: 'Dr. Nisha Vadhyamal Ahuja',
    unit_head: 'Col. Sudeepkumar D. Mehta (Retd.)',
    contact_head: 'Col. Sudeepkumar D. Mehta (Retd.)',
    is_assessed: false,
    established_year: 2017,
    bed_capacity: 100
  },
  {
    id: 'unit-kanpur',
    name: 'Sankara Eye Hospital Kanpur',
    city: 'Kanpur',
    state: 'Uttar Pradesh',
    cmo: 'Dr. Puneet Johri',
    unit_head: 'Dr. Rahul Singh',
    contact_head: 'Dr. Rahul Singh',
    is_assessed: false,
    established_year: 2020,
    bed_capacity: 110
  },
  {
    id: 'unit-jaipur',
    name: 'Sankara Eye Hospital Jaipur',
    city: 'Jaipur',
    state: 'Rajasthan',
    cmo: 'Dr. Neeraj Shah',
    unit_head: 'Dr. Nishant Jain',
    contact_head: 'Dr. Nishant Jain',
    is_assessed: false,
    established_year: 2022,
    bed_capacity: 105
  },
  {
    id: 'unit-ludhiana',
    name: 'Sankara Eye Hospital Ludhiana',
    city: 'Ludhiana',
    state: 'Punjab',
    cmo: 'Dr. Manoj Gupta',
    unit_head: 'Dr. Manoj Gupta',
    contact_head: 'Dr. Manoj Gupta',
    is_assessed: false,
    established_year: 2019,
    bed_capacity: 100
  },
  {
    id: 'unit-indore',
    name: 'Sankara Eye Hospital Indore',
    city: 'Indore',
    state: 'Madhya Pradesh',
    cmo: 'Dr. Ankit Deokar',
    unit_head: 'Dr. Rituraj Sharma',
    contact_head: 'Dr. Rituraj Sharma',
    is_assessed: false,
    established_year: 2021,
    bed_capacity: 95
  },
  {
    id: 'unit-panvel',
    name: 'Sankara Eye Hospital Panvel',
    city: 'Panvel',
    state: 'Maharashtra',
    cmo: 'Dr. Girish Budhrani',
    unit_head: 'Dr. Rajesh Kapse',
    contact_head: 'Dr. Rajesh Kapse',
    is_assessed: false,
    established_year: 2018,
    bed_capacity: 120
  },
  {
    id: 'unit-hyderabad',
    name: 'Sankara Eye Hospital Hyderabad',
    city: 'Hyderabad',
    state: 'Telangana',
    cmo: 'Dr. Simakurthy Sriram',
    unit_head: 'Mr. Gannamraju Viswamohan',
    contact_head: 'Mr. Gannamraju Viswamohan',
    is_assessed: false,
    established_year: 2023,
    bed_capacity: 130
  },
  {
    id: 'unit-varanasi',
    name: 'Sankara Eye Hospital Varanasi',
    city: 'Varanasi',
    state: 'Uttar Pradesh',
    cmo: 'Dr. Saptagirish Rambhatla',
    unit_head: 'Lt. Col. (Dr.) Bharat Singh',
    contact_head: 'Lt. Col. (Dr.) Bharat Singh',
    is_assessed: false,
    established_year: 2021,
    bed_capacity: 85
  },
  {
    id: 'unit-krishnankoil',
    name: 'Sankara Eye Hospital Krishnankoil',
    city: 'Krishnankoil',
    state: 'Tamil Nadu',
    cmo: 'Dr. Sudha N',
    unit_head: 'Mr. Aswathaman R',
    contact_head: 'Mr. Aswathaman R',
    is_assessed: false,
    established_year: 2004,
    bed_capacity: 110
  }
];

// Predefined Sankara users
export const SANKARA_INITIAL_USERS = [
  {
    id: 'user-demo',
    name: 'Demo User',
    email: 'demo@sankaraeye.com',
    emp_id: 'DEMO-001',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-coimbatore',
    app_access: 'both',
    designation: 'Demonstration Account • Unit Head',
    avatar_initials: 'DU'
  },
  {
    id: 'user-bharath-president',
    name: 'Bharath Balasubramanian',
    email: 'bharath@sankaraeye.com',
    emp_id: 'PRES-001',
    password: 'password123',
    role: 'President',
    unit_id: null,
    app_access: 'both',
    designation: 'President of Hospital Operations • Executive Directorate',
    avatar_initials: 'BB'
  },
  {
    id: 'user-saurabh-admin',
    name: 'Saurabh Rai',
    email: 'saurabhrai@sankaraeye.com',
    emp_id: 'OPS-001',
    password: 'Sankara@123',
    role: 'Super Admin',
    unit_id: null,
    designation: 'Central Operations Directorate • Admin',
    avatar_initials: 'SR'
  },
  {
    id: 'user-saurabh-alias',
    name: 'Saurabh Rai',
    email: 'saurabh@sankaraeye.com',
    emp_id: 'OPS-001B',
    password: 'Sankara@123',
    role: 'Super Admin',
    unit_id: null,
    designation: 'Central Operations Directorate • Admin',
    avatar_initials: 'SR'
  },
  {
    id: 'user-arsh-ops',
    name: 'Arsh Mishra',
    email: 'arsh.mishra@sankaraeye.com',
    emp_id: 'OPS-002',
    password: 'password123',
    role: 'Operations Team',
    unit_id: null,
    designation: 'Operations & Quality Specialist',
    avatar_initials: 'AM'
  },
  {
    id: 'user-sudarshan-admin',
    name: 'Sudarshan',
    email: 'sudarshan@sankaraeye.com',
    emp_id: 'OPS-003',
    password: 'Sankara@123',
    role: 'Super Admin',
    unit_id: null,
    designation: 'Central Operations Directorate • Admin',
    avatar_initials: 'SD'
  },
  {
    id: 'user-prabhanjan-itadmin',
    name: 'Prabhanjan',
    email: 'prabhanjan@sankaraeye.com',
    emp_id: '010177',
    password: 'Sankara@123',
    role: 'Super Admin',
    unit_id: null,
    designation: 'Super Administrator • Central Directorate',
    avatar_initials: 'PR'
  },
  {
    id: 'user-saravanan-itadmin',
    name: 'Saravanan',
    email: 'saravanan@sankaraeye.com',
    emp_id: '010178',
    password: 'Sankara@123',
    role: 'IT Admin',
    unit_id: null,
    designation: 'IT & Systems Admin • Digital Infrastructure',
    avatar_initials: 'SR'
  },
  {
    id: 'user-zonal-1',
    name: 'Dr. Suresh Babu',
    email: 'zonal01@sankaraeye.com',
    emp_id: 'ZON-001',
    password: 'Sankara@123',
    role: 'Zonal Incharge',
    unit_id: 'unit-coimbatore',
    zone_id: 'Zone 1',
    app_access: 'fives',
    designation: 'Zonal In-Charge • Zone 1 Clinical Governance',
    avatar_initials: 'SB'
  },
  {
    id: 'user-incharge-1',
    name: 'Sister Mary Varghese',
    email: 'incharge01@sankaraeye.com',
    emp_id: 'DEP-001',
    password: 'Sankara@123',
    role: 'Department Incharge',
    unit_id: 'unit-coimbatore',
    zone_id: 'Zone 1',
    department: 'Doctor consultation rooms',
    app_access: 'fives',
    designation: 'Department In-Charge • Consultation Rooms',
    avatar_initials: 'MV'
  },
  {
    id: 'user-auditor-1',
    name: 'Ganesh Ramamurthy',
    email: 'auditor01@sankaraeye.com',
    emp_id: 'AUD-001',
    password: 'Sankara@123',
    role: 'Auditor',
    unit_id: 'unit-coimbatore',
    app_access: 'fives',
    designation: 'Certified 5S Auditor • Quality Excellence',
    avatar_initials: 'GR'
  },
  // Canonical Unit Heads for all 14 Hospital Units
  {
    id: 'user-head-shimoga',
    name: 'Ms. Gayatri Shantharam',
    email: 'head.shimoga@sankaraeye.com',
    emp_id: 'UH-SMG01',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-shimoga',
    app_access: 'both',
    designation: 'Unit Head • Shivamogga Hospital',
    avatar_initials: 'GS'
  },
  {
    id: 'user-head-indore',
    name: 'Dr. Rituraj Sharma',
    email: 'head.indore@sankaraeye.com',
    emp_id: 'UH-IND01',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-indore',
    app_access: 'both',
    designation: 'Unit Head • Indore Hospital',
    avatar_initials: 'RS'
  },
  {
    id: 'user-head-coimbatore',
    name: 'Ms. Binitha Harish',
    email: 'head.coimbatore@sankaraeye.com',
    emp_id: 'UH-CBE01',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-coimbatore',
    app_access: 'both',
    designation: 'Unit Head • Coimbatore Hospital',
    avatar_initials: 'BH'
  },
  {
    id: 'user-head-cbe-alias',
    name: 'Ms. Binitha Harish',
    email: 'cbe.unithead@sankaraeye.com',
    emp_id: 'UH-CBE02',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-coimbatore',
    app_access: 'both',
    designation: 'Unit Head • Coimbatore Hospital',
    avatar_initials: 'BH'
  },
  {
    id: 'user-head-unithead-cbe-alias',
    name: 'Ms. Binitha Harish',
    email: 'unithead.cbe@sankaraeye.com',
    emp_id: 'UH-CBE03',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-coimbatore',
    app_access: 'both',
    designation: 'Unit Head • Coimbatore Hospital',
    avatar_initials: 'BH'
  },
  {
    id: 'user-head-cbc',
    name: 'Ms. Kanmani S',
    email: 'head.cbccity@sankaraeye.com',
    emp_id: 'UH-CBC01',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-coimbatore-city',
    app_access: 'both',
    designation: 'Unit Head • RS Puram City Hospital',
    avatar_initials: 'KS'
  },
  {
    id: 'user-head-bangalore',
    name: 'Lt. Col. S. Guruprasad (Retd.)',
    email: 'head.bangalore@sankaraeye.com',
    emp_id: 'UH-BLR01',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-bangalore',
    app_access: 'both',
    designation: 'Unit Head • Bengaluru Hospital',
    avatar_initials: 'SG'
  },
  {
    id: 'user-head-guntur',
    name: 'Ms. Tripura / Ms. Madhavi Machavarapu',
    email: 'head.guntur@sankaraeye.com',
    emp_id: 'UH-GNT01',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-guntur',
    app_access: 'both',
    designation: 'Unit Head • Guntur Hospital',
    avatar_initials: 'TG'
  },
  {
    id: 'user-head-anand',
    name: 'Col. Sudeepkumar D. Mehta (Retd.)',
    email: 'head.anand@sankaraeye.com',
    emp_id: 'UH-AND01',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-anand',
    app_access: 'both',
    designation: 'Unit Head • Anand Hospital',
    avatar_initials: 'SM'
  },
  {
    id: 'user-head-kanpur',
    name: 'Dr. Rahul Singh',
    email: 'head.kanpur@sankaraeye.com',
    emp_id: 'UH-KNP01',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-kanpur',
    app_access: 'both',
    designation: 'Unit Head • Kanpur Hospital',
    avatar_initials: 'RS'
  },
  {
    id: 'user-head-jaipur',
    name: 'Dr. Nishant Jain',
    email: 'head.jaipur@sankaraeye.com',
    emp_id: 'UH-JPR01',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-jaipur',
    app_access: 'both',
    designation: 'Unit Head • Jaipur Hospital',
    avatar_initials: 'NJ'
  },
  {
    id: 'user-head-ludhiana',
    name: 'Dr. Manoj Gupta',
    email: 'head.ludhiana@sankaraeye.com',
    emp_id: 'UH-LDH01',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-ludhiana',
    app_access: 'both',
    designation: 'Unit Head • Ludhiana Hospital',
    avatar_initials: 'MG'
  },
  {
    id: 'user-head-panvel',
    name: 'Dr. Rajesh Kapse',
    email: 'head.panvel@sankaraeye.com',
    emp_id: 'UH-PNV01',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-panvel',
    app_access: 'both',
    designation: 'Unit Head • Panvel Hospital',
    avatar_initials: 'RK'
  },
  {
    id: 'user-head-hyderabad',
    name: 'Mr. Gannamraju Viswamohan',
    email: 'head.hyderabad@sankaraeye.com',
    emp_id: 'UH-HYD01',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-hyderabad',
    app_access: 'both',
    designation: 'Unit Head • Hyderabad Hospital',
    avatar_initials: 'GV'
  },
  {
    id: 'user-head-varanasi',
    name: 'Lt. Col. (Dr.) Bharat Singh',
    email: 'head.varanasi@sankaraeye.com',
    emp_id: 'UH-VNS01',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-varanasi',
    app_access: 'both',
    designation: 'Unit Head • Varanasi Hospital',
    avatar_initials: 'BS'
  },
  {
    id: 'user-head-krishnankoil',
    name: 'Mr. Aswathaman R',
    email: 'head.krishnankoil@sankaraeye.com',
    emp_id: 'UH-KKVL01',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-krishnankoil',
    app_access: 'both',
    designation: 'Unit Head • Krishnankoil Hospital',
    avatar_initials: 'AR'
  }
];

export const SANKARA_INITIAL_UNIT_EMPLOYEES = [
  // Shivamogga (SMG)
  {
    id: 'emp-smg-01',
    name: 'Ranjitha',
    email: 'ranjitha.smg@sankaraeye.com',
    unit_id: 'unit-shimoga',
    department: 'Patient Care',
    designation: 'Patient Care Manager',
    status: 'Active'
  },
  {
    id: 'emp-smg-02',
    name: 'Rajesh Kumar',
    email: 'rajesh.smg@sankaraeye.com',
    unit_id: 'unit-shimoga',
    department: 'Operations',
    designation: 'Operations Executive',
    status: 'Active'
  },
  {
    id: 'emp-smg-03',
    name: 'Sunitha M',
    email: 'sunitha.smg@sankaraeye.com',
    unit_id: 'unit-shimoga',
    department: 'Administration',
    designation: 'Administrative Officer',
    status: 'Active'
  },
  {
    id: 'emp-smg-04',
    name: 'Mr. Kumaraswamy',
    email: 'kumaraswamy.smg@sankaraeye.com',
    unit_id: 'unit-shimoga',
    department: 'Facility & Maintenance',
    designation: 'Facility Manager',
    status: 'Active'
  },
  // Indore (IND)
  {
    id: 'emp-ind-01',
    name: 'Amit Verma',
    email: 'amit.ind@sankaraeye.com',
    unit_id: 'unit-indore',
    department: 'Patient Care',
    designation: 'Patient Care Executive',
    status: 'Active'
  },
  {
    id: 'emp-ind-02',
    name: 'Priya Joshi',
    email: 'priya.ind@sankaraeye.com',
    unit_id: 'unit-indore',
    department: 'Operations',
    designation: 'Quality Coordinator',
    status: 'Active'
  },
  {
    id: 'emp-ind-03',
    name: 'Dr. Sachin Kale',
    email: 'sachin.ind@sankaraeye.com',
    unit_id: 'unit-indore',
    department: 'Administration',
    designation: 'Hospital Administrator',
    status: 'Active'
  },
  {
    id: 'emp-ind-04',
    name: 'Rameshwar Patidar',
    email: 'rameshwar.ind@sankaraeye.com',
    unit_id: 'unit-indore',
    department: 'Facility & Maintenance',
    designation: 'Facility & Maintenance Supervisor',
    status: 'Active'
  },
  // Coimbatore (CBE)
  {
    id: 'emp-cbe-01',
    name: 'K. Vasanthi',
    email: 'vasanthi.cbe@sankaraeye.com',
    unit_id: 'unit-coimbatore',
    department: 'Patient Care',
    designation: 'Patient Experience Supervisor',
    status: 'Active'
  },
  {
    id: 'emp-cbe-02',
    name: 'R. Sundar',
    email: 'sundar.cbe@sankaraeye.com',
    unit_id: 'unit-coimbatore',
    department: 'Operations',
    designation: 'Operations Lead',
    status: 'Active'
  },
  // Bangalore (BLR)
  {
    id: 'emp-blr-01',
    name: 'Ananya Hegde',
    email: 'ananya.blr@sankaraeye.com',
    unit_id: 'unit-bangalore',
    department: 'Patient Care',
    designation: 'Patient Relations Officer',
    status: 'Active'
  },
  {
    id: 'emp-blr-02',
    name: 'Pradeep Gowda',
    email: 'pradeep.blr@sankaraeye.com',
    unit_id: 'unit-bangalore',
    department: 'Operations',
    designation: 'Floor Operations Lead',
    status: 'Active'
  }
];

// Sleep helper
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Initialize database schema and seeds
export async function initializeDatabase(maxRetries = 10, retryDelayMs = 2000) {
  console.log(`[Postgres] Connecting to PostgreSQL at ${DB_HOST}:${DB_PORT}/${DB_NAME}...`);

  // Resilient connection retry loop for Docker / Server startups
  let connectedClient: any = null;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      if (!process.env.DATABASE_URL) {
        try {
          const adminClient = new Client({
            user: DB_USER,
            host: DB_HOST,
            database: 'postgres',
            password: DB_PASSWORD,
            port: DB_PORT
          });
          await adminClient.connect();
          const res = await adminClient.query(`SELECT 1 FROM pg_database WHERE datname = $1`, [DB_NAME]);
          if (res.rowCount === 0) {
            console.log(`[Postgres] Creating database '${DB_NAME}'...`);
            await adminClient.query(`CREATE DATABASE ${DB_NAME}`);
          }
          await adminClient.end();
        } catch (e: any) {
          // Admin DB connect may fail if default db is restricted, continue to main pool
          console.warn(`[Postgres] Admin DB check notice: ${e.message}`);
        }
      }

      connectedClient = await pool.connect();
      console.log(`[Postgres] Successfully connected to PostgreSQL on attempt ${attempt}`);
      break;
    } catch (err: any) {
      console.warn(`[Postgres] Connection attempt ${attempt}/${maxRetries} failed: ${err.message}`);
      if (attempt === maxRetries) {
        console.error(`[Postgres] Failed to connect to PostgreSQL after ${maxRetries} attempts.`);
        throw err;
      }
      console.log(`[Postgres] Waiting ${retryDelayMs / 1000}s before retrying...`);
      await sleep(retryDelayMs);
    }
  }

  const client = connectedClient;
  try {
    await client.query('BEGIN');

    // Units Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS units (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        city VARCHAR(100) NOT NULL,
        state VARCHAR(100) NOT NULL,
        cmo VARCHAR(150),
        unit_head VARCHAR(150),
        is_assessed BOOLEAN DEFAULT FALSE,
        established_year INTEGER,
        bed_capacity INTEGER,
        contact_head VARCHAR(150),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Users Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        emp_id VARCHAR(50) UNIQUE,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(50) NOT NULL,
        unit_id VARCHAR(64) REFERENCES units(id) ON DELETE SET NULL,
        designation VARCHAR(255),
        avatar_initials VARCHAR(10),
        app_access VARCHAR(30) DEFAULT 'both',
        zone_id VARCHAR(50),
        department VARCHAR(100),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Bottlenecks Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS bottlenecks (
        id VARCHAR(128) PRIMARY KEY,
        unit_id VARCHAR(64) NOT NULL REFERENCES units(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        category VARCHAR(100) NOT NULL,
        status VARCHAR(50) NOT NULL DEFAULT 'Pending',
        percent_complete INTEGER NOT NULL DEFAULT 0,
        owner VARCHAR(150) NOT NULL,
        last_updated VARCHAR(50) NOT NULL,
        impact_level VARCHAR(20) DEFAULT 'Medium',
        target_date VARCHAR(50),
        notes TEXT,
        remarks TEXT,
        before_photos JSONB DEFAULT '[]'::jsonb,
        after_photos JSONB DEFAULT '[]'::jsonb,
        comments JSONB DEFAULT '[]'::jsonb,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Categories Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS categories (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        department VARCHAR(100) DEFAULT 'General Operations',
        description TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Departments Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS departments (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        code VARCHAR(20),
        head_contact VARCHAR(150),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Schema Migrations if table already existed
    await client.query(`
      ALTER TABLE units ADD COLUMN IF NOT EXISTS code VARCHAR(20);
      ALTER TABLE units ADD COLUMN IF NOT EXISTS image_url TEXT;
      ALTER TABLE units ADD COLUMN IF NOT EXISTS cmo VARCHAR(150);
      ALTER TABLE units ADD COLUMN IF NOT EXISTS unit_head VARCHAR(150);
      ALTER TABLE users ADD COLUMN IF NOT EXISTS emp_id VARCHAR(50);
      ALTER TABLE users ADD COLUMN IF NOT EXISTS app_access VARCHAR(30) DEFAULT 'both';
      ALTER TABLE users ADD COLUMN IF NOT EXISTS zone_id VARCHAR(50);
      ALTER TABLE users ADD COLUMN IF NOT EXISTS department VARCHAR(100);
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS remarks TEXT;
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS before_photos JSONB DEFAULT '[]'::jsonb;
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS after_photos JSONB DEFAULT '[]'::jsonb;
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS comments JSONB DEFAULT '[]'::jsonb;
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS tasks JSONB DEFAULT '[]'::jsonb;
      UPDATE units SET code = 'CBE', image_url = '/units/coimbatore.jpg' WHERE id = 'unit-coimbatore';
      UPDATE units SET code = 'CBC', image_url = '/units/coimbatore-rs-puram.jpg' WHERE id = 'unit-coimbatore-city';
      UPDATE units SET code = 'GNT', image_url = '/units/guntur.jpg' WHERE id = 'unit-guntur';
      UPDATE units SET code = 'BLR', image_url = '/units/bangalore.jpg' WHERE id = 'unit-bangalore';
      UPDATE units SET code = 'SMG', image_url = '/units/shimoga.jpg' WHERE id = 'unit-shimoga';
      UPDATE units SET code = 'KKVL', image_url = '/units/krishnankoil.jpg' WHERE id = 'unit-krishnankoil';
      UPDATE units SET code = 'AND', image_url = '/units/anand.jpg' WHERE id = 'unit-anand';
      UPDATE units SET code = 'KNP', image_url = '/units/kanpur.jpg' WHERE id = 'unit-kanpur';
      UPDATE units SET code = 'JPR', image_url = '/units/jaipur.jpg' WHERE id = 'unit-jaipur';
      UPDATE units SET code = 'LDH', image_url = '/units/ludhiana.jpg' WHERE id = 'unit-ludhiana';
      UPDATE units SET code = 'IND', image_url = '/units/indore.jpg' WHERE id = 'unit-indore';
      UPDATE units SET code = 'PNV', image_url = '/units/panvel.jpg' WHERE id = 'unit-panvel';
      UPDATE units SET code = 'HYD', image_url = '/units/hyderabad.jpg' WHERE id = 'unit-hyderabad';
      UPDATE units SET code = 'VNS', image_url = '/units/varanasi.jpg' WHERE id = 'unit-varanasi';
      UPDATE users SET app_access = 'fives' WHERE role IN ('Auditor', 'Zonal Incharge', 'Department Incharge') AND (app_access IS NULL OR app_access = '' OR app_access = 'both');
    `);

    // Audit Logs Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id SERIAL PRIMARY KEY,
        unit_id VARCHAR(64),
        bottleneck_id VARCHAR(128),
        action VARCHAR(50) NOT NULL,
        details JSONB,
        user_role VARCHAR(50) DEFAULT 'Unit Head',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Unit Employees Master Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS unit_employees (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        unit_id VARCHAR(64) NOT NULL REFERENCES units(id) ON DELETE CASCADE,
        department VARCHAR(100) NOT NULL,
        designation VARCHAR(150),
        status VARCHAR(20) NOT NULL DEFAULT 'Active',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_unit_employees_unit ON unit_employees(unit_id);
    `);

    // 5S Organizational Contacts Table (supports dynamic additions, edits, and unit expansions)
    await client.query(`
      CREATE TABLE IF NOT EXISTS five_s_contacts (
        id VARCHAR(64) PRIMARY KEY,
        unit_code VARCHAR(32) NOT NULL,
        unit_name VARCHAR(150) NOT NULL,
        zone_name VARCHAR(150),
        zone_incharge_name VARCHAR(150),
        zone_incharge_email VARCHAR(255),
        zone_incharge_designation VARCHAR(150),
        zone_incharge_emp_id VARCHAR(64),
        department_name VARCHAR(150) NOT NULL,
        dept_incharge_name VARCHAR(150),
        dept_incharge_email VARCHAR(255),
        dept_incharge_designation VARCHAR(150),
        dept_incharge_emp_id VARCHAR(64),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_fives_contacts_unit ON five_s_contacts(unit_code);
      CREATE INDEX IF NOT EXISTS idx_fives_contacts_dept ON five_s_contacts(department_name);
    `);

    // System Credentials & Configuration Table (Protected Production Credential Manager)
    await client.query(`
      CREATE TABLE IF NOT EXISTS system_credentials (
        key VARCHAR(100) PRIMARY KEY,
        value TEXT NOT NULL,
        category VARCHAR(50) DEFAULT 'general',
        description VARCHAR(255),
        updated_by VARCHAR(150),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Seed default credentials (on conflict do nothing so existing values are preserved)
    const initialCredentials = [
      ['SMTP_HOST', process.env.SMTP_HOST || 'smtp.zoho.com', 'smtp', 'Outgoing SMTP Server Hostname', 'System Init'],
      ['SMTP_PORT', process.env.SMTP_PORT || '465', 'smtp', 'Outgoing SMTP Port (465 SSL / 587 TLS)', 'System Init'],
      ['SMTP_SECURE', process.env.SMTP_SECURE || 'true', 'smtp', 'SSL Encryption Enabled', 'System Init'],
      ['SMTP_USER', process.env.SMTP_USER || 'is.support@sankaraeye.com', 'smtp', 'Official SMTP Account / Username', 'System Init'],
      ['SMTP_PASS', process.env.SMTP_PASS || '3fKebcsUWLWr', 'smtp', 'SMTP Application Password', 'System Init'],
      ['SMTP_FROM', process.env.SMTP_FROM || '"Sankara 5S Operations Desk" <is.support@sankaraeye.com>', 'smtp', 'Default Sender Display Header', 'System Init']
    ];

    for (const [key, value, cat, desc, by] of initialCredentials) {
      await client.query(`
        INSERT INTO system_credentials (key, value, category, description, updated_by)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (key) DO NOTHING
      `, [key, value, cat, desc, by]);
    }

    // Ensure all modern bottleneck lifecycle columns exist
    await client.query(`
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS department VARCHAR(100);
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS raised_by VARCHAR(150);
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS raised_by_role VARCHAR(50);
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS raised_date VARCHAR(50);
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS acknowledged_by VARCHAR(150);
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS acknowledged_at VARCHAR(50);
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS assigned_employee_id VARCHAR(64);
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS assigned_employee_name VARCHAR(150);
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS assigned_employee_dept VARCHAR(100);
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS assigned_employee_email VARCHAR(255);
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS assigned_by VARCHAR(150);
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS assigned_at VARCHAR(50);
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS requires_mhq_intervention BOOLEAN DEFAULT FALSE;
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS mhq_intervention_by VARCHAR(150);
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS mhq_intervention_at VARCHAR(50);
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS mhq_department VARCHAR(100);
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS mhq_intervention_notes TEXT;
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS resolved_by VARCHAR(150);
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS resolved_at VARCHAR(50);
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS history JSONB DEFAULT '[]'::jsonb;
    `);

    // Seed default departments
    const defaultDepts = [
      { id: 'dept-opd', name: 'Outpatient (OPD)', code: 'OPD', head_contact: 'Dr. Head OPD' },
      { id: 'dept-inpatient', name: 'Inpatient & Daycare', code: 'IPD', head_contact: 'Nursing Supervisor' },
      { id: 'dept-ot', name: 'Operating Theatre (OT)', code: 'OT', head_contact: 'Chief Surgeon' },
      { id: 'dept-lab', name: 'Diagnostic & Laboratory', code: 'LAB', head_contact: 'Lab Director' },
      { id: 'dept-pharmacy', name: 'Pharmacy & Dispensary', code: 'PHARM', head_contact: 'Chief Pharmacist' },
      { id: 'dept-billing', name: 'Billing & TPA Insurance', code: 'BILL', head_contact: 'Finance Lead' },
      { id: 'dept-counselling', name: 'Patient Counselling', code: 'COUNS', head_contact: 'PX Head' },
      { id: 'dept-facility', name: 'Facility & Maintenance', code: 'FAC', head_contact: 'Facility Manager' },
      { id: 'dept-housekeeping', name: 'Housekeeping & Sanitation', code: 'HK', head_contact: 'Housekeeping Lead' },
      { id: 'dept-quality', name: 'Quality Assurance & Audit', code: 'QA', head_contact: 'Quality Lead' },
      { id: 'dept-it', name: 'IT & Digital Infrastructure', code: 'IT', head_contact: 'IT Ops Lead' },
      { id: 'dept-biomedical', name: 'Biomedical Engineering', code: 'BME', head_contact: 'Chief Bio-Medical Engineer' },
      { id: 'dept-procurement', name: 'Procurement & Supply Chain', code: 'PROC', head_contact: 'Central Supply Chain' },
      { id: 'dept-ops', name: 'Central Operations Directorate (MHQ)', code: 'MHQ-OPS', head_contact: 'Arsh Mishra' }
    ];

    for (const d of defaultDepts) {
      await client.query(
        `INSERT INTO departments (id, name, code, head_contact)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (id) DO NOTHING`,
        [d.id, d.name, d.code, d.head_contact]
      );
    }

    // Seed default categories
    const defaultCats = [
      { id: 'cat-opd-wait', name: 'OPD Wait Time', department: 'Outpatient (OPD)' },
      { id: 'cat-room-cap', name: 'Private Room Capacity', department: 'Inpatient & Daycare' },
      { id: 'cat-tracking', name: 'Real-time Patient Tracking', department: 'IT & Digital Infrastructure' },
      { id: 'cat-buzzer', name: 'Dilation & Buzzer Alert System', department: 'Outpatient (OPD)' },
      { id: 'cat-lab', name: 'Lab Turnaround', department: 'Diagnostic & Laboratory' },
      { id: 'cat-surgical-audit', name: 'Surgical Redo Audits', department: 'Operating Theatre (OT)' },
      { id: 'cat-reg-delays', name: 'Registration Delays', department: 'Outpatient (OPD)' },
      { id: 'cat-counselling', name: 'Counselling Wait Time', department: 'Patient Counselling' },
      { id: 'cat-discharge', name: 'Discharge Process', department: 'Inpatient & Daycare' },
      { id: 'cat-pharmacy', name: 'Pharmacy Counter Delays', department: 'Pharmacy & Dispensary' },
      { id: 'cat-billing', name: 'Billing & Insurance Clearance', department: 'Billing & TPA Insurance' },
      { id: 'cat-triage', name: 'Optometry & Triage Queue', department: 'Outpatient (OPD)' },
      { id: 'cat-preop', name: 'Pre-op Holding Area Flow', department: 'Operating Theatre (OT)' },
      { id: 'cat-diag', name: 'Diagnostics Scheduling', department: 'Diagnostic & Laboratory' },
      { id: 'cat-postop', name: 'Post-op Care Briefing', department: 'Operating Theatre (OT)' }
    ];

    for (const c of defaultCats) {
      await client.query(
        `INSERT INTO categories (id, name, department)
         VALUES ($1, $2, $3)
         ON CONFLICT (id) DO NOTHING`,
        [c.id, c.name, c.department]
      );
    }

    await client.query('COMMIT');
    console.log('[Postgres] Tables units, users, bottlenecks, audit_logs verified & migrated.');

    // Seed units
    for (const unit of SANKARA_INITIAL_UNITS) {
      await client.query(
        `INSERT INTO units (id, name, city, state, cmo, unit_head, is_assessed, established_year, bed_capacity, contact_head)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           city = EXCLUDED.city,
           state = EXCLUDED.state,
           cmo = EXCLUDED.cmo,
           unit_head = EXCLUDED.unit_head,
           contact_head = EXCLUDED.contact_head`,
        [unit.id, unit.name, unit.city, unit.state, unit.cmo, unit.unit_head, unit.is_assessed, unit.established_year, unit.bed_capacity, unit.unit_head]
      );
    }

    // Seed users (upsert on unique email)
    for (const u of SANKARA_INITIAL_USERS) {
      await client.query(
        `INSERT INTO users (id, name, email, emp_id, password, role, unit_id, zone_id, department, designation, avatar_initials, app_access)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (email) DO UPDATE SET
           name = COALESCE(users.name, EXCLUDED.name),
           emp_id = COALESCE(users.emp_id, EXCLUDED.emp_id),
           unit_id = COALESCE(users.unit_id, EXCLUDED.unit_id),
           zone_id = COALESCE(users.zone_id, EXCLUDED.zone_id),
           department = COALESCE(users.department, EXCLUDED.department),
           designation = COALESCE(users.designation, EXCLUDED.designation),
           avatar_initials = COALESCE(users.avatar_initials, EXCLUDED.avatar_initials),
           app_access = COALESCE(users.app_access, EXCLUDED.app_access)`,
        [u.id, u.name, u.email, u.emp_id, u.password, u.role, u.unit_id, (u as any).zone_id || null, (u as any).department || null, u.designation, u.avatar_initials, (u as any).app_access || 'both']
      );
    }

    // Clean up legacy demo users from old domain (@sankara.com)
    await client.query(`DELETE FROM users WHERE email LIKE '%@sankara.com'`);

    // Seed default unit employees
    for (const emp of SANKARA_INITIAL_UNIT_EMPLOYEES) {
      await client.query(
        `INSERT INTO unit_employees (id, name, email, unit_id, department, designation, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           email = EXCLUDED.email,
           unit_id = EXCLUDED.unit_id,
           department = EXCLUDED.department,
           designation = EXCLUDED.designation,
           status = EXCLUDED.status`,
        [emp.id, emp.name, emp.email, emp.unit_id, emp.department, emp.designation, emp.status]
      );
    }

  } catch (err: any) {
    await client.query('ROLLBACK');
    console.error('[Postgres] Initialization error:', err);
    throw err;
  } finally {
    client.release();
  }
}
