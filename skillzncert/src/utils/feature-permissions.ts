/**
 * Permissions the logged-in (Authenticated) role needs for the new features. Each controller
 * still decides what a student may do (usually only their own records) and what needs staff.
 * Added when Strapi starts, so nobody has to tick them in the admin panel. Only ever adds,
 * never removes, and never touches the Public role.
 */

export const AUTHENTICATED_FEATURE_PERMISSIONS: string[] = [
  // Announcements: everyone reads, staff manage (checked in the controller)
  'api::announcement.announcement.find',
  'api::announcement.announcement.findOne',
  'api::announcement.announcement.create',
  'api::announcement.announcement.update',
  'api::announcement.announcement.delete',
  'api::announcement-read.announcement-read.find',
  'api::announcement-read.announcement-read.create',
  // Support tickets: students their own, staff all (checked in the controller)
  'api::support-ticket.support-ticket.find',
  'api::support-ticket.support-ticket.findOne',
  'api::support-ticket.support-ticket.create',
  'api::support-ticket.support-ticket.update',
  'api::support-ticket.support-ticket.reply',
  // Free data: students read their own, staff record deliveries and decide line changes
  'api::data-delivery.data-delivery.find',
  'api::data-delivery.data-delivery.create',
  'api::data-line-request.data-line-request.find',
  'api::data-line-request.data-line-request.create',
  'api::data-line-request.data-line-request.update',
  // Class time changes and hybrid days (hybrid days are saved on the student's own enrollment)
  'api::batch-change-request.batch-change-request.find',
  'api::batch-change-request.batch-change-request.create',
  'api::batch-change-request.batch-change-request.update',
  'api::hybrid-plan.hybrid-plan.find',
  'api::hybrid-plan.hybrid-plan.update',
  // Referrals: only the student's own code and masked names
  'api::referral.referral.me',
  // Personal class schedules: students read their own, staff save and remove
  'api::individual-schedule.individual-schedule.find',
  'api::individual-schedule.individual-schedule.bulk',
  'api::individual-schedule.individual-schedule.delete',
  // Semesters: everyone reads sessions and settings, students their own record; staff change them
  'api::academic-session.academic-session.find',
  'api::academic-session.academic-session.save',
  'api::academic-session.academic-session.makeCurrent',
  'api::academic-session.academic-session.delete',
  'api::academic-setting.academic-setting.find',
  'api::academic-setting.academic-setting.update',
  'api::semester-record.semester-record.find',
  'api::semester-record.semester-record.bulk',
  // Finance tools (staff only, checked in the controllers)
  'api::payment-setting.payment-setting.find',
  'api::payment-setting.payment-setting.update',
  'api::revenue-partner.revenue-partner.find',
];

/** The first academic session, so the Semesters page has a calendar from day one (staff edit it). */
export async function ensureFirstSession(strapi: any) {
  const UID = 'api::academic-session.academic-session';
  if ((await strapi.db.query(UID).count({})) > 0) return;
  await strapi.documents(UID).create({
    data: {
      key: '2026/2027',
      isCurrent: true,
      semesters: [
        { start: '2026-06-01', end: '2026-08-31' },
        { start: '2026-09-01', end: '2026-11-30' },
        { start: '2026-12-01', end: '2027-02-28' },
        { start: '2027-03-01', end: '2027-05-31' },
      ],
    },
  });
  strapi.log.info('[semesters] Added the 2026/2027 session (edit its dates on the Academic settings page)');
}

export async function grantFeaturePermissions(strapi: any) {
  const role = await strapi.db
    .query('plugin::users-permissions.role')
    .findOne({ where: { type: 'authenticated' } });
  if (!role) return;

  const permissions = strapi.db.query('plugin::users-permissions.permission');
  let added = 0;
  for (const action of AUTHENTICATED_FEATURE_PERMISSIONS) {
    const existing = await permissions.findOne({ where: { action, role: role.id } });
    if (!existing) {
      await permissions.create({ data: { action, role: role.id } });
      added += 1;
    }
  }
  if (added) strapi.log.info(`[permissions] Added ${added} new-feature permissions to the Authenticated role`);
}
