'use strict';

/**
 * Checks the new features' backend. Throwaway database, never the live one.
 *   node scripts/test-features.js
 */

const { api, check, loadWebsiteService, makeUser, makeFile, runTests } = require('./test-server');

const count = (r) => (Array.isArray(r.json?.data) ? r.json.data.length : -1);

async function applicationFields(strapi) {
  console.log('\nModule 1: application fields');
  const ada = await makeUser(strapi, 'ada');
  const passport = await makeFile(strapi, 'p1');
  const card = await makeFile(strapi, 'c1');
  const letter = await makeFile(strapi, 'l1');
  const base = { lastName: 'Test', phoneNumber: '8012345678', numberForData: '8012345678', passport: passport.id, schoolIdCard: card.id };

  // The form sends empty strings for optional fields and days as a comma list
  let r = await api(ada.jwt, 'POST', '/enrollments', {
    data: {
      ...base, firstName: "Ade-Ola", highestQualification: 'HND', classMode: 'Hybrid', preferredTime: 'Evening Batch',
      preferredDays: 'Mon,Wed,Sat', preferredStartDate: '2027-01-20', dateOfBirth: '', placementLetter: letter.id,
    },
  });
  check('the redesigned form is accepted', r.status < 300, `${r.status} ${r.message}`);
  const doc = r.json?.data?.documentId;
  r = await api(ada.jwt, 'GET', `/enrollments/${doc}?populate=placementLetter`);
  const e = r.json?.data ?? {};
  check('days are saved as a list', JSON.stringify(e.preferredDays) === '["Mon","Wed","Sat"]', JSON.stringify(e.preferredDays));
  check('class mode, time and qualification are saved', e.classMode === 'Hybrid' && e.preferredTime === 'Evening Batch' && e.highestQualification === 'HND', JSON.stringify(e));
  check('the start date is saved', e.preferredStartDate === '2027-01-20', e.preferredStartDate);
  check('an empty date of birth is left blank', e.dateOfBirth == null, e.dateOfBirth);
  check('the placement letter is attached', e.placementLetter?.id === letter.id, JSON.stringify(e.placementLetter));

  const bad = async (name, data, expect) => {
    const res = await api(ada.jwt, 'PUT', `/enrollments/${doc}`, { data });
    check(name, res.status === 400 && (!expect || res.message === expect), `${res.status} ${res.message}`);
  };
  await bad('one preferred day is refused', { preferredDays: 'Mon' }, 'Choose at least 2 preferred days.');
  await bad('an unknown day is refused', { preferredDays: ['Mon', 'Sun'] }, 'Choose your preferred days from Monday to Saturday.');
  await bad('a made-up date is refused', { preferredStartDate: '2027-02-31' }, 'Enter a valid start date.');
  await bad('an applicant under 14 is refused', { dateOfBirth: '2020-05-01' }, 'Applicants must be at least 14 years old.');
  await bad('an unknown class mode is refused', { classMode: 'Weekend' });

  r = await api(ada.jwt, 'PUT', `/enrollments/${doc}`, { data: { firstName: "O'Brien", lastName: 'Adeyemi-Cole', dateOfBirth: '2001-03-14' } });
  check("names like O'Brien and Adeyemi-Cole are accepted", r.status === 200, `${r.status} ${r.message}`);
  await bad('a name with a space is refused', { firstName: 'Ade Ola' });
  await bad('a name ending in a hyphen is refused', { firstName: 'Ade-' });

  const bola = await makeUser(strapi, 'bola');
  r = await api(bola.jwt, 'POST', '/enrollments', { data: { ...base, firstName: 'Bola', passport: (await makeFile(strapi, 'p2')).id, schoolIdCard: (await makeFile(strapi, 'c2')).id, placementLetter: letter.id } });
  check("a student can't attach someone else's placement letter", r.status === 400, r.status);

  const chidi = await makeUser(strapi, 'chidi');
  r = await api(chidi.jwt, 'POST', '/enrollments', { data: { ...base, firstName: 'Chidi', passport: (await makeFile(strapi, 'p3')).id, schoolIdCard: (await makeFile(strapi, 'c3')).id } });
  check('the old form (without the new fields) still works', r.status < 300, `${r.status} ${r.message}`);
  check('students still only see their own application', count(await api(chidi.jwt, 'GET', '/enrollments')) === 1, 'saw more');
}

