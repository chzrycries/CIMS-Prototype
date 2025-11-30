// Consolidated expiry utilities
const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Compute days left until expiration using UTC date math to avoid timezone/DST issues.
export const computeDaysLeft = (d) => {
    try {
        if (!d) return null;

        // Normalize input to a Date representing the expiration date at UTC midday
        let expDate;
        if (typeof d === 'string') {
            const trimmed = d.trim();
            const m = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
            if (m) {
                const year = Number(m[1]);
                const month = Number(m[2]);
                const day = Number(m[3]);
                expDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
            } else {
                const parsed = new Date(trimmed);
                if (Number.isNaN(parsed.getTime())) return null;
                expDate = new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate(), 12, 0, 0));
            }
        } else {
            const parsed = new Date(d);
            if (Number.isNaN(parsed.getTime())) return null;
            expDate = new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate(), 12, 0, 0));
        }

        const now = new Date();
        const nowUtcMid = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 12, 0, 0));

        const diff = expDate.getTime() - nowUtcMid.getTime();
        return Math.ceil(diff / MS_PER_DAY);
    } catch (e) { return null; }
};

export const severityFor = (days) => {
    const PURE_WHITE = '#FFFFFF';
    const LIGHT_OFF_WHITE = '#F7F9FB';
    const PRIMARY_BLUE = '#1A73E8';
    const WARNING_ORANGE = '#FF8A00';
    const WARNING_LIGHT = '#FFF4E6';
    const ERROR_RED = '#D62828';
    const ERROR_LIGHT = '#FFF1F1';
    const GRAY_100 = '#F3F4F6';
    const GRAY_400 = '#9CA3AF';

    if (days == null) return { label: 'Unknown', color: GRAY_400, icon: 'help-circle-outline', bgColor: GRAY_100 };
    if (days < 0) return { label: 'Expired', color: ERROR_RED, icon: 'alert-circle', bgColor: ERROR_LIGHT };
    if (days <= 7) return { label: 'Urgent', color: ERROR_RED, icon: 'alert-circle', bgColor: ERROR_LIGHT };
    if (days <= 14) return { label: 'Soon', color: WARNING_ORANGE, icon: 'warning-outline', bgColor: WARNING_LIGHT };
    if (days <= 30) return { label: 'Near-term', color: WARNING_ORANGE, icon: 'calendar-outline', bgColor: WARNING_LIGHT };
    return { label: 'Upcoming', color: PRIMARY_BLUE, icon: 'calendar', bgColor: LIGHT_OFF_WHITE };
};

export const formatShortDate = (iso) => {
    try {
        const d = new Date(iso);
        return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } catch (e) { return iso ? String(iso).split('T')[0] : '—'; }
};

export const formatDate = (iso) => {
    try { return new Date(iso).toLocaleDateString(); } catch (e) { return '—'; }
};

export const getExpiryStatus = (expirationDateOrProduct) => {
    if (!expirationDateOrProduct) return null;
    const expirationDate = (typeof expirationDateOrProduct === 'object' && expirationDateOrProduct.expiration_date) ? expirationDateOrProduct.expiration_date : expirationDateOrProduct;
    if (!expirationDate) return null;
    const days = computeDaysLeft(expirationDate);
    if (days == null) return null;
    if (days < 0) return 'EXPIRED';
    if (days <= 7) return 'ABOUT_TO_EXPIRE';
    return null;
};

export default {
    computeDaysLeft,
    severityFor,
    formatShortDate,
    formatDate,
    getExpiryStatus
};
