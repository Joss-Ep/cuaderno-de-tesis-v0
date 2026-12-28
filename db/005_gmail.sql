CREATE TABLE IF NOT EXISTS ars.gmail_connection (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  sender text NOT NULL,
  refresh_token_enc text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ars.gmail_flow (
  state_hash text PRIMARY KEY,
  session_hash text NOT NULL REFERENCES ars.sessions(token_hash) ON DELETE CASCADE,
  verifier text NOT NULL,
  expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS ars.gmail_deliveries (
  id uuid PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES ars.projects(id),
  recipient text NOT NULL,
  subject text NOT NULL,
  state text NOT NULL CHECK (state IN ('en_proceso', 'enviado', 'rechazado', 'por_verificar')),
  provider_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);
