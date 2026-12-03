#!/usr/bin/env node
// Builds the server's .env from a GitHub environment, for the deploy workflow:
//   ENV_VARS='${{ toJSON(vars) }}' SECRET_JWT_SECRET='${{ secrets.JWT_SECRET }}' … \
//     node scripts/build-env-file.mjs > app.env
// Every variable (all of them, from toJSON(vars)) and every SECRET_<NAME> environment variable
// (secrets are listed one by one in the workflow: GitHub flags a workflow that dumps all of them
// with toJSON(secrets) as malicious) becomes a NAME='value' line, readable by systemd's
// EnvironmentFile and by bash `source`. Empty secrets (not set in GitHub) are skipped, and so
// are the connection variables (VPS_*).
// Prints only the variable names to stderr, never the values. Exits 1 (writing nothing) when
// a required variable is missing, a name is both a variable and a secret, or a value cannot be
// written safely.

const REQUIRED = ['DATABASE_URL', 'JWT_SECRET', 'APP_URL', 'UPLOADS_DIR'];
const EXCLUDED = /^VPS_/;
const SECRET_PREFIX = 'SECRET_';
const VALID_NAME = /^[A-Z_][A-Z0-9_]*$/;

const parse = (name) => {
  try {
    return JSON.parse(process.env[name] || '{}');
  } catch {
    throw new Error(`${name} is not valid JSON`);
  }
};

const fail = (message) => {
  console.error(`build-env-file: ${message}`);
  process.exit(1);
};

let vars;
try {
  vars = parse('ENV_VARS');
} catch (error) {
  fail(error.message);
}

const secrets = Object.fromEntries(
  Object.entries(process.env)
    .filter(([name, value]) => name.startsWith(SECRET_PREFIX) && value)
    .map(([name, value]) => [name.slice(SECRET_PREFIX.length), value]),
);

const errors = [];
const entries = new Map();
for (const [source, values] of [['variable', vars], ['secret', secrets]]) {
  for (const [name, value] of Object.entries(values)) {
    if (EXCLUDED.test(name)) continue;
    if (!VALID_NAME.test(name)) errors.push(`${name}: not a valid variable name`);
    else if (entries.has(name)) errors.push(`${name}: set both as a variable and as a secret`);
    else if (/['\r\n]/.test(value)) errors.push(`${name} (${source}): contains a quote or a line break`);
    else entries.set(name, value);
  }
}

for (const name of REQUIRED) {
  if (!entries.get(name)) errors.push(`${name}: required, missing or empty`);
}

// next.config.ts reads APP_URL at build time: the build and the server must agree.
const buildAppUrl = process.env.APP_URL;
if (buildAppUrl && entries.has('APP_URL') && entries.get('APP_URL') !== buildAppUrl) {
  errors.push(`APP_URL: differs from the one used for the build (${buildAppUrl})`);
}

if (errors.length > 0) fail(`\n  ${errors.join('\n  ')}`);

const names = [...entries.keys()].sort();
process.stdout.write(names.map((name) => `${name}='${entries.get(name)}'\n`).join(''));
console.error(`build-env-file: ${names.length} variables: ${names.join(', ')}`);
