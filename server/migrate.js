'use strict';

const { readdir, readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { Client } = require('pg');

const directory = join(__dirname, '..', 'db');

async function migrate() {
  const connectionString = process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;
  if (!connectionString) throw new Error('Configura MIGRATION_DATABASE_URL o DATABASE_URL.');
  const client = new Client({ connectionString, connectionTimeoutMillis: 10000 });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('ars-quaerendi-migrations'))");
    await client.query('CREATE SCHEMA IF NOT EXISTS ars');
    await client.query('CREATE TABLE IF NOT EXISTS ars.migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    const applied = new Set((await client.query('SELECT name FROM ars.migrations')).rows.map(row => row.name));
    const files = (await readdir(directory)).filter(name => /^\d+_.+\.sql$/.test(name)).sort();
    for (const file of files) {
      if (applied.has(file)) continue;
      await client.query(await readFile(join(directory, file), 'utf8'));
      await client.query('INSERT INTO ars.migrations (name) VALUES ($1)', [file]);
    }
    await client.query('COMMIT');
    console.log('Migraciones de Ars Quaerendi al día.');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

migrate().catch(error => {
  console.error('No se pudieron aplicar las migraciones.', error.code || error.message);
  process.exitCode = 1;
});
