export default {
  routes: [
    {
      method: 'GET',
      path: '/referrals/me',
      handler: 'api::referral.referral.me',
    },
  ],
};