async function announcements(strapi) {
  console.log('\nModule 2: announcements');
  const perms = ['find', 'create', 'delete'].map((a) => `api::announcement.announcement.${a}`);
  check('Strapi gives students the announcement permissions by itself', perms.every((p) => strapi.bootPermissions.has(p)), 'missing');

  const staff = await makeUser(strapi, 'staff2');
  // Staff are matched by user id (ADMIN_USER_IDS); make this one id 1 for the test
  process.env.ADMIN_USER_IDS = String(staff.id);
  const dele = await makeUser(strapi, 'dele');
  const efe = await makeUser(strapi, 'efe');

  const post = (token, data) => api(token, 'POST', '/announcements', { data });
  let r = await post(dele.jwt, { title: 'Fake news', body: 'Classes are cancelled forever.', category: 'general', priority: 'urgent', audience: 'all' });
  check("a student can't post an announcement", r.status === 403, r.status);
  r = await api(null, 'GET', '/announcements');
  check("a visitor can't read announcements", r.status === 401 || r.status === 403, r.status);

  const service = loadWebsiteService('lib/services/announcement.service.ts');
  if (!service) {
    console.log('  (website packages not installed: skipping the website service checks)');
    return;
  }
  const a1 = await service.createAnnouncement(staff.jwt, { title: 'Lab on Saturday', body: 'Bring your laptop with Packet Tracer.', category: 'class', priority: 'important', pinned: false, audience: 'all' });
  const a2 = await service.createAnnouncement(staff.jwt, { title: 'SIWES letters', body: 'Bring your placement letter to the office.', category: 'general', priority: 'normal', pinned: false, audience: 'siwes' });
  const a3 = await service.createAnnouncement(staff.jwt, { title: 'Online class link', body: 'The class link has moved, check your email.', category: 'class', priority: 'normal', pinned: false, audience: 'online' });
  check('staff can post announcements', Boolean(a1.id && a2.id && a3.id), 'failed');
  await service.setAnnouncementPinned(staff.jwt, a2.id, true);

  let list = await service.fetchAnnouncements(dele.jwt, dele.id, 'siwes');
  check('a SIWES student sees "all" and SIWES posts only', list.length === 2 && !list.some((a) => a.id === a3.id), list.map((a) => a.title).join(', '));
  check('pinned posts come first', list[0].id === a2.id, list[0]?.title);
  check('important posts are flagged', list.find((a) => a.id === a1.id)?.important === true, 'not flagged');
  check('nothing is read yet', list.every((a) => !a.read), 'some read');

  await service.markAnnouncementRead(dele.jwt, dele.id, a1.id);
  await service.markAnnouncementRead(dele.jwt, dele.id, a1.id);
  list = await service.fetchAnnouncements(dele.jwt, dele.id, 'siwes');
  check('marking read works, and marking twice is fine', list.find((a) => a.id === a1.id)?.read === true, 'not read');
  const efeList = await service.fetchAnnouncements(efe.jwt, efe.id, 'online');
  check("one student's read marks don't affect another", efeList.find((a) => a.id === a1.id)?.read === false, 'shared');
  r = await api(efe.jwt, 'GET', '/announcement-reads');
  check("a student can't see other students' read marks", Array.isArray(r.json?.data) && r.json.data.length === 0, JSON.stringify(r.json).slice(0, 80));
  r = await api(efe.jwt, 'POST', '/announcement-reads', { data: { announcement: a1.id, user: dele.id } });
  const mark = await strapi.db.query('api::announcement-read.announcement-read').findOne({ where: { id: r.json?.data?.id }, populate: ['user'] });
  check("a student can't mark read for someone else", mark?.user?.id === efe.id, mark?.user?.id);

  r = await api(dele.jwt, 'DELETE', `/announcements/${a1.id}`);
  check("a student can't delete an announcement", r.status === 403, r.status);
  check('staff can delete an announcement', (await service.deleteAnnouncement(staff.jwt, a1.id)) === true, 'failed');
  check('deleting a missing one is handled', (await service.deleteAnnouncement(staff.jwt, a1.id)) === false, 'threw');
  const reads = await strapi.db.query('api::announcement-read.announcement-read').count({});
  check('its read marks are removed too', reads === 0, `${reads} left`);
  check('pinning a missing one is handled', (await service.setAnnouncementPinned(staff.jwt, a1.id, true)) === null, 'threw');
  check('staff see every announcement', (await service.fetchAllAnnouncements(staff.jwt)).length === 2, 'wrong count');
  process.env.ADMIN_USER_IDS = '1';
}

async function supportTickets(strapi) {
  console.log('\nModule 3: support tickets');
  const perms = ['find', 'create', 'reply'].map((a) => `api::support-ticket.support-ticket.${a}`);
  check('Strapi gives students the ticket permissions by itself', perms.every((p) => strapi.bootPermissions.has(p)), 'missing');

  const staff = await makeUser(strapi, 'staff3');
  process.env.ADMIN_USER_IDS = String(staff.id);
  const fola = await makeUser(strapi, 'fola');
  const gbenga = await makeUser(strapi, 'gbenga');

  let r = await api(null, 'POST', '/support-tickets', { data: { subject: 'Hello there', category: 'other', message: 'Anybody here to help?' } });
  check("a visitor can't open a ticket", r.status === 401 || r.status === 403, r.status);
  r = await api(fola.jwt, 'POST', '/support-tickets', { data: { subject: 'Hi', category: 'other', message: 'short' } });
  check('a too-short ticket gets a readable message', r.status === 400 && /subject/.test(r.message), `${r.status} ${r.message}`);

  const service = loadWebsiteService('lib/services/support-ticket.service.ts');
  if (!service) {
    console.log('  (website packages not installed: skipping the website service checks)');
    return;
  }
  const t1 = await service.createTicket(fola.jwt, fola.id, { subject: 'Free data not received', category: 'data', message: 'My December data bundle has not arrived yet.' });
  check('a student can open a ticket', t1.status === 'open' && t1.messages.length === 1 && t1.messages[0].from === 'student', JSON.stringify(t1).slice(0, 100));
  check("the ticket carries the student's name and email", t1.studentName === 'fola' && t1.studentEmail === 'fola@example.com', `${t1.studentName} ${t1.studentEmail}`);
  await service.createTicket(gbenga.jwt, gbenga.id, { subject: 'Payment question', category: 'payment', message: 'Can I change from Silver to Gold?' });

  check('a student sees only their own tickets', (await service.fetchTickets(fola.jwt, fola.id)).length === 1, 'saw more');
  check("a student can't reply to someone else's ticket", (await service.replyToTicket(gbenga.jwt, gbenga.id, t1.id, 'Hijack')) === null, 'allowed');
  r = await api(gbenga.jwt, 'GET', `/support-tickets/${t1.id}`);
  check("a student can't open someone else's ticket", r.status === 404, r.status);
  r = await api(fola.jwt, 'POST', `/support-tickets/${t1.id}/reply`, { data: { message: 'Pretending to be support', from: 'support' } });
  check("a student can't reply as support", r.json?.data?.messages?.at(-1)?.from === 'student', JSON.stringify(r.json?.data?.messages?.at(-1)));
  r = await api(fola.jwt, 'PUT', `/support-tickets/${t1.id}`, { data: { status: 'resolved' } });
  check("a student can't change the status", r.status === 403, r.status);
  r = await api(fola.jwt, 'GET', '/ticket-messages');
  check("a student can't read messages directly", r.status === 403, r.status);

  const inbox = await service.listAllTickets(staff.jwt);
  check('staff see every ticket in the inbox', inbox.length === 2, inbox.length);
  check('the inbox knows which student each ticket is from', inbox.find((t) => t.id === t1.id)?.userId === fola.id, 'missing');
  const answered = await service.adminReplyToTicket(staff.jwt, fola.id, t1.id, 'Sorry about that, it has been sent now.');
  check("staff replies show as support and mark it answered", answered?.status === 'answered' && answered.messages.at(-1)?.from === 'support', answered?.status);
  const back = await service.replyToTicket(fola.jwt, fola.id, t1.id, 'Received, thank you!');
  check('a student reply reopens the ticket, messages stay in order', back?.status === 'open' && back.messages.map((m) => m.from).join() === 'student,student,support,student', back?.messages.map((m) => m.from).join());
  const resolved = await service.setTicketStatus(staff.jwt, fola.id, t1.id, 'resolved');
  check('staff can resolve a ticket', resolved?.status === 'resolved', resolved?.status);
  check('a missing ticket is handled', (await service.setTicketStatus(staff.jwt, fola.id, 'nope', 'resolved')) === null, 'threw');
  process.env.ADMIN_USER_IDS = '1';
}

