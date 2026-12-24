CREATE TABLE IF NOT EXISTS tasks (
  id uuid PRIMARY KEY,
  title text NOT NULL,
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'tracker_ro') THEN
    CREATE ROLE tracker_ro LOGIN PASSWORD 'tracker_ro';
  END IF;
END
$$;

GRANT CONNECT ON DATABASE tracker TO tracker_ro;
GRANT USAGE ON SCHEMA public TO tracker_ro;
GRANT SELECT ON TABLE tasks TO tracker_ro;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO tracker_ro;
