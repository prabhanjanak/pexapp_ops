CREATE SCHEMA IF NOT EXISTS op_excellence;

CREATE TABLE IF NOT EXISTS op_excellence.units (
  code TEXT PRIMARY KEY,
  prefix TEXT NOT NULL DEFAULT 'SEH',
  name TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT '',
  head TEXT NOT NULL DEFAULT '',
  head_emp_id TEXT DEFAULT '',
  head_email TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 999,
  status TEXT NOT NULL DEFAULT 'Active',
  custom BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS op_excellence.users (
  id TEXT PRIMARY KEY,
  emp_id TEXT DEFAULT '',
  fname TEXT NOT NULL DEFAULT '',
  lname TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'unit_head',
  unit TEXT NOT NULL DEFAULT 'ALL',
  assigned_units JSONB,
  dept TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Active',
  pwd TEXT NOT NULL DEFAULT 'Welcome@123',
  can_view_graphs BOOLEAN NOT NULL DEFAULT TRUE,
  allowed_tabs JSONB,
  exclude_from_org_chart BOOLEAN NOT NULL DEFAULT FALSE,
  extra JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_op_ex_users_email ON op_excellence.users (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_op_ex_users_emp_id ON op_excellence.users (LOWER(emp_id));

CREATE TABLE IF NOT EXISTS op_excellence.kpi_reports (
  unit_code TEXT NOT NULL,
  month_key TEXT NOT NULL,
  fy_labels JSONB NOT NULL DEFAULT '[]'::jsonb,
  vol_actuals JSONB NOT NULL DEFAULT '{}'::jsonb,
  fin_actuals JSONB NOT NULL DEFAULT '{}'::jsonb,
  vol_budget JSONB NOT NULL DEFAULT '{}'::jsonb,
  fin_budget JSONB NOT NULL DEFAULT '{}'::jsonb,
  well JSONB NOT NULL DEFAULT '[]'::jsonb,
  well_shared JSONB NOT NULL DEFAULT '{}'::jsonb,
  wrong JSONB NOT NULL DEFAULT '[]'::jsonb,
  wrong_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'Pending',
  submitted BOOLEAN NOT NULL DEFAULT FALSE,
  submitted_date TEXT DEFAULT 'Pending Entry',
  user_edited BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (unit_code, month_key)
);

CREATE TABLE IF NOT EXISTS op_excellence.action_plans (
  id TEXT PRIMARY KEY,
  unit_code TEXT NOT NULL,
  month_key TEXT NOT NULL,
  origin_month TEXT DEFAULT '',
  plan_type TEXT NOT NULL DEFAULT 'next',
  item TEXT NOT NULL DEFAULT '',
  owner TEXT DEFAULT '',
  due TEXT DEFAULT '',
  impact TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Not Started',
  is_delayed BOOLEAN NOT NULL DEFAULT FALSE,
  remarks TEXT DEFAULT '',
  months_open INTEGER NOT NULL DEFAULT 1,
  extra JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_op_ex_action_plans_unit_month ON op_excellence.action_plans (unit_code, month_key);

CREATE TABLE IF NOT EXISTS op_excellence.directives (
  id TEXT PRIMARY KEY,
  planner_id TEXT DEFAULT '',
  source TEXT DEFAULT '',
  action_plan_key TEXT DEFAULT '',
  unit_code TEXT DEFAULT '',
  origin_month TEXT DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  owner TEXT DEFAULT '',
  bucket TEXT DEFAULT '',
  priority TEXT DEFAULT 'Medium',
  due TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Not Started',
  remarks TEXT DEFAULT '',
  comments JSONB NOT NULL DEFAULT '[]'::jsonb,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at BIGINT DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS op_excellence.audit_logs (
  id TEXT PRIMARY KEY,
  action TEXT NOT NULL DEFAULT '',
  category TEXT DEFAULT '',
  details TEXT DEFAULT '',
  target TEXT DEFAULT '',
  severity TEXT DEFAULT 'INFO',
  diff TEXT DEFAULT '',
  actor TEXT DEFAULT '',
  timestamp_iso TEXT DEFAULT '',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS op_excellence.app_state_extras (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