async function freeData(strapi) {
  console.log('\nModule 4: free data');
  const perms = ['api::data-delivery.data-delivery.find', 'api::data-line-request.data-line-request.create'];
  check('Strapi gives students the free data permissions by itself', perms.every((p) => strapi.bootPermissions.has(p)), 'missing');

  const staff = await makeUser(strapi, 'staff4');
  process.env.ADMIN_USER_IDS = String(staff.id);
  const hauwa = await makeUser(strapi, 'hauwa');
  const ifeanyi = await makeUser(strapi, 'ifeanyi');
  const base = { lastName: 'Test', phoneNumber: '8012345678', preferredNetwork: 'Glo' };
  for (const [u, n] of [[hauwa, '8031112222'], [ifeanyi, '8034445555']]) {
    const made = await api(u.jwt, 'POST', '/enrollments', { data: { ...base, firstName: u.username, numberForData: n, passport: (await makeFile(strapi, `p${u.id}`)).id, schoolIdCard: (await makeFile(strapi, `c${u.id}`)).id } });
    if (made.status >= 300) throw new Error(`test setup: ${made.message}`);
  }

  const service = loadWebsiteService('lib/services/free-data.service.ts');
  if (!service) {
    console.log('  (website packages not installed: skipping the website service checks)');
    return;
  }
  const line = { network: 'Glo', number: '8031112222', startDate: '2026-09-01T10:00:00.000Z' };
  let list = await service.fetchDataDeliveries(hauwa.jwt, hauwa.id, line);
  check('a student sees 12 months, none faked as delivered', list.length === 12 && list.every((d) => d.status === 'scheduled'), list.map((d) => d.status).join());
  check('months are scheduled from the start date', list[2].scheduledFor.startsWith('2026-11-01'), list[2].scheduledFor);

  let r = await api(hauwa.jwt, 'POST', '/data-deliveries', { data: { user: hauwa.id, month: 1, network: 'Glo', number: '8031112222', status: 'delivered', transactionId: 'X' } });
  check("a student can't record their own delivery", r.status === 403, r.status);

  const d1 = await service.recordDelivery(staff.jwt, hauwa.id, 1, { status: 'delivered', method: 'VTU app', transactionId: 'VTU-123' });
  check('staff can record a delivery on the right line', d1?.status === 'delivered' && d1.number === '8031112222' && d1.network === 'Glo', JSON.stringify(d1));
  const again = await service.recordDelivery(staff.jwt, hauwa.id, 1, { status: 'delivered', method: 'VTU app', transactionId: 'VTU-124' });
  check('recording the same month again updates it', again?.transactionId === 'VTU-124' && (await strapi.db.query('api::data-delivery.data-delivery').count({})) === 1, again?.transactionId);
  r = await api(staff.jwt, 'POST', '/data-deliveries', { data: { user: hauwa.id, month: 2, network: 'Glo', number: '8031112222', status: 'delivered' } });
  check('a delivery without a transaction ID gets a readable message', r.status === 400 && r.message === 'Add the transaction ID from the transfer.', `${r.status} ${r.message}`);
  await service.recordDelivery(staff.jwt, ifeanyi.id, 1, { status: 'failed' });

  list = await service.fetchDataDeliveries(hauwa.jwt, hauwa.id, line);
  check('the student sees the recorded month', list[0].status === 'delivered' && list[0].transactionId === 'VTU-124', list[0].status);
  r = await api(hauwa.jwt, 'GET', '/data-deliveries');
  check("a student only sees their own deliveries", Array.isArray(r.json?.data) && r.json.data.length === 1, JSON.stringify(r.json).slice(0, 80));

  const req = await service.createDataLineRequest(hauwa.jwt, hauwa.id, { network: 'Mtn', number: '8069998888' });
  check('a student can ask to change their data line', req.status === 'pending', req.status);
  r = await api(hauwa.jwt, 'POST', '/data-line-requests', { data: { network: 'Airtel', number: '8021112222' } });
  check('a second pending request gets a readable message', r.status === 400 && /waiting for approval/.test(r.message), `${r.status} ${r.message}`);
  r = await api(ifeanyi.jwt, 'POST', '/data-line-requests', { data: { network: 'Mtn', number: '12345' } });
  check('a bad number gets a readable message', r.status === 400 && /phone number/.test(r.message), `${r.status} ${r.message}`);
  r = await api(hauwa.jwt, 'PUT', `/data-line-requests/${req.id}`, { data: { status: 'approved' } });
  check("a student can't approve their own request", r.status === 403, r.status);
  check("other students can't see the request", (await service.fetchDataLineRequests(ifeanyi.jwt, ifeanyi.id)).length === 0, 'saw it');

  const lines = await service.listDataLines(staff.jwt, [
    { userId: hauwa.id, name: 'Hauwa', ...line },
    { userId: ifeanyi.id, name: 'Ifeanyi', network: 'Glo', number: '8034445555', startDate: line.startDate },
  ]);
  check('staff see each line with its pending request', lines[0].pendingRequest?.id === req.id && lines[1].pendingRequest === null, 'wrong');
  check("staff see each student's own deliveries", lines[0].deliveries[0].status === 'delivered' && lines[1].deliveries[0].status === 'failed', 'mixed up');

  const approved = await service.setLineRequestStatus(staff.jwt, hauwa.id, req.id, 'approved');
  check('staff can approve a line change', approved?.status === 'approved', approved?.status);
  r = await api(staff.jwt, 'PUT', `/data-line-requests/${req.id}`, { data: { status: 'declined' } });
  check('a decided request can\'t be changed again', r.status === 400, r.status);
  const current = await service.fetchCurrentDataLine(hauwa.jwt, { network: 'Glo', number: '8031112222' });
  check("the student's line is now the approved one", current.network === 'Mtn' && current.number === '8069998888', JSON.stringify(current));
  list = await service.fetchDataDeliveries(hauwa.jwt, hauwa.id, line);
  check('delivered months keep the old line, the next ones use the new line', list[0].number === '8031112222' && list[1].number === '8069998888', `${list[0].number} ${list[1].number}`);
  const d2 = await service.recordDelivery(staff.jwt, hauwa.id, 2, { status: 'delivered', method: 'Other', transactionId: 'T-2' });
  check('the next delivery is recorded on the new line', d2?.number === '8069998888' && d2.network === 'Mtn', JSON.stringify(d2));
  check('all requests show in the admin list', (await service.listAllLineRequests(staff.jwt)).length === 1, 'wrong');
  process.env.ADMIN_USER_IDS = '1';
}

