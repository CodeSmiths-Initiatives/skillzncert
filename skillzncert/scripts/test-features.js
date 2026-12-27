'use strict';

/**
 * Checks the new features' backend. Throwaway database, never the live one.
 *   node scripts/test-features.js
 */

const { api, check, makeUser, makeFile, runTests } = require('./test-server');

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

runTests(async (strapi) => {
  await applicationFields(strapi);
});
