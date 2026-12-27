// The app's pages and their addresses. They live after the # so plain links and the browser's
// back button work without a router library or server routes.
export type Route =
  | { page: 'home' }
  | { page: 'goals' }
  | { page: 'goal'; id: string }
  | { page: 'settings' };

export const links = {
  home: '#/',
  goals: '#/goals',
  settings: '#/settings',
  goal: (goal: { id: string }) => `#/goals/${encodeURIComponent(goal.id)}`,
};

/** Which page an address means. Anything unknown is home. */
export function parseRoute(hash: string): Route {
  if (hash === links.goals) return { page: 'goals' };
  if (hash === links.settings) return { page: 'settings' };
  const goal = hash.match(/^#\/goals\/([^/]+)$/);
  if (goal) {
    try { return { page: 'goal', id: decodeURIComponent(goal[1]) }; } catch { /* badly encoded: home */ }
  }
  return { page: 'home' };
}
