import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const ROOT = process.cwd();

const EXPECTED_TABLES = [
  'students',
  'admin_users',
  'academic_records',
  'semester_results',
  'subject_results',
  'skills',
  'student_skills',
  'certificates',
  'certificate_verification',
  'projects',
  'internships',
  'achievements',
  'extracurricular_activities',
  'companies',
  'placement_drives',
  'company_eligibility_criteria',
  'required_skills',
  'historical_placement_records',
  'student_applications',
];

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  const env = {};
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      env[trimmed.slice(0, eqIdx).trim()] = trimmed.slice(eqIdx + 1).trim();
    }
  }
  return env;
}

function walkFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

async function main() {
  console.log('=== Career Check | LNCT — Database, Auth & Security Verification ===\n');

  // 1. Check .gitignore & .env.local
  const gitignore = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
  const ignoresEnvLocal = gitignore.includes('.env.local') && gitignore.includes('.env');
  console.log(`[1] .gitignore protects .env & .env.local: ${ignoresEnvLocal ? 'PASS' : 'FAIL'}`);
  if (!ignoresEnvLocal) process.exitCode = 1;

  // 2. Check no service_role key or secret leaks in src/ or .env.local
  const srcFiles = walkFiles(path.join(ROOT, 'src'));
  let secretLeak = false;
  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8');
    if (/service_role/i.test(content)) {
      console.error(`SECRET LEAK DETECTED in ${file}`);
      secretLeak = true;
    }
  }
  const envLocalPath = path.join(ROOT, '.env.local');
  const envLocal = parseEnvFile(envLocalPath);
  if (Object.keys(envLocal).some((k) => /service_role/i.test(k))) {
    console.error('SECRET LEAK DETECTED in .env.local (service_role key must never be in .env.local)');
    secretLeak = true;
  }
  console.log(`[2] No service-role secrets exposed in client code or .env.local: ${!secretLeak ? 'PASS' : 'FAIL'}`);
  if (secretLeak) process.exitCode = 1;

  // 3. Static SQL audit: 16 tables + RLS + 0 fake data seeds
  const migrationsDir = path.join(ROOT, 'supabase', 'migrations');
  const sqlText = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((f) => fs.readFileSync(path.join(migrationsDir, f), 'utf8'))
    .join('\n');

  const missingTables = EXPECTED_TABLES.filter(
    (tbl) => !new RegExp(`CREATE TABLE public\\.${tbl}\\b`, 'i').test(sqlText)
  );
  const missingRls = EXPECTED_TABLES.filter(
    (tbl) => !new RegExp(`ALTER TABLE public\\.${tbl} ENABLE ROW LEVEL SECURITY`, 'i').test(sqlText)
  );

  // Check that migrations do NOT seed public tables outside function bodies
  const sqlWithoutFunctions = sqlText.replace(/\$\$[\s\S]*?\$\$/g, '');
  const seedInserts = [...sqlWithoutFunctions.matchAll(/INSERT INTO\s+([a-zA-Z0-9_.]+)/gi)]
    .map((m) => m[1])
    .filter((target) => target.startsWith('public.'));

  console.log(
    `[3] All ${EXPECTED_TABLES.length} relational tables defined in SQL migrations: ${
      missingTables.length === 0
        ? `PASS (${EXPECTED_TABLES.length}/${EXPECTED_TABLES.length})`
        : `FAIL (missing: ${missingTables.join(', ')})`
    }`
  );
  console.log(
    `[4] Row Level Security (RLS) enabled on all ${EXPECTED_TABLES.length} tables: ${
      missingRls.length === 0
        ? `PASS (${EXPECTED_TABLES.length}/${EXPECTED_TABLES.length})`
        : `FAIL (missing RLS: ${missingRls.join(', ')})`
    }`
  );
  console.log(
    `[5] Production migrations remain 100% empty (0 seeded public rows): ${
      seedInserts.length === 0 ? 'PASS' : `FAIL (found inserts into: ${seedInserts.join(', ')})`
    }`
  );

  if (missingTables.length || missingRls.length || seedInserts.length) {
    process.exitCode = 1;
  }

  // 4. Live Supabase Connection & RLS Verification (if .env.local has real project credentials)
  const url = envLocal.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const anonKey = envLocal.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
  const isConfigured =
    Boolean(url) &&
    Boolean(anonKey) &&
    !url.includes('your-project-id') &&
    !anonKey.includes('your-supabase-anon-key');

  if (!isConfigured) {
    console.log(
      '\n[6] Live Supabase Connection & Auth/RLS Test: SKIPPED (placeholder values in .env.local).\n' +
        '    -> Add your real VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local and re-run `npm run verify:supabase`.'
    );
    return;
  }

  const client = createClient(url, anonKey);
  const { error: authErr } = await client.auth.getSession();
  console.log(`[6] Live Supabase Auth endpoint reachable: ${!authErr ? 'PASS' : `FAIL (${authErr.message})`}`);

  // Unauthenticated (anon) read on students table MUST return 0 rows or permission error under RLS
  const { data: anonStudents, error: anonErr } = await client.from('students').select('id').limit(5);
  const rlsBlocksAnon = Boolean(anonErr) || (Array.isArray(anonStudents) && anonStudents.length === 0);
  console.log(`[7] Live RLS check on public.students (anon blocked / empty): ${rlsBlocksAnon ? 'PASS' : 'FAIL'}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
