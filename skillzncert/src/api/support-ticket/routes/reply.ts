export default {
  routes: [
    {
      method: 'POST',
      path: '/support-tickets/:id/reply',
      handler: 'api::support-ticket.support-ticket.reply',
    },
  ],
};