async function classTimes(strapi) {
  console.log('\nModule 5: class time changes and hybrid days');
  const perms = ['api::batch-change-request.batch-change-request.create', 'api::hybrid-plan.hybrid-plan.find'];
  check('Strapi gives students these permissions by itself', perms.every((p) => strapi.bootPermissions.has(p)), 'missing');

  const staff = await makeUser(strapi, 'staff5');
  process.env.ADMIN_USER_IDS = String(staff.id);
  const jide = await makeUser(strapi, 'jide');
  const kemi = await makeUser(strapi, 'kemi');
  const nobody = await makeUser(strapi, 'nobody');
  const enrol = {};
  for (const u of [jide, kemi]) {
    const made = await api(u.jwt, 'POST', '/enrollments', { data: { firstName: u.username, lastName: 'Test', phoneNumber: '8012345678', numberForData: '8012345678', passport: (await makeFile(strapi, `p${u.id}`)).id, schoolIdCard: (await makeFile(strapi, `c${u.id}`)).id } });
    if (made.status >= 300) throw new Error(`test setup: ${made.message}`);
    enrol[u.username] = made.json.data.documentId;
  }

  let r = await api(jide.jwt, 'PUT', `/enrollments/${enrol.jide}`, { data: { timeBatch: 'evening' } });
  check("a student can't move themselves to another class time", r.status === 403, r.status);

  const service = loadWebsiteService('lib/services/schedule-request.service.ts');
  if (!service) {
    console.log('  (website packages not installed: skipping the website service checks)');
    return;
  }
  const req = await service.createBatchChangeRequest(jide.jwt, jide.id, { fromTimeBatch: null, toTimeBatch: 'evening', reason: 'I work in the mornings now.' });
  check('a student can ask to change class time', req.status === 'pending' && req.studentName === 'jide', JSON.stringify(req));
  r = await api(jide.jwt, 'POST', '/batch-change-requests', { data: { toTimeBatch: 'noon', reason: 'Changed my mind again.' } });
  check('a second pending request gets a readable message', r.status === 400 && /waiting for approval/.test(r.message), `${r.status} ${r.message}`);
  r = await api(nobody.jwt, 'POST', '/batch-change-requests', { data: { toTimeBatch: 'noon', reason: 'No application at all here.' } });
  check('a student without an application gets a readable message', r.status === 400 && /application/.test(r.message), `${r.status} ${r.message}`);
  check("other students can't see the request", (await service.fetchBatchChangeRequests(kemi.jwt, kemi.id)).length === 0, 'saw it');
  r = await api(jide.jwt, 'PUT', `/batch-change-requests/${req.id}`, { data: { status: 'approved' } });
  check("a student can't approve their own request", r.status === 403, r.status);

  const all = await service.listAllBatchRequests(staff.jwt);
  check('staff see every request with its student', all.length === 1 && all[0].userId === jide.id, JSON.stringify(all));
  const approved = await service.setBatchRequestStatus(staff.jwt, jide.id, req.id, 'approved');
  check('staff can approve a request', approved?.status === 'approved', approved?.status);
  const moved = await strapi.db.query('api::enrollment.enrollment').findOne({ where: { documentId: enrol.jide } });
  check("approving moves the student's class time", moved.timeBatch === 'evening', moved.timeBatch);
  r = await api(jide.jwt, 'POST', '/batch-change-requests', { data: { toTimeBatch: 'evening', reason: 'Asking for the same time.' } });
  check('asking for the time you already have gets a readable message', r.status === 400 && /already in/.test(r.message), `${r.status} ${r.message}`);
  check('a missing request is handled', (await service.setBatchRequestStatus(staff.jwt, jide.id, 'nope', 'declined')) === null, 'threw');

  let days = await service.fetchHybridDays(jide.jwt, jide.id);
  check('in-person days start empty', days.inPersonDays.length === 0 && days.updatedAt === null, JSON.stringify(days));
  days = await service.saveHybridDays(jide.jwt, jide.id, ['Tue', 'Thu']);
  check('a student can save their in-person days', days.inPersonDays.join() === 'Tue,Thu' && Boolean(days.updatedAt), JSON.stringify(days));
  r = await api(jide.jwt, 'PUT', `/enrollments/${enrol.jide}`, { data: { hybridDays: ['Sun'] } });
  check('an unknown day gets a readable message', r.status === 400 && /in-person days/.test(r.message), `${r.status} ${r.message}`);
  check("one student's days don't affect another", (await service.fetchHybridDays(kemi.jwt, kemi.id)).inPersonDays.length === 0, 'shared');

  let plan = await service.getHybridPlan(jide.jwt);
  check('the day plan starts empty', JSON.stringify(plan) === '{"morning":{},"noon":{},"evening":{}}', JSON.stringify(plan));
  r = await api(jide.jwt, 'PUT', '/hybrid-plan', { data: { plan: { morning: {}, noon: {}, evening: {} } } });
  check("a student can't change the day plan", r.status === 403, r.status);
  await service.saveHybridPlan(staff.jwt, { morning: { Mon: 'physical', Wed: 'online' }, noon: {}, evening: { Sat: 'physical' } });
  plan = await service.getHybridPlan(kemi.jwt);
  check('staff can save the day plan and students see it', plan.morning.Mon === 'physical' && plan.evening.Sat === 'physical', JSON.stringify(plan));
  r = await api(staff.jwt, 'PUT', '/hybrid-plan', { data: { plan: { morning: { Mon: 'sometimes' }, noon: {}, evening: {} } } });
  check('a broken day plan gets a readable message', r.status === 400 && /isn't valid/.test(r.message), `${r.status} ${r.message}`);
  process.env.ADMIN_USER_IDS = '1';
}

async function referrals(strapi) {
  console.log('\nModule 6: referrals');
  const service = loadWebsiteService('lib/services/referral.service.ts');
  const lola = await makeUser(strapi, 'lola');
  const musa = await makeUser(strapi, 'musa');
  const ngozi = await makeUser(strapi, 'ngozi');
  const ola = await makeUser(strapi, 'ola');
  const apply = async (u, firstName, lastName, extra = {}) => {
    const made = await api(u.jwt, 'POST', '/enrollments', { data: { firstName, lastName, phoneNumber: '8012345678', numberForData: '8012345678', passport: (await makeFile(strapi, `p${u.id}`)).id, schoolIdCard: (await makeFile(strapi, `c${u.id}`)).id, ...extra } });
    if (made.status >= 300) throw new Error(`test setup: ${made.message}`);
    return made.json.data;
  };

  let r = await api(ola.jwt, 'GET', '/referrals/me');
  check('a student without an application gets a readable message', r.status === 400 && /application/.test(r.message), `${r.status} ${r.message}`);

  const lolaEnrollment = await apply(lola, 'Lola', 'Bakare', { myReferralCode: 'SNC-FREE0001' });
  const stored = await strapi.db.query('api::enrollment.enrollment').findOne({ where: { documentId: lolaEnrollment.documentId } });
  check('applying gives the student their own code', /^SNC-LOLA\d{4}$/.test(stored.myReferralCode), stored.myReferralCode);
  check("a student can't choose their own code", stored.myReferralCode !== 'SNC-FREE0001', stored.myReferralCode);
  const code = stored.myReferralCode;

  r = await api(lola.jwt, 'PUT', `/enrollments/${lolaEnrollment.documentId}`, { data: { myReferralCode: 'SNC-MINE0001' } });
  check("a student can't change their code later", r.status === 403, r.status);

  await apply(musa, 'Musa', 'Danjuma', { referralCode: code.toLowerCase() });
  const ngoziE = await apply(ngozi, 'Ngozi', 'Eze', { referralCode: ` ${code}` });
  await strapi.db.query('api::enrollment.enrollment').update({ where: { documentId: ngoziE.documentId }, data: { isPaymentDone: true, referralCode: code } });

  if (!service) {
    console.log('  (website packages not installed: skipping the website service checks)');
    return;
  }
  const summary = await service.fetchReferralSummary(lola.jwt, lola.id, 'lola');
  check('the student sees their own code', summary.code === code, summary.code);
  check('people who used the code are listed, in any letter case', summary.referrals.length === 2, summary.referrals.length);
  check('names are shortened to first name and initial', summary.referrals.map((x) => x.name).sort().join() === 'Musa D.,Ngozi E.', summary.referrals.map((x) => x.name).join());
  check('paid and applied are shown', summary.referrals.find((x) => x.name === 'Ngozi E.')?.status === 'paid' && summary.referrals.find((x) => x.name === 'Musa D.')?.status === 'applied', JSON.stringify(summary.referrals));
  check('nothing else about them is shared', summary.referrals.every((x) => Object.keys(x).sort().join() === 'id,joinedAt,name,status'), JSON.stringify(summary.referrals[0]));
  const musaSummary = await service.fetchReferralSummary(musa.jwt, musa.id, 'musa');
  check("another student gets their own code and list", musaSummary.code !== code && musaSummary.referrals.length === 0, JSON.stringify(musaSummary));

  // An older application from before referrals existed gets a code on its first visit
  await strapi.db.query('api::enrollment.enrollment').update({ where: { documentId: ngoziE.documentId }, data: { myReferralCode: null } });
  const late = await service.fetchReferralSummary(ngozi.jwt, ngozi.id, 'ngozi');
  check('older applications get a code on their first visit', /^SNC-NGOZ\d{4}$/.test(late.code), late.code);
  check('and keep the same code after that', (await service.fetchReferralSummary(ngozi.jwt, ngozi.id, 'ngozi')).code === late.code, 'changed');
  r = await api(null, 'GET', '/referrals/me');
  check("a visitor can't use referrals", r.status === 401 || r.status === 403, r.status);
}

async function personalSchedules(strapi) {
  console.log('\nModule 7: personal class schedules');
  check('Strapi gives students these permissions by itself', strapi.bootPermissions.has('api::individual-schedule.individual-schedule.find'), 'missing');
  const staff = await makeUser(strapi, 'staff7');
  process.env.ADMIN_USER_IDS = String(staff.id);
  const ope = await makeUser(strapi, 'ope');
  const pelumi = await makeUser(strapi, 'pelumi');
  const service = loadWebsiteService('lib/services/individual-schedule.service.ts');
  const week = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const days = week.map((day, i) => ({ day, off: i > 2, start: '09:00', end: '12:00', mode: i === 1 ? 'in-person' : 'online' }));
  const entry = (u, extra = {}) => ({
    userId: u.id, enrollmentDocumentId: `doc-${u.username}`, studentName: u.username, email: `${u.username}@example.com`, batchName: 'Batch 1',
    days, from: null, until: null, reason: 'Works shifts', baseTimetable: 'morning', groupLabel: null, updatedAt: '', updatedBy: 'staff7', ...extra,
  });

  let r = await api(ope.jwt, 'POST', '/individual-schedules/bulk', { data: { schedules: [entry(ope)] } });
  check("a student can't set their own schedule", r.status === 403, r.status);
  r = await api(ope.jwt, 'POST', '/individual-schedules', { data: entry(ope) });
  check("the plain create route can't be used", r.status === 403, r.status);
  if (!service) {
    console.log('  (website packages not installed: skipping the website service checks)');
    return;
  }

  const saved = await service.saveIndividualSchedules(staff.jwt, [entry(ope), entry(pelumi, { groupLabel: 'Batch 1' })]);
  check('staff can save schedules for several students at once', saved.length === 2, saved.length);
  const again = await service.saveIndividualSchedules(staff.jwt, [entry(ope, { reason: 'New shift pattern' })]);
  const count = await strapi.db.query('api::individual-schedule.individual-schedule').count({});
  check('saving again replaces the schedule, never duplicates it', again[0].reason === 'New shift pattern' && count === 2, `${count} records`);

  const mine = await service.fetchMyIndividualSchedule(ope.jwt, ope.id);
  check('a student sees their own schedule', mine?.reason === 'New shift pattern' && mine.days[1].mode === 'in-person', JSON.stringify(mine).slice(0, 80));
  check("a student doesn't see who set it", !mine?.updatedBy, mine?.updatedBy);
  r = await api(ope.jwt, 'GET', '/individual-schedules');
  check("a student can't see other students' schedules", r.json?.data?.length === 1, r.json?.data?.length);
  check('staff see every schedule with its student', (await service.fetchIndividualSchedules(staff.jwt)).map((s) => s.userId).sort().join() === [ope.id, pelumi.id].sort().join(), 'wrong');

  const bad = async (name, extra, expect) => {
    const res = await api(staff.jwt, 'POST', '/individual-schedules/bulk', { data: { schedules: [entry(pelumi, { reason: 'unchanged' }), entry(ope, extra)] } });
    check(name, res.status === 400 && expect.test(res.message), `${res.status} ${res.message}`);
  };
  await bad('a class ending before it starts is refused', { days: days.map((d, i) => (i === 0 ? { ...d, end: '08:00' } : d)) }, /end time after/);
  await bad('an end date before the start date is refused', { from: '2027-02-10', until: '2027-02-01' }, /on or after/);
  await bad('a schedule with no class days is refused', { days: days.map((d) => ({ ...d, off: true })) }, /at least one class day/);
  await bad('a student without an account is refused', { userId: 99999 }, /don't have an account/);
  const pelumiNow = await service.fetchMyIndividualSchedule(pelumi.jwt, pelumi.id);
  check('a refused save changes nobody, not even the valid ones', pelumiNow?.reason === 'Works shifts', pelumiNow?.reason);

  check('staff can remove a schedule', (await service.removeIndividualSchedule(staff.jwt, ope.id)) === true, 'failed');
  check('removing it again is handled', (await service.removeIndividualSchedule(staff.jwt, ope.id)) === false, 'threw');
  check('the student no longer has one', (await service.fetchMyIndividualSchedule(ope.jwt, ope.id)) === null, 'still there');
  r = await api(pelumi.jwt, 'DELETE', `/individual-schedules/${saved[1] ? (await strapi.db.query('api::individual-schedule.individual-schedule').findOne({})).documentId : 'x'}`);
  check("a student can't remove a schedule", r.status === 403, r.status);
  process.env.ADMIN_USER_IDS = '1';
}

async function semesters(strapi) {
  console.log('\nModule 8: semesters and promotion');
  const perms = ['api::semester-record.semester-record.find', 'api::academic-session.academic-session.save'];
  check('Strapi gives students these permissions by itself', perms.every((p) => strapi.bootPermissions.has(p)), 'missing');
  const staff = await makeUser(strapi, 'staff8');
  process.env.ADMIN_USER_IDS = String(staff.id);
  const ruth = await makeUser(strapi, 'ruth');
  const sola = await makeUser(strapi, 'sola');
  const service = loadWebsiteService('lib/services/semester.service.ts');
  const rules = loadWebsiteService('lib/semester/semesters.ts');
  if (!service || !rules) {
    console.log('  (website packages not installed: skipping the website service checks)');
    return;
  }

  let sessions = await service.fetchSessions(ruth.jwt);
  check('there is a first session from day one, and it is current', sessions.current === '2026/2027' && sessions.list[0].semesters.length === 4, JSON.stringify(sessions).slice(0, 80));
  let r = await api(ruth.jwt, 'POST', '/academic-sessions/save', { data: { key: '2027/2028', semesters: sessions.list[0].semesters, makeCurrent: true } });
  check("a student can't change sessions", r.status === 403, r.status);

  const next = [
    { start: '2027-06-01', end: '2027-08-31' }, { start: '2027-09-01', end: '2027-11-30' },
    { start: '2027-12-01', end: '2028-02-29' }, { start: '2028-03-01', end: '2028-05-31' },
  ];
  sessions = await service.saveSession(staff.jwt, { key: '2027/2028', semesters: next }, false);
  check('staff can add a session without changing the current one', sessions.list.length === 2 && sessions.current === '2026/2027', JSON.stringify(sessions.current));
  sessions = await service.setCurrentSession(staff.jwt, '2027/2028');
  const currents = await strapi.db.query('api::academic-session.academic-session').count({ where: { isCurrent: true } });
  check('making one current leaves exactly one current', sessions.current === '2027/2028' && currents === 1, `${currents} current`);
  r = await api(staff.jwt, 'POST', '/academic-sessions/save', { data: { key: '2028/2030', semesters: next } });
  check('a badly named session gets a readable message', r.status === 400 && /consecutive years/.test(r.message), `${r.status} ${r.message}`);
  r = await api(staff.jwt, 'POST', '/academic-sessions/save', { data: { key: '2028/2029', semesters: [next[1], next[0], next[2], next[3]] } });
  check('overlapping semesters get a readable message', r.status === 400 && /must start after/.test(r.message), `${r.status} ${r.message}`);
  const currentDoc = (await strapi.db.query('api::academic-session.academic-session').findOne({ where: { isCurrent: true } })).documentId;
  r = await api(staff.jwt, 'DELETE', `/academic-sessions/${currentDoc}`);
  check("the current session can't be deleted", r.status === 400 && /current session/.test(r.message), `${r.status} ${r.message}`);
  sessions = await service.deleteSession(staff.jwt, '2026/2027');
  check('another session can be deleted', sessions.list.length === 1 && sessions.current === '2027/2028', JSON.stringify(sessions.list.map((x) => x.key)));

  let settings = await service.fetchSemesterSettings(ruth.jwt);
  check('settings start at the defaults', settings.lengthMonths === 3 && settings.showToStudents === true && settings.holdUntilPaid === true, JSON.stringify(settings));
  r = await api(ruth.jwt, 'PUT', '/academic-setting', { data: { ...settings, showToStudents: false } });
  check("a student can't change the settings", r.status === 403, r.status);
  await service.saveSemesterSettings(staff.jwt, { ...settings, graceDays: 7, requireNote: true });
  settings = await service.fetchSemesterSettings(ruth.jwt);
  check('staff can save the settings and students see them', settings.graceDays === 7 && settings.requireNote === true, JSON.stringify(settings));
  r = await api(staff.jwt, 'PUT', '/academic-setting', { data: { ...settings, lengthMonths: 5 } });
  check('a wrong semester length gets a readable message', r.status === 400 && /3, 4 or 6/.test(r.message), `${r.status} ${r.message}`);

  // The website's own rules: a new record, promoted, saved, read back, then undone
  const start = rules.newRecord(ruth.id, '2027-06-15T09:00:00.000Z', sessions, 1, 'staff8');
  const startSola = rules.newRecord(sola.id, '2027-06-15T09:00:00.000Z', sessions, 2, 'staff8');
  await service.saveSemesterRecords(staff.jwt, [start, startSola]);
  const promoted = rules.promote(start, 'staff8', 'End of semester 1', true, '2027/2028', '2027-09-02T09:00:00.000Z');
  await service.saveSemesterRecords(staff.jwt, [promoted]);
  const count = await strapi.db.query('api::semester-record.semester-record').count({});
  check('saving again replaces the record, never duplicates it', count === 2, `${count} records`);
  const mine = await service.fetchSemesterRecord(ruth.jwt, ruth.id);
  check('a promoted student reads Semester 2 with the history', mine?.semester === 2 && mine.history.length === promoted.history.length, JSON.stringify(mine).slice(0, 100));
  check("a student doesn't see who moved them", mine.history.every((h) => h.by === ''), JSON.stringify(mine.history));
  r = await api(ruth.jwt, 'GET', '/semester-records');
  check("a student can't see other students' records", r.json?.data?.length === 1, r.json?.data?.length);
  r = await api(ruth.jwt, 'POST', '/semester-records/bulk', { data: { records: [{ ...promoted, semester: 4 }] } });
  check("a student can't change their own semester", r.status === 403, r.status);

  const all = await service.fetchSemesterRecords(staff.jwt);
  check('staff see every record with its student', all.get(ruth.id)?.semester === 2 && all.get(sola.id)?.semester === 2, JSON.stringify([...all.keys()]));
  check('staff still see who moved them', all.get(ruth.id).history.some((h) => h.by === 'staff8'), 'hidden');
  const undone = rules.undoLatest(all.get(ruth.id), sessions);
  await service.saveSemesterRecords(staff.jwt, [undone]);
  check('undoing the promotion is saved', (await service.fetchSemesterRecord(ruth.jwt, ruth.id))?.semester === 1, 'not undone');

  r = await api(staff.jwt, 'POST', '/semester-records/bulk', { data: { records: [{ ...promoted, semester: 3 }, { ...startSola, userId: 99999 }] } });
  check('a save with an unknown student is refused', r.status === 400 && /don't have an account/.test(r.message), `${r.status} ${r.message}`);
  check('and changes nobody', (await service.fetchSemesterRecord(ruth.jwt, ruth.id))?.semester === 1, 'changed');
  r = await api(staff.jwt, 'POST', '/semester-records/bulk', { data: { records: [{ ...promoted, semester: 9 }] } });
  check('a semester outside 1–4 is refused', r.status === 400 && /between 1 and 4/.test(r.message), `${r.status} ${r.message}`);
  process.env.ADMIN_USER_IDS = '1';
}

async function financeTools(strapi) {
  console.log('\nModule 9: payment settings and revenue partners');
  const staff = await makeUser(strapi, 'staff9');
  process.env.ADMIN_USER_IDS = String(staff.id);
  const tunde = await makeUser(strapi, 'tunde');

  let r = await api(tunde.jwt, 'GET', '/payment-setting');
  check("a student can't see payment settings", r.status === 403, r.status);
  r = await api(tunde.jwt, 'GET', '/revenue-partners');
  check("a student can't see revenue partners", r.status === 403, r.status);

  const settings = loadWebsiteService('lib/services/payment-settings.service.ts');
  const partners = loadWebsiteService('lib/services/revenue-partner.service.ts');
  if (!settings || !partners) {
    console.log('  (website packages not installed: skipping the website service checks)');
    return;
  }
  const live = settings.livePaymentSettings();
  let draft = await settings.fetchPaymentSettingsDraft(staff.jwt);
  check('the draft starts as the live prices', JSON.stringify(draft.plans) === JSON.stringify(live.plans) && draft.savedAt === null, 'different');
  const changed = { ...draft, plans: draft.plans.map((p, i) => (i === 0 ? { ...p, amountKobo: p.amountKobo + 100000, firstKobo: p.firstKobo + 100000 } : p)) };
  const saved = await settings.savePaymentSettingsDraft(staff.jwt, changed);
  check('staff can save a draft', Boolean(saved.savedAt) && saved.plans[0].amountKobo === changed.plans[0].amountKobo, JSON.stringify(saved.plans[0]));
  draft = await settings.fetchPaymentSettingsDraft(staff.jwt);
  check('the saved draft is read back', draft.plans[0].amountKobo === changed.plans[0].amountKobo, draft.plans[0].amountKobo);
  check('the live prices are unchanged by the draft', JSON.stringify(settings.livePaymentSettings().plans) === JSON.stringify(live.plans), 'changed');
  r = await api(staff.jwt, 'PUT', '/payment-setting', { data: { feeKobo: 200000, plans: [{ ...changed.plans[0], firstKobo: 1 }] } });
  check("instalments that don't add up get a readable message", r.status === 400 && /add up/.test(r.message), `${r.status} ${r.message}`);
  r = await api(tunde.jwt, 'PUT', '/payment-setting', { data: changed });
  check("a student can't save a draft", r.status === 403, r.status);

  let share = await partners.fetchRevenuePartners(staff.jwt);
  check('with no partners in Strapi, the list in the code is used', !share.fromStrapi && share.partners.length > 0 && !share.problem, JSON.stringify(share).slice(0, 80));
  const add = (name, percent, active = true) => strapi.documents('api::revenue-partner.revenue-partner').create({ data: { name, percent, active } });
  await add('Partner A', 60);
  await add('Partner B', 30);
  share = await partners.fetchRevenuePartners(staff.jwt);
  check("partners that don't add up to 100% get a readable message", share.fromStrapi && /90%, not 100%/.test(share.problem), share.problem);
  await add('Partner C', 10);
  await add('Old partner', 25, false);
  share = await partners.fetchRevenuePartners(staff.jwt);
  check('active partners from Strapi are used once they add up to 100%', share.fromStrapi && !share.problem && share.partners.length === 3, JSON.stringify(share));
  process.env.ADMIN_USER_IDS = '1';
}

runTests(async (strapi) => {
  await applicationFields(strapi);
  await announcements(strapi);
  await supportTickets(strapi);
  await freeData(strapi);
  await classTimes(strapi);
  await referrals(strapi);
  await personalSchedules(strapi);
  await semesters(strapi);
  await financeTools(strapi);
});
