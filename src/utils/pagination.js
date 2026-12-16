const DEFAULT_PAGE_SIZE = 8;

const getPagination = (rawPage, limit = DEFAULT_PAGE_SIZE) => {
    const parsed = Number.parseInt(rawPage, 10);
    const page = Number.isNaN(parsed) || parsed < 1 ? 1 : parsed;
    const offset = (page - 1) * limit;
    return { page, limit, offset };
};

const buildPaginationMeta = (totalItems, page, limit = DEFAULT_PAGE_SIZE) => {
    const total = Number(totalItems) || 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const currentPage = Math.min(Math.max(1, page), totalPages);
    return {
        totalItems: total,
        totalPages,
        currentPage,
        limit,
        hasPrev: currentPage > 1,
        hasNext: currentPage < totalPages
    };
};

const buildPageUrl = (basePath, query = {}, page) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== null && value !== '') {
            params.set(key, String(value));
        }
    }
    params.set('page', String(page));
    return `${basePath}?${params.toString()}`;
};

module.exports = {
    DEFAULT_PAGE_SIZE,
    getPagination,
    buildPaginationMeta,
    buildPageUrl
};
