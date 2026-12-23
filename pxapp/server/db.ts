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
    unit_head: 'Binitha Harish / Shanthi M',
    contact_head: 'Binitha Harish',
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
    unit_head: 'Kanmani S',
    contact_head: 'Kanmani S',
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
    unit_head: 'Tripura Ch / Madhavi Machavarapu',
    contact_head: 'Tripura Ch',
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
    unit_head: 'Guruprasad S',
    contact_head: 'Guruprasad S',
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
    unit_head: 'Gayatri Shantharam / Anitha S',
    contact_head: 'Gayatri Shantharam',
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
    unit_head: 'Sudeep Mehta',
    contact_head: 'Sudeep Mehta',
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
    unit_head: 'Dr Rahul K Singh',
    contact_head: 'Dr Rahul K Singh',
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
    unit_head: 'Jaspreet Singh',
    contact_head: 'Jaspreet Singh',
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
    unit_head: 'Dr. Kamender Kumar Singh',
    contact_head: 'Dr. Kamender Kumar Singh',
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
    unit_head: 'Srinivasa Rao Pokala',
    contact_head: 'Srinivasa Rao Pokala',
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
    unit_head: 'Dr. Bharat Singh',
    contact_head: 'Dr. Bharat Singh',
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
    unit_head: 'Aswathaman',
    contact_head: 'Aswathaman',
    is_assessed: false,
    established_year: 2004,
    bed_capacity: 110
  }
];

