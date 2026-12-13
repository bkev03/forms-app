const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

// Turns the ?page= and ?limit= query values into safe numbers.
export function parsePagination(query = {}) {
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(query.limit, 10) || DEFAULT_LIMIT));
    return { page, limit, skip: (page - 1) * limit };
}
