import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';

import MostUsedCarousel from './MostUsedCarousel';
import type { UsageCard } from '@/types/pokemon';

// ---------- data ----------

const GARCHOMP = { hp: 108, atk: 130, def: 95, spatk: 80, spdef: 85, spe: 102 }; // BST 600

// 4 cards, ranks 1-4, names with a dash to check they're shown with spaces
function makeCards(count: number): UsageCard[] {
    return Array.from({ length: count }, (_, i) => ({
        rank: i + 1,
        usage: 20 - i,
        name: `mon-${i + 1}`,
        types: ['dragon', 'ground'],
        spriteUrl: `sprite-${i + 1}.png`,
        baseStats: GARCHOMP,
    }));
}

// ---------- helpers ----------

// name shown on the card in a given position (is_center, is_prev, is_next)
function nameAt(container: HTMLElement, position: string) {
    return container.querySelector(`.${position} .usage_name`)?.textContent;
}

// moves the fake clock forward, inside act() so React re-renders
function wait(ms: number) {
    act(() => { vi.advanceTimersByTime(ms); });
}

// the carousel auto-slides on a timer, so every test controls the clock
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

// ---------- cards ----------

describe('MostUsedCarousel - cards', () => {
    it('shows the header with how many Pokemon there are', () => {
        render(<MostUsedCarousel cards={makeCards(4)} />);

        expect(screen.getByText('MOST USED')).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Top 4 across all teams' })).toBeInTheDocument();
        expect(screen.getByText('Base stats · scale 0–180')).toBeInTheDocument();
    });

    it('shows rank, usage, name, types, sprite and BST on each card', () => {
        const { container } = render(<MostUsedCarousel cards={makeCards(4)} />);
        const first = within(container.querySelector('.is_center') as HTMLElement);

        expect(first.getByText('#1')).toBeInTheDocument();
        expect(first.getByText('20% of teams')).toBeInTheDocument();
        expect(first.getByText('mon 1')).toBeInTheDocument();   // dash shown as a space
        expect(first.getByAltText('dragon')).toBeInTheDocument();
        expect(first.getByAltText('ground')).toBeInTheDocument();
        expect(first.getByAltText('mon-1')).toHaveAttribute('src', 'sprite-1.png');
        expect(first.getByText('BST 600')).toBeInTheDocument();
    });

    it('starts on #1, with the last card on the left and #2 on the right', () => {
        const { container } = render(<MostUsedCarousel cards={makeCards(4)} />);

        expect(nameAt(container, 'is_center')).toBe('mon 1');
        expect(nameAt(container, 'is_prev')).toBe('mon 4');
        expect(nameAt(container, 'is_next')).toBe('mon 2');
    });

    it('hides every card but the center one from screen readers', () => {
        const { container } = render(<MostUsedCarousel cards={makeCards(4)} />);

        expect(container.querySelector('.is_center')).toHaveAttribute('aria-hidden', 'false');
        expect(container.querySelector('.is_next')).toHaveAttribute('aria-hidden', 'true');
    });
});

// ---------- auto-slide ----------

describe('MostUsedCarousel - auto-slide', () => {
    it('moves to the next card after 5 seconds', () => {
        const { container } = render(<MostUsedCarousel cards={makeCards(4)} />);

        wait(4999);
        expect(nameAt(container, 'is_center')).toBe('mon 1');
        wait(1);
        expect(nameAt(container, 'is_center')).toBe('mon 2');
    });

    it('loops from the last card back to the first', () => {
        const { container } = render(<MostUsedCarousel cards={makeCards(4)} />);

        wait(5000); wait(5000); wait(5000);
        expect(nameAt(container, 'is_center')).toBe('mon 4');
        wait(5000);
        expect(nameAt(container, 'is_center')).toBe('mon 1');
    });

    it('Pause stops it and Play starts it again', () => {
        const { container } = render(<MostUsedCarousel cards={makeCards(4)} />);

        fireEvent.click(screen.getByRole('button', { name: '❚❚ PAUSE' }));
        expect(screen.getByRole('button', { name: '▶ PLAY' })).toHaveAttribute('aria-pressed', 'true');
        wait(20000);
        expect(nameAt(container, 'is_center')).toBe('mon 1');

        fireEvent.click(screen.getByRole('button', { name: '▶ PLAY' }));
        wait(5000);
        expect(nameAt(container, 'is_center')).toBe('mon 2');
    });

    it('stops while the mouse is over the cards', () => {
        const { container } = render(<MostUsedCarousel cards={makeCards(4)} />);
        const stage = container.querySelector('.carousel_stage')!;

        fireEvent.mouseEnter(stage);
        wait(20000);
        expect(nameAt(container, 'is_center')).toBe('mon 1');

        fireEvent.mouseLeave(stage);
        wait(5000);
        expect(nameAt(container, 'is_center')).toBe('mon 2');
    });

    it('clicking an arrow restarts the 5 seconds', () => {
        const { container } = render(<MostUsedCarousel cards={makeCards(4)} />);

        wait(4000);
        fireEvent.click(screen.getByLabelText('Next Pokemon'));   // now on #2
        wait(4000);                                               // 8s total, but only 4s on #2
        expect(nameAt(container, 'is_center')).toBe('mon 2');
        wait(1000);
        expect(nameAt(container, 'is_center')).toBe('mon 3');
    });
});

// ---------- controls ----------

describe('MostUsedCarousel - controls', () => {
    it('the arrows move one card, and wrap at the ends', () => {
        const { container } = render(<MostUsedCarousel cards={makeCards(4)} />);

        fireEvent.click(screen.getByLabelText('Previous Pokemon'));
        expect(nameAt(container, 'is_center')).toBe('mon 4');   // back from #1 wraps to the last

        fireEvent.click(screen.getByLabelText('Next Pokemon'));
        fireEvent.click(screen.getByLabelText('Next Pokemon'));
        expect(nameAt(container, 'is_center')).toBe('mon 2');
    });

    it('a dot jumps straight to that card and becomes the active dot', () => {
        const { container } = render(<MostUsedCarousel cards={makeCards(4)} />);

        fireEvent.click(screen.getByLabelText('Show #3'));

        expect(nameAt(container, 'is_center')).toBe('mon 3');
        expect(screen.getByLabelText('Show #3')).toHaveClass('active');
        expect(screen.getByLabelText('Show #1')).not.toHaveClass('active');
    });

    it('clicking a side card brings it to the center', () => {
        const { container } = render(<MostUsedCarousel cards={makeCards(4)} />);

        fireEvent.click(container.querySelector('.is_next')!);

        expect(nameAt(container, 'is_center')).toBe('mon 2');
    });

    it('with one card there are no arrows, no dots and no sliding', () => {
        const { container } = render(<MostUsedCarousel cards={makeCards(1)} />);

        expect(screen.queryByLabelText('Next Pokemon')).toBeNull();
        expect(container.querySelector('.carousel_dots')).toBeNull();
        wait(20000);
        expect(nameAt(container, 'is_center')).toBe('mon 1');
    });
});
