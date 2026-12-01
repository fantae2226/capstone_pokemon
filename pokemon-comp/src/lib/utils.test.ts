import { describe, it, expect, vi } from 'vitest';

import { timeAgo } from './utils';

// utils imports supabase (for authHeader); timeAgo never uses it, so a stub is enough
vi.mock('@/lib/supabase', () => ({ default: { auth: {} } }));

// a fixed "now", so the results never change while the tests run
const NOW = new Date('2026-11-30T12:00:00Z');
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// a date that is ms milliseconds before NOW
function before(ms: number) {
    return new Date(NOW.getTime() - ms);
}

describe('timeAgo', () => {
    it('says "just now" for under a minute', () => {
        expect(timeAgo(before(0), NOW)).toBe('just now');
        expect(timeAgo(before(59 * 1000), NOW)).toBe('just now');
    });

    it('counts minutes, with "minute" for exactly one', () => {
        expect(timeAgo(before(1 * MINUTE), NOW)).toBe('1 minute ago');
        expect(timeAgo(before(45 * MINUTE), NOW)).toBe('45 minutes ago');
    });

    it('counts hours, rounding down', () => {
        expect(timeAgo(before(1 * HOUR), NOW)).toBe('1 hour ago');
        expect(timeAgo(before(119 * MINUTE), NOW)).toBe('1 hour ago');   // not "2 hours"
        expect(timeAgo(before(23 * HOUR), NOW)).toBe('23 hours ago');
    });

    it('says "yesterday" for 1 day, then counts days', () => {
        expect(timeAgo(before(1 * DAY), NOW)).toBe('yesterday');
        expect(timeAgo(before(4 * DAY), NOW)).toBe('4 days ago');
        expect(timeAgo(before(6 * DAY), NOW)).toBe('6 days ago');
    });

    it('shows the date once it is a week or older', () => {
        const old = before(7 * DAY);

        expect(timeAgo(old, NOW)).toBe(old.toLocaleDateString());
    });
});
