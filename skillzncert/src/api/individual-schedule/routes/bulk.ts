export default {
  routes: [
    {
      method: 'POST',
      path: '/individual-schedules/bulk',
      handler: 'api::individual-schedule.individual-schedule.bulk',
    },
  ],
};
