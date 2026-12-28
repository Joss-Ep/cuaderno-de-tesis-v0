CREATE SCHEMA IF NOT EXISTS ars;

CREATE TABLE IF NOT EXISTS ars.admin (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  username text NOT NULL CHECK (username ~ '^[a-z0-9_][a-z0-9_.-]{2,39}$'),
  name text NOT NULL,
  email text NOT NULL DEFAULT '',
  password_hash text NOT NULL,
  revision integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ars.sessions (
  token_hash text PRIMARY KEY,
  admin_id boolean NOT NULL DEFAULT true REFERENCES ars.admin(singleton) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiration_idx ON ars.sessions(expires_at);

CREATE TABLE IF NOT EXISTS ars.auth_attempts (
  scope text PRIMARY KEY,
  attempts integer NOT NULL,
  reset_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS ars.services (
  slug text PRIMARY KEY CHECK (slug ~ '^[a-z][a-z0-9_-]{1,63}$' AND slug <> 'otro'),
  category text NOT NULL CHECK (category IN ('proyecto', 'integral', 'datos', 'cierre')),
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 50),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 100),
  description text NOT NULL CHECK (char_length(description) BETWEEN 1 AND 500),
  cta text NOT NULL CHECK (char_length(cta) BETWEEN 1 AND 60),
  active boolean NOT NULL DEFAULT true,
  position integer NOT NULL DEFAULT 100 CHECK (position BETWEEN 1 AND 9999),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ars.projects (
  id uuid PRIMARY KEY,
  title text NOT NULL,
  client text NOT NULL,
  contact text NOT NULL DEFAULT '',
  university text NOT NULL DEFAULT '',
  career text NOT NULL DEFAULT '',
  status text NOT NULL CHECK (status IN ('consulta', 'cotizado', 'en_curso', 'revision', 'cerrado')),
  due_date date,
  service_slug text REFERENCES ars.services(slug),
  notes text NOT NULL DEFAULT '',
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS projects_followup_idx ON ars.projects(archived, status, updated_at DESC);
