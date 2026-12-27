'use strict';

/**
 * Starts Strapi on a throwaway SQLite database for tests, never the one in .env.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const DB = '.tmp/feature-test.db';
const PORT = 14338;
const secret = () => crypto.randomBytes(16).toString('base64');

Object.assign(process.env, {
  NODE_ENV: 'development',
  DATABASE_CLIENT: 'sqlite',
  DATABASE_FILENAME: DB,
  DATABASE_URL: '',
  HOST: '127.0.0.1',
  PORT: String(PORT),
  APP_KEYS: `${secret()},${secret()}`,
  API_TOKEN_SALT: secret(),
  ADMIN_JWT_SECRET: secret(),
  TRANSFER_TOKEN_SALT: secret(),
  JWT_SECRET: secret(),
  ENCRYPTION_KEY: secret(),
  ADMIN_USER_IDS: '1',
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: '1',
  SMTP_USERNAME: 'test@example.com',
  SMTP_PASSWORD: 'test',
  STRAPI_TELEMETRY_DISABLED: 'true',
});

const removeDb = () => fs.rmSync(path.join(root, DB), { force: true });

let passed = 0;
const failures = [];

function check(name, ok, detail) {
  if (ok) passed += 1;
  else failures.push(name);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  (${detail})`}`);
}

async function api(token, method, url, body) {
  const res = await fetch(`http://127.0.0.1:${PORT}/api${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json, message: json?.error?.message };
}

/** Ticks every permission on the Authenticated and Public roles, like the live site had. */
async function allowEverything(strapi) {
  const roles = strapi.db.query('plugin::users-permissions.role');
  const permissions = strapi.db.query('plugin::users-permissions.permission');
  const actions = Object.keys(strapi.contentTypes)
    .filter((uid) => uid.startsWith('api::'))
    .flatMap((uid) => ['find', 'findOne', 'create', 'update', 'delete'].map((a) => `${uid}.${a}`));
  for (const a of ['me', 'find', 'findOne', 'count', 'create', 'update', 'destroy']) {
    actions.push(`plugin::users-permissions.user.${a}`);
  }
  for (const type of ['authenticated', 'public']) {
    const role = await roles.findOne({ where: { type } });
    for (const action of actions) {
      if (!(await permissions.findOne({ where: { action, role: role.id } }))) {
        await permissions.create({ data: { action, role: role.id } });
      }
    }
  }
}

async function makeUser(strapi, username) {
  const role = await strapi.db.query('plugin::users-permissions.role').findOne({ where: { type: 'authenticated' } });
  const user = await strapi.plugin('users-permissions').service('user').add({
    username, email: `${username}@example.com`, password: 'Password123', provider: 'local', confirmed: true, role: role.id,
  });
  return { id: user.id, username, jwt: strapi.plugin('users-permissions').service('jwt').issue({ id: user.id }) };
}

async function makeServerToken(strapi, permissions) {
  const token = await strapi.service('admin::api-token').create({
    name: `test-${Date.now()}`, description: '', type: 'custom', lifespan: null, permissions,
  });
  return token.accessKey;
}

async function makeFile(strapi, name) {
  return strapi.db.query('plugin::upload.file').create({
    data: { name: `${name}.png`, hash: name, ext: '.png', mime: 'image/png', size: 1, url: `/uploads/${name}.png`, provider: 'local' },
  });
}

async function runTests(tests) {
  fs.mkdirSync(path.join(root, '.tmp'), { recursive: true });
  removeDb();
  process.chdir(root);
  try {
    const { createStrapi, compileStrapi } = require('@strapi/strapi');
    const app = await createStrapi({ ...(await compileStrapi()), serveAdminPanel: false }).load();
    app.log.level = 'silent';
    if (app.config.get('database.connection.client') !== 'sqlite') throw new Error('Refusing to run: not a local test database.');
    console.error = () => {};
    await app.server.mount();
    await new Promise((resolve) => app.server.listen(PORT, '127.0.0.1', resolve));
    // What Strapi gave the Authenticated role by itself, before the test ticks everything
    const role = await app.db.query('plugin::users-permissions.role').findOne({ where: { type: 'authenticated' }, populate: ['permissions'] });
    app.bootPermissions = new Set(role.permissions.map((p) => p.action));
    await allowEverything(app);
    await tests(app);
  } catch (error) {
    removeDb();
    console.log(`\nThe test couldn't run: ${error.stack || error.message}`);
    process.exit(1);
  }
  removeDb();
  console.log(`\n${passed} passed, ${failures.length} failed`);
  process.exit(failures.length ? 1 : 0);
}

/**
 * Loads one of the website's server-side services (TypeScript) so it can be tested against
 * this Strapi. Returns null when the website's packages aren't installed.
 */
function loadWebsiteService(relativePath) {
  const repo = path.join(root, '..');
  let ts;
  try {
    ts = require(path.join(repo, 'node_modules/typescript'));
  } catch {
    return null;
  }
  process.env.STRAPI_URL = `http://127.0.0.1:${PORT}`;
  const Module = require('module');
  const cache = new Map();
  const load = (file) => {
    if (cache.has(file)) return cache.get(file).exports;
    const source = fs.readFileSync(file, 'utf8');
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    });
    const mod = new Module(file);
    cache.set(file, mod);
    const localRequire = (request) => {
      if (request === 'server-only') return {};
      let target = request.startsWith('@/') ? path.join(repo, request.slice(2)) : request.startsWith('.') ? path.resolve(path.dirname(file), request) : null;
      if (!target) return require(request);
      for (const ext of ['', '.ts', '.tsx', '/index.ts']) {
        if (fs.existsSync(target + ext) && fs.statSync(target + ext).isFile()) return load(target + ext);
      }
      throw new Error(`Can't find ${request} from ${file}`);
    };
    new Function('exports', 'require', 'module', '__filename', '__dirname', outputText)(mod.exports, localRequire, mod, file, path.dirname(file));
    return mod.exports;
  };
  return load(path.join(repo, relativePath));
}

module.exports = { api, check, loadWebsiteService, makeUser, makeServerToken, makeFile, runTests };
