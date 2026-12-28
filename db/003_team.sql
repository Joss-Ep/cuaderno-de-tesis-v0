CREATE TABLE IF NOT EXISTS ars.members (
  id uuid PRIMARY KEY,
  username text UNIQUE NOT NULL CHECK (username ~ '^[a-z0-9_][a-z0-9_.-]{2,39}$'),
  name text NOT NULL,
  email text NOT NULL DEFAULT '',
  password_hash text NOT NULL,
  revision integer NOT NULL DEFAULT 1,
  active boolean NOT NULL DEFAULT true,
  must_change boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE ars.sessions ADD COLUMN IF NOT EXISTS member_id uuid REFERENCES ars.members(id);
ALTER TABLE ars.sessions ALTER COLUMN admin_id DROP NOT NULL;
ALTER TABLE ars.sessions ADD CONSTRAINT sessions_account_check CHECK (
  (admin_id IS TRUE AND member_id IS NULL) OR (admin_id IS NULL AND member_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS sessions_member_idx ON ars.sessions(member_id);
