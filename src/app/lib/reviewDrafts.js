// Intentionally memory-only: a tab reload ends the draft session.
export function createReviewDraftStore() {
  const drafts = new Map();
  const key = (accountId, orderId, kind = 'draft') => accountId && orderId ? JSON.stringify([accountId, orderId, kind]) : null;
  return {
    get(accountId, orderId, kind) { const value = drafts.get(key(accountId, orderId, kind)); return value ? structuredClone(value) : null; },
    save(accountId, orderId, draft, kind) { const scope = key(accountId, orderId, kind); if (scope) drafts.set(scope, structuredClone(draft)); },
    remove(accountId, orderId, kind) { drafts.delete(key(accountId, orderId, kind)); },
    clear() { drafts.clear(); },
  };
}
export const reviewDrafts = createReviewDraftStore();
