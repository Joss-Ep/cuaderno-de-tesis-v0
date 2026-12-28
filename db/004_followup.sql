ALTER TABLE ars.projects
  ADD COLUMN IF NOT EXISTS assignee_id uuid REFERENCES ars.members(id),
  ADD COLUMN IF NOT EXISTS priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('baja', 'normal', 'alta')),
  ADD COLUMN IF NOT EXISTS next_action text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS next_date date,
  ADD COLUMN IF NOT EXISTS client_email text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS price_cents integer NOT NULL DEFAULT 0 CHECK (price_cents >= 0),
  ADD COLUMN IF NOT EXISTS paid_cents integer NOT NULL DEFAULT 0 CHECK (paid_cents >= 0),
  ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 1,
  ADD CONSTRAINT projects_payments_check CHECK (paid_cents <= price_cents);

CREATE INDEX IF NOT EXISTS projects_owner_idx ON ars.projects(assignee_id) WHERE NOT archived;
CREATE INDEX IF NOT EXISTS projects_due_idx ON ars.projects(due_date) WHERE NOT archived AND status <> 'cerrado';
CREATE INDEX IF NOT EXISTS projects_next_idx ON ars.projects(next_date) WHERE NOT archived AND status <> 'cerrado';

CREATE TABLE IF NOT EXISTS ars.project_activity (
  id uuid PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES ars.projects(id),
  actor text NOT NULL,
  action text NOT NULL CHECK (action IN ('creacion', 'actualizacion', 'archivo', 'restauracion', 'nota', 'correo')),
  detail text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS project_activity_history_idx ON ars.project_activity(project_id, created_at DESC);