// Canonical Sankara Network Staff & Leadership Roster (Matches official Sankara roster)
export const SANKARA_INITIAL_USERS = [
  // System Administrators
  {
    id: 'user-prabhanjan-itadmin',
    name: 'Prabhanjan',
    email: 'prabhanjan@sankaraeye.com',
    emp_id: '010177',
    password: 'Sankara@123',
    role: 'Super Admin',
    unit_id: null,
    app_access: 'both',
    designation: 'Super Administrator • Central Directorate',
    avatar_initials: 'PR'
  },
  {
    id: 'user-saravanan-itadmin',
    name: 'Saravanan D',
    email: 'saravanan@sankaraeye.com',
    emp_id: '010178',
    password: 'Sankara@123',
    role: 'Chief Technology Officer',
    unit_id: null,
    app_access: 'both',
    designation: 'Chief Technology Officer • Digital Infrastructure',
    avatar_initials: 'SD'
  },
  // Founders & Executive Leadership / LC / EC Members
  {
    id: 'USR-000001',
    name: 'Dr. R V Ramani',
    email: 'drrvr@sankaraeye.com',
    emp_id: '000001',
    password: 'Sankara@123',
    role: 'Founder',
    unit_id: null,
    app_access: 'both',
    designation: 'Founder',
    avatar_initials: 'DR'
  },
  {
    id: 'USR-000002',
    name: 'Dr. Radha Ramani',
    email: 'drrr@sankaraeye.com',
    emp_id: '000002',
    password: 'Sankara@123',
    role: 'Founder',
    unit_id: null,
    app_access: 'both',
    designation: 'Co Founder',
    avatar_initials: 'DR'
  },
  {
    id: 'USR-000193',
    name: 'Mr. Bharath Balasubramaniam',
    email: 'bharath@sankaraeye.com',
    emp_id: '000193',
    password: 'password123',
    role: 'President Operations',
    unit_id: null,
    app_access: 'both',
    designation: 'President – Operations & Administration • LC Member',
    avatar_initials: 'BB'
  },
  {
    id: 'USR-000066',
    name: 'Dr. Kaushik Murali',
    email: 'kaushik@sankaraeye.com',
    emp_id: '000066',
    password: 'Sankara@123',
    role: 'President Med. Adm & Qlty',
    unit_id: null,
    app_access: 'both',
    designation: 'President – Medical Administration, Quality • LC Member',
    avatar_initials: 'KM'
  },
  {
    id: 'USR-000508',
    name: 'Ms. Srini Karthikeyan',
    email: 'srini@sankaraeye.com',
    emp_id: '000508',
    password: 'Sankara@123',
    role: 'LC Member',
    unit_id: null,
    app_access: 'both',
    designation: 'Chief People Officer • LC Member',
    avatar_initials: 'SK'
  },
  {
    id: 'USR-004955',
    name: 'Mr. Sankaran G. Sreenivasan',
    email: 'sankaran@sankaraeye.com',
    emp_id: '004955',
    password: 'Sankara@123',
    role: 'LC Member',
    unit_id: null,
    app_access: 'both',
    designation: 'Chief Financial Services • LC Member',
    avatar_initials: 'SS'
  },
  {
    id: 'USR-007961',
    name: 'Mr. Senthilraja R',
    email: 'senthilraja@sankaraeye.com',
    emp_id: '007961',
    password: 'Sankara@123',
    role: 'EC Member',
    unit_id: null,
    app_access: 'both',
    designation: 'Head - CORP • EC Member',
    avatar_initials: 'SR'
  },
  {
    id: 'USR-004328',
    name: 'Mr. C Gnanasekaran',
    email: 'gnanasekaran@sankaraeye.com',
    emp_id: '004328',
    password: 'Sankara@123',
    role: 'EC Member',
    unit_id: null,
    app_access: 'both',
    designation: 'Head - Business Services • EC Member',
    avatar_initials: 'CG'
  },
  {
    id: 'USR-005781',
    name: 'Mr. Narendra B Marathe',
    email: 'narendramarathe@sankaraeye.com',
    emp_id: '005781',
    password: 'Sankara@123',
    role: 'EC Member',
    unit_id: null,
    app_access: 'both',
    designation: 'Head - Marketing • EC Member',
    avatar_initials: 'NM'
  },
  // MHQ Operations Team
  {
    id: 'USR-010672',
    name: 'Mr. Saurabh Kumar Rai',
    email: 'saurabhrai@sankaraeye.com',
    emp_id: '010672',
    password: 'Sankara@123',
    role: 'Super Admin',
    unit_id: null,
    app_access: 'both',
    designation: 'MHQ Operations • Directorate Admin',
    avatar_initials: 'SR'
  },
  {
    id: 'user-sudarshan-ops',
    name: 'Mr. Sudarshan Bhat',
    email: 'sudarshan@sankaraeye.com',
    emp_id: '010911',
    password: 'Sankara@123',
    role: 'Operations Team',
    unit_id: null,
    app_access: 'both',
    designation: 'MHQ Operations',
    avatar_initials: 'SB'
  },
  {
    id: 'user-arsh-ops',
    name: 'Mr. Arsh Mishra',
    email: 'arsh.mishra@sankaraeye.com',
    emp_id: '010171',
    password: 'password123',
    role: 'Operations Team',
    unit_id: null,
    app_access: 'both',
    designation: 'MHQ Operations',
    avatar_initials: 'AM'
  },
  {
    id: 'user-kishore-ops',
    name: 'Mr. Kishore Thota',
    email: 'kishorethota@sankaraeye.com',
    emp_id: '010170',
    password: 'Sankara@123',
    role: 'Operations Team',
    unit_id: null,
    app_access: 'both',
    designation: 'MHQ Operations',
    avatar_initials: 'KT'
  },
  // Audit & Compliance
  {
    id: 'USR-000777',
    name: 'Internal Auditor',
    email: 'compliance@sankaraeye.com',
    emp_id: '000777',
    password: 'Sankara@123',
    role: 'Auditor',
    unit_id: null,
    app_access: 'both',
    designation: 'Internal Auditor • Compliance & Quality',
    avatar_initials: 'IA'
  },
  // Canonical Hospital Unit Heads (exact 17 from roster)
  {
    id: 'UH-007593',
    name: 'Sudeep Mehta',
    email: 'sudeepmehta@sankaraeye.com',
    emp_id: '007593',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-anand',
    app_access: 'both',
    designation: 'Unit Head • Anand Hospital',
    avatar_initials: 'SM'
  },
  {
    id: 'UH-008035',
    name: 'Guruprasad S',
    email: 'guruprasad@sankaraeye.com',
    emp_id: '008035',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-bangalore',
    app_access: 'both',
    designation: 'Unit Head • Bengaluru Hospital',
    avatar_initials: 'GS'
  },
  {
    id: 'UH-000854',
    name: 'Binitha Harish',
    email: 'binitha@sankaraeye.com',
    emp_id: '000854',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-coimbatore',
    app_access: 'both',
    designation: 'Unit Head • Coimbatore Hospital',
    avatar_initials: 'BH'
  },
  {
    id: 'UH-000008',
    name: 'Shanthi M',
    email: 'shanthi@sankaraeye.com',
    emp_id: '000008',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-coimbatore',
    app_access: 'both',
    designation: 'Unit Head • Coimbatore Hospital',
    avatar_initials: 'SM'
  },
  {
    id: 'UH-000031',
    name: 'Kanmani S',
    email: 'kanmani@sankaraeye.com',
    emp_id: '000031',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-coimbatore-city',
    app_access: 'both',
    designation: 'Unit Head • Coimbatore City Hospital',
    avatar_initials: 'KS'
  },
  {
    id: 'UH-000717',
    name: 'Tripura Ch',
    email: 'tripura@sankaraeye.com',
    emp_id: '000717',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-guntur',
    app_access: 'both',
    designation: 'Unit Head • Guntur Hospital',
    avatar_initials: 'TC'
  },
  {
    id: 'UH-000716',
    name: 'Madhavi Machavarapu',
    email: 'madhavi@sankaraeye.com',
    emp_id: '000716',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-guntur',
    app_access: 'both',
    designation: 'Unit Head • Guntur Hospital',
    avatar_initials: 'MM'
  },
  {
    id: 'UH-010140',
    name: 'Srinivasa Rao Pokala',
    email: 'srinivas@sankaraeye.com',
    emp_id: '010140',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-hyderabad',
    app_access: 'both',
    designation: 'Unit Head • Hyderabad Hospital',
    avatar_initials: 'SP'
  },
  {
    id: 'UH-009788',
    name: 'Dr. Kamender Kumar Singh',
    email: 'drkamendersingh@sankaraeye.com',
    emp_id: '009788',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-indore',
    app_access: 'both',
    designation: 'Unit Head • Indore Hospital',
    avatar_initials: 'KS'
  },
  {
    id: 'UH-005695',
    name: 'Dr. Nishant Jain',
    email: 'nishant@sankaraeye.com',
    emp_id: '005695',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-jaipur',
    app_access: 'both',
    designation: 'Unit Head • Jaipur Hospital',
    avatar_initials: 'NJ'
  },
  {
    id: 'UH-008749',
    name: 'Dr Rahul K Singh',
    email: 'rahulsingh@sankaraeye.com',
    emp_id: '008749',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-kanpur',
    app_access: 'both',
    designation: 'Unit Head • Kanpur Hospital',
    avatar_initials: 'RS'
  },
  {
    id: 'UH-007760',
    name: 'Aswathaman',
    email: 'aswathaman@sankaraeye.com',
    emp_id: '007760',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-krishnankoil',
    app_access: 'both',
    designation: 'Unit Head • Krishnankoil Hospital',
    avatar_initials: 'AS'
  },
  {
    id: 'UH-000947',
    name: 'Jaspreet Singh',
    email: 'is.ldh@sankaraeye.com',
    emp_id: '000947',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-ludhiana',
    app_access: 'both',
    designation: 'Unit Head • Ludhiana Hospital',
    avatar_initials: 'JS'
  },
  {
    id: 'UH-004974',
    name: 'Dr. Rajesh Kapse',
    email: 'rajeshkapse@sankaraeye.com',
    emp_id: '004974',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-panvel',
    app_access: 'both',
    designation: 'Unit Head • Panvel Hospital',
    avatar_initials: 'RK'
  },
  {
    id: 'UH-000352',
    name: 'Gayatri Shantharam',
    email: 'gayatri@sankaraeye.com',
    emp_id: '000352',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-shimoga',
    app_access: 'both',
    designation: 'Unit Head • Shivamogga & Shimoga CC',
    avatar_initials: 'GS'
  },
  {
    id: 'UH-000470',
    name: 'Anitha S',
    email: 'anitha@sankaraeye.com',
    emp_id: '000470',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-shimoga',
    app_access: 'both',
    designation: 'Unit Head • Shivamogga Hospital',
    avatar_initials: 'AS'
  },
  {
    id: 'UH-009131',
    name: 'Dr. Bharat Singh',
    email: 'bharatsingh@sankaraeye.com',
    emp_id: '009131',
    password: 'Sankara@123',
    role: 'Unit Head',
    unit_id: 'unit-varanasi',
    app_access: 'both',
    designation: 'Unit Head • Varanasi Hospital',
    avatar_initials: 'BS'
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
  // Core Unit Heads & Unit Leads mapped for immediate bottleneck assignment across all 14 units
  {
    id: 'emp-smg-uh1',
    name: 'Gayatri Shantharam',
    email: 'gayatri@sankaraeye.com',
    unit_id: 'unit-shimoga',
    department: 'Hospital Leadership',
    designation: 'Unit Head',
    status: 'Active'
  },
  {
    id: 'emp-smg-uh2',
    name: 'Anitha S',
    email: 'anitha@sankaraeye.com',
    unit_id: 'unit-shimoga',
    department: 'Hospital Leadership',
    designation: 'Unit Head',
    status: 'Active'
  },
  {
    id: 'emp-cbe-uh1',
    name: 'Binitha Harish',
    email: 'binitha@sankaraeye.com',
    unit_id: 'unit-coimbatore',
    department: 'Hospital Leadership',
    designation: 'Unit Head',
    status: 'Active'
  },
  {
    id: 'emp-cbe-uh2',
    name: 'Shanthi M',
    email: 'shanthi@sankaraeye.com',
    unit_id: 'unit-coimbatore',
    department: 'Hospital Leadership',
    designation: 'Unit Head',
    status: 'Active'
  },
  {
    id: 'emp-cbc-uh1',
    name: 'Kanmani S',
    email: 'kanmani@sankaraeye.com',
    unit_id: 'unit-coimbatore-city',
    department: 'Hospital Leadership',
    designation: 'Unit Head',
    status: 'Active'
  },
  {
    id: 'emp-gnt-uh1',
    name: 'Tripura Ch',
    email: 'tripura@sankaraeye.com',
    unit_id: 'unit-guntur',
    department: 'Hospital Leadership',
    designation: 'Unit Head',
    status: 'Active'
  },
  {
    id: 'emp-gnt-uh2',
    name: 'Madhavi Machavarapu',
    email: 'madhavi@sankaraeye.com',
    unit_id: 'unit-guntur',
    department: 'Hospital Leadership',
    designation: 'Unit Head',
    status: 'Active'
  },
  {
    id: 'emp-blr-uh1',
    name: 'Guruprasad S',
    email: 'guruprasad@sankaraeye.com',
    unit_id: 'unit-bangalore',
    department: 'Hospital Leadership',
    designation: 'Unit Head',
    status: 'Active'
  },
  {
    id: 'emp-and-uh1',
    name: 'Sudeep Mehta',
    email: 'sudeepmehta@sankaraeye.com',
    unit_id: 'unit-anand',
    department: 'Hospital Leadership',
    designation: 'Unit Head',
    status: 'Active'
  },
  {
    id: 'emp-hyd-uh1',
    name: 'Srinivasa Rao Pokala',
    email: 'srinivas@sankaraeye.com',
    unit_id: 'unit-hyderabad',
    department: 'Hospital Leadership',
    designation: 'Unit Head',
    status: 'Active'
  },
  {
    id: 'emp-ind-uh1',
    name: 'Dr. Kamender Kumar Singh',
    email: 'drkamendersingh@sankaraeye.com',
    unit_id: 'unit-indore',
    department: 'Hospital Leadership',
    designation: 'Unit Head',
    status: 'Active'
  },
  {
    id: 'emp-jpr-uh1',
    name: 'Dr. Nishant Jain',
    email: 'nishant@sankaraeye.com',
    unit_id: 'unit-jaipur',
    department: 'Hospital Leadership',
    designation: 'Unit Head',
    status: 'Active'
  },
  {
    id: 'emp-knp-uh1',
    name: 'Dr Rahul K Singh',
    email: 'rahulsingh@sankaraeye.com',
    unit_id: 'unit-kanpur',
    department: 'Hospital Leadership',
    designation: 'Unit Head',
    status: 'Active'
  },
  {
    id: 'emp-kkl-uh1',
    name: 'Aswathaman',
    email: 'aswathaman@sankaraeye.com',
    unit_id: 'unit-krishnankoil',
    department: 'Hospital Leadership',
    designation: 'Unit Head',
    status: 'Active'
  },
  {
    id: 'emp-ldh-uh1',
    name: 'Jaspreet Singh',
    email: 'is.ldh@sankaraeye.com',
    unit_id: 'unit-ludhiana',
    department: 'Hospital Leadership',
    designation: 'Unit Head',
    status: 'Active'
  },
  {
    id: 'emp-pnv-uh1',
    name: 'Dr. Rajesh Kapse',
    email: 'rajeshkapse@sankaraeye.com',
    unit_id: 'unit-panvel',
    department: 'Hospital Leadership',
    designation: 'Unit Head',
    status: 'Active'
  },
  {
    id: 'emp-vns-uh1',
    name: 'Dr. Bharat Singh',
    email: 'bharatsingh@sankaraeye.com',
    unit_id: 'unit-varanasi',
    department: 'Hospital Leadership',
    designation: 'Unit Head',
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
      UPDATE users SET emp_id = NULL WHERE emp_id = '';
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS remarks TEXT;
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS before_photos JSONB DEFAULT '[]'::jsonb;
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS after_photos JSONB DEFAULT '[]'::jsonb;
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS comments JSONB DEFAULT '[]'::jsonb;
      ALTER TABLE bottlenecks ADD COLUMN IF NOT EXISTS tasks JSONB DEFAULT '[]'::jsonb;
      UPDATE units SET code = 'CBE', image_url = '/units/coimbatore.jpg' WHERE id = 'unit-coimbatore';
      UPDATE units SET code = 'CCH', image_url = '/units/coimbatore-rs-puram.jpg' WHERE id = 'unit-coimbatore-city';
      UPDATE units SET code = 'GNT', image_url = '/units/guntur.jpg' WHERE id = 'unit-guntur';
      UPDATE units SET code = 'BLR', image_url = '/units/bangalore.jpg' WHERE id = 'unit-bangalore';
      UPDATE units SET code = 'SMG', image_url = '/units/shimoga.jpg' WHERE id = 'unit-shimoga';
      UPDATE units SET code = 'KKL', image_url = '/units/krishnankoil.jpg' WHERE id = 'unit-krishnankoil';
      UPDATE units SET code = 'AND', image_url = '/units/anand.jpg' WHERE id = 'unit-anand';
      UPDATE units SET code = 'KAN', image_url = '/units/kanpur.jpg' WHERE id = 'unit-kanpur';
      UPDATE units SET code = 'JAI', image_url = '/units/jaipur.jpg' WHERE id = 'unit-jaipur';
      UPDATE units SET code = 'LDH', image_url = '/units/ludhiana.jpg' WHERE id = 'unit-ludhiana';
      UPDATE units SET code = 'IND', image_url = '/units/indore.jpg' WHERE id = 'unit-indore';
      UPDATE units SET code = 'PVL', image_url = '/units/panvel.jpg' WHERE id = 'unit-panvel';
      UPDATE units SET code = 'HYD', image_url = '/units/hyderabad.jpg' WHERE id = 'unit-hyderabad';
      UPDATE units SET code = 'VNS', image_url = '/units/varanasi.jpg' WHERE id = 'unit-varanasi';
      UPDATE units SET code = 'SMGCC', image_url = '/units/shimoga.jpg' WHERE id = 'unit-shimoga-cc';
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

    // Seed initial units once without overwriting admin-edited unit heads, CMOs, or names on restart
    for (const unit of SANKARA_INITIAL_UNITS) {
      await client.query(
        `INSERT INTO units (id, name, city, state, cmo, unit_head, is_assessed, established_year, bed_capacity, contact_head)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT DO NOTHING`,
        [unit.id, unit.name, unit.city, unit.state, unit.cmo, unit.unit_head, unit.is_assessed, unit.established_year, unit.bed_capacity, unit.unit_head]
      );
    }

    const seedFlagRes = await client.query(
      `SELECT key FROM system_credentials WHERE key IN ('SEED_USERS_V2_DONE', 'SEED_UNIT_EMPLOYEES_V2_DONE')`
    );
    const seedFlags = new Set(seedFlagRes.rows.map((r: any) => r.key));

    // Remove legacy dummy/duplicate placeholder emails from PostgreSQL users table (login aliases resolve to canonical accounts)
    await client.query(`
      DELETE FROM users
      WHERE email LIKE '%@sankara.com'
         OR email LIKE 'head.%@sankaraeye.com'
         OR email IN (
           'demo@sankaraeye.com',
           'saurabh@sankaraeye.com',
           'cbe.unithead@sankaraeye.com',
           'unithead.cbe@sankaraeye.com',
           'zonal01@sankaraeye.com',
           'incharge01@sankaraeye.com',
           'auditor01@sankaraeye.com',
           'dept01@sankaraeye.com',
           'auditor@sankaraeye.com',
           'rk.sharma@sankaraeye.com'
         )
    `);

    if (!seedFlags.has('SEED_USERS_V2_DONE')) {
      // Seed canonical users on first bootstrap without overwriting or resurrecting subsequent admin edits/deletions
      for (const u of SANKARA_INITIAL_USERS) {
        await client.query(
          `INSERT INTO users (id, name, email, emp_id, password, role, unit_id, zone_id, department, designation, avatar_initials, app_access)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
           ON CONFLICT DO NOTHING`,
          [u.id, u.name, u.email, u.emp_id || null, u.password, u.role, u.unit_id, (u as any).zone_id || null, (u as any).department || null, u.designation, u.avatar_initials, (u as any).app_access || 'both']
        );
      }
      await client.query(
        `INSERT INTO system_credentials (key, value, category, description, updated_by)
         VALUES ('SEED_USERS_V2_DONE', 'true', 'system', 'Canonical user roster seeded without overwriting later admin changes', 'System Init')
         ON CONFLICT (key) DO NOTHING`
      );
    }

    // One-time upgrade for legacy Saravanan IT Admin record to Saravanan D — Chief Technology Officer
    await client.query(
      `UPDATE users
       SET name = 'Saravanan D',
           role = 'Chief Technology Officer',
           designation = 'Chief Technology Officer • Digital Infrastructure',
           avatar_initials = 'SD'
       WHERE LOWER(email) = 'saravanan@sankaraeye.com'
         AND (role = 'IT Admin' OR name = 'Saravanan')`
    );

    if (!seedFlags.has('SEED_UNIT_EMPLOYEES_V2_DONE')) {
      // Seed unit employees & unit heads once without overwriting or resurrecting later edits
      for (const emp of SANKARA_INITIAL_UNIT_EMPLOYEES) {
        await client.query(
          `INSERT INTO unit_employees (id, name, email, unit_id, department, designation, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT DO NOTHING`,
          [emp.id, emp.name, emp.email, emp.unit_id, emp.department, emp.designation, emp.status]
        );
      }
      await client.query(
        `INSERT INTO system_credentials (key, value, category, description, updated_by)
         VALUES ('SEED_UNIT_EMPLOYEES_V2_DONE', 'true', 'system', 'Unit heads and unit employees seeded for bottleneck assignment', 'System Init')
         ON CONFLICT (key) DO NOTHING`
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
