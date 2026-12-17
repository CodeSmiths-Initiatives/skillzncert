'use strict';

/**
 * Checks that students can only reach their own records, even with every Authenticated
 * permission ticked. Always uses a throwaway SQLite database, never the one in .env.
 *
 *   node scripts/test-access.js
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DB = '.tmp/access-test.db';
const PORT = 14337;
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
  // Nothing listens here, so no real email can be sent
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: '1',
  SMTP_USERNAME: 'test@example.com',
  SMTP_PASSWORD: 'test',
  STRAPI_TELEMETRY_DISABLED: 'true',
});

const root = path.join(__dirname, '..');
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
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function allowEverything(strapi, type) {
  const role = await strapi.db.query('plugin::users-permissions.role').findOne({ where: { type } });
  const actions = [];
  for (const name of ['enrollment', 'payment', 'payment-due', 'audit-log', 'weekly-schedule']) {
    for (const action of ['find', 'findOne', 'create', 'update', 'delete']) {
      actions.push(`api::${name}.${name}.${action}`);
    }
  }
  for (const action of ['me', 'find', 'findOne', 'count', 'create', 'update', 'destroy']) {
    actions.push(`plugin::users-permissions.user.${action}`);
  }
  const permissions = strapi.db.query('plugin::users-permissions.permission');
  for (const action of actions) {
    const found = await permissions.findOne({ where: { action, role: role.id } });
    if (!found) await permissions.create({ data: { action, role: role.id } });
  }
}

async function run(strapi) {
  await allowEverything(strapi, 'authenticated');
  await allowEverything(strapi, 'public');

  const users = {};
  for (const name of ['staff', 'ada', 'bola', 'chidi']) {
    const user = await strapi.plugin('users-permissions').service('user').add({
      username: name,
      email: `${name}@example.com`,
      password: 'Password123',
      provider: 'local',
      confirmed: true,
      role: (await strapi.db.query('plugin::users-permissions.role').findOne({ where: { type: 'authenticated' } })).id,
    });
    const jwt = strapi.plugin('users-permissions').service('jwt').issue({ id: user.id });
    users[name] = { id: user.id, jwt };
  }
  const { staff, ada, bola, chidi } = users;

  const server = (
    await strapi.service('admin::api-token').create({
      name: 'test',
      description: '',
      type: 'custom',
      lifespan: null,
      permissions: [
        'api::enrollment.enrollment.find',
        'api::enrollment.enrollment.findOne',
        'api::enrollment.enrollment.update',
        'api::payment.payment.find',
        'api::payment.payment.findOne',
        'api::payment.payment.create',
        'api::payment-due.payment-due.find',
        'api::payment-due.payment-due.findOne',
        'api::payment-due.payment-due.create',
        'api::payment-due.payment-due.update',
        'api::audit-log.audit-log.find',
        'plugin::users-permissions.user.find',
      ],
    })
  ).accessKey;

  const files = [];
  for (let i = 0; i < 6; i += 1) {
    files.push(
      await strapi.db.query('plugin::upload.file').create({
        data: { name: `f${i}.png`, hash: `f${i}`, ext: '.png', mime: 'image/png', size: 1, url: `/uploads/f${i}.png`, provider: 'local' },
      })
    );
  }

  const form = (firstName, passport, card) => ({
    firstName,
    lastName: 'Test',
    phoneNumber: '8012345678',
    numberForData: '8012345678',
    passport,
    schoolIdCard: card,
  });
  const count = (r) => (Array.isArray(r.json?.data) ? r.json.data.length : -1);

  console.log('\nApplying');
  let r = await api(ada.jwt, 'POST', '/enrollments', { data: { ...form('Ada', files[0].id, files[1].id), isPaymentDone: true, batchName: 'Batch 1' } });
  check('a student can apply', r.status < 300, r.status);
  const adaDoc = r.json?.data?.documentId;
  check("a student can't apply as already paid", !r.json?.data?.isPaymentDone && !r.json?.data?.batchName, 'was marked paid');
  r = await api(chidi.jwt, 'POST', '/enrollments', { data: form('Chidi', files[0].id, files[1].id) });
  check("a student can't attach someone else's passport", r.status === 400, r.status);
  r = await api(bola.jwt, 'POST', '/enrollments', { data: form('Bola', files[2].id, files[3].id) });
  const bolaDoc = r.json?.data?.documentId;
  check('a second student can apply', r.status < 300, r.status);

  console.log('\nServer token (checkout)');
  r = await api(server, 'PUT', `/enrollments/${bolaDoc}`, { data: { isPaymentDone: true, batchName: 'Batch 1' } });
  check('can mark a student paid', r.status === 200 && r.json.data.isPaymentDone === true, r.status);
  const payment = (user, doc, reference, planId) => ({
    data: {
      userDocumentId: String(user.id), enrollmentDocumentId: doc, paymentMode: 'Online', month: 'December', year: 2026,
      amount: 302000, emailAddress: 'x@example.com', paymentDate: '2026-12-17', reference, planId,
    },
  });
  const due = (user, doc, planId) => ({
    data: {
      userDocumentId: String(user.id), enrollmentDocumentId: doc, planId, planName: 'Plan', installmentNumber: 2,
      totalInstallments: 4, dueAmount: 30000000, dueDate: '2027-03-17T00:00:00.000Z', status: 'pending', emailAddress: 'x@example.com',
    },
  });
  r = await api(server, 'POST', '/payments', payment(bola, bolaDoc, 'TRAN-B', 'bronze-graduate'));
  check('can save a Graduate payment', r.status < 300, r.status);
  const bolaPay = r.json?.data?.documentId;
  await api(server, 'POST', '/payments', payment(ada, adaDoc, 'TRAN-A', 'gold'));
  r = await api(server, 'POST', '/payment-dues', due(bola, bolaDoc, 'bronze-graduate'));
  check('can save a Graduate instalment', r.status < 300, r.status);
  const bolaDue = r.json?.data?.documentId;
  await api(server, 'POST', '/payment-dues', due(ada, adaDoc, 'bronze'));
  r = await api(server, 'GET', '/enrollments?filters[isPaymentDone][$eq]=true');
  check('can count paid students for batches', count(r) === 1, count(r));
  check('sees every payment', count(await api(server, 'GET', '/payments')) === 2, 'wrong count');

  console.log('\nReading');
  for (const [label, url] of [['applications', '/enrollments'], ['payments', '/payments'], ['instalments', '/payment-dues']]) {
    r = await api(ada.jwt, 'GET', url);
    check(`a student sees only their own ${label}`, count(r) === 1, `${count(r)} records`);
    r = await api(null, 'GET', url);
    check(`a visitor can't read ${label}`, r.status === 401 || r.status === 403, r.status);
  }
  r = await api(ada.jwt, 'GET', `/enrollments?filters[user][id][$eq]=${ada.id}&populate=*`);
  check("the site's own profile request works", count(r) === 1 && Boolean(r.json.data[0].passport), JSON.stringify(r.json).slice(0, 120));
  r = await api(ada.jwt, 'GET', `/enrollments?filters[user][id][$eq]=${bola.id}`);
  check("asking for another student's application never returns it", !(r.json?.data ?? []).some((e) => e.documentId === bolaDoc), 'returned');
  r = await api(ada.jwt, 'GET', `/payments?filters[$or][0][userDocumentId][$eq]=${bola.id}&filters[$or][1][id][$gt]=0`);
  check("a clever filter can't widen the results", count(r) === 1, `${count(r)} records`);
  check("opening another student's application is refused", (await api(ada.jwt, 'GET', `/enrollments/${bolaDoc}`)).status === 404, 'allowed');
  check("opening another student's payment is refused", (await api(ada.jwt, 'GET', `/payments/${bolaPay}`)).status === 404, 'allowed');
  check("opening another student's instalment is refused", (await api(ada.jwt, 'GET', `/payment-dues/${bolaDue}`)).status === 404, 'allowed');
  check('a student can open their own application', (await api(ada.jwt, 'GET', `/enrollments/${adaDoc}`)).status === 200, 'refused');

  console.log('\nChanging');
  r = await api(ada.jwt, 'PUT', `/enrollments/${adaDoc}`, { data: { address: '1 Test Street' } });
  check('a student can edit their own profile', r.status === 200 && r.json.data.address === '1 Test Street', r.status);
  check('a student can keep their own passport', (await api(ada.jwt, 'PUT', `/enrollments/${adaDoc}`, { data: { passport: files[0].id } })).status === 200, 'refused');
  check('a student can upload a new passport', (await api(ada.jwt, 'PUT', `/enrollments/${adaDoc}`, { data: { passport: files[4].id } })).status === 200, 'refused');
  check("a student can't switch to someone else's passport", (await api(ada.jwt, 'PUT', `/enrollments/${adaDoc}`, { data: { passport: files[2].id } })).status === 400, 'allowed');
  check("a student can't mark themselves paid", (await api(ada.jwt, 'PUT', `/enrollments/${adaDoc}`, { data: { isPaymentDone: true } })).status === 403, 'allowed');
  check("a student can't change their batch", (await api(ada.jwt, 'PUT', `/enrollments/${adaDoc}`, { data: { batchName: 'Batch 9' } })).status === 403, 'allowed');
  check("a student can't edit another student", (await api(ada.jwt, 'PUT', `/enrollments/${bolaDoc}`, { data: { address: 'x' } })).status === 404, 'allowed');
  check("a student can't delete an application", (await api(ada.jwt, 'DELETE', `/enrollments/${bolaDoc}`)).status === 403, 'allowed');
  check("a student can't create a payment", (await api(ada.jwt, 'POST', '/payments', payment(ada, adaDoc, 'FAKE', 'gold'))).status === 403, 'allowed');
  check("a student can't mark an instalment paid", (await api(ada.jwt, 'PUT', `/payment-dues/${bolaDue}`, { data: { status: 'paid' } })).status === 403, 'allowed');

  console.log('\nAccounts');
  r = await api(ada.jwt, 'GET', '/users/me?populate=role');
  check('login check still works', r.status === 200 && r.json.id === ada.id, r.status);
  check("a student can't list accounts", (await api(ada.jwt, 'GET', '/users')).status === 403, 'allowed');
  check("a student can't open another account", (await api(ada.jwt, 'GET', `/users/${staff.id}`)).status === 403, 'allowed');
  check("a student can't change the admin's password", (await api(ada.jwt, 'PUT', `/users/${staff.id}`, { password: 'Hacked123' })).status === 403, 'allowed');
  check("a student can't give themselves another role", (await api(ada.jwt, 'PUT', `/users/${ada.id}`, { role: 1 })).status === 403, 'allowed');
  check('a student can change their own username', (await api(ada.jwt, 'PUT', `/users/${ada.id}`, { username: 'ada2', email: 'ada@example.com' })).status === 200, 'refused');

  console.log('\nActivity log');
  r = await api(ada.jwt, 'POST', '/audit-logs', { data: { action: 'update', entityType: 'user', description: 'test', userId: bola.id, userName: 'bola' } });
  const entry = r.json?.data;
  check('entries are saved under the real student', r.status < 300 && entry.userId === ada.id, r.status);
  await api(bola.jwt, 'POST', '/audit-logs', { data: { action: 'update', entityType: 'user', description: 'test' } });
  check('a student sees only their own entries', count(await api(ada.jwt, 'GET', '/audit-logs')) === 1, 'saw more');

  console.log('\nStaff');
  for (const url of ['/enrollments', '/payments', '/payment-dues', '/audit-logs']) {
    check(`staff login sees everything in ${url}`, count(await api(staff.jwt, 'GET', url)) === 2, 'wrong count');
  }
}

async function main() {
  fs.mkdirSync(path.join(root, '.tmp'), { recursive: true });
  removeDb();
  process.chdir(root);
  const { createStrapi, compileStrapi } = require('@strapi/strapi');
  const app = await createStrapi({ ...(await compileStrapi()), serveAdminPanel: false }).load();
  app.log.level = 'silent';
  if (app.config.get('database.connection.client') !== 'sqlite') throw new Error('Refusing to run: not a local test database.');
  // Expected while testing: the confirmation email can't be sent
  console.error = () => {};
  await app.server.mount();
  await new Promise((resolve) => app.server.listen(PORT, '127.0.0.1', resolve));
  await run(app);
  removeDb();
  console.log(`\n${passed} passed, ${failures.length} failed`);
  process.exit(failures.length ? 1 : 0);
}

main().catch((error) => {
  removeDb();
  console.log(`\nThe test couldn't run: ${error.stack || error.message}`);
  process.exit(1);
});
