export default {
  routes: [
    { method: 'POST', path: '/academic-sessions/save', handler: 'api::academic-session.academic-session.save' },
    { method: 'POST', path: '/academic-sessions/current', handler: 'api::academic-session.academic-session.makeCurrent' },
  ],
};
