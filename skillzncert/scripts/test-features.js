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

runTests(async (strapi) => {
  await applicationFields(strapi);
  await announcements(strapi);
});
