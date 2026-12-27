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
];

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
