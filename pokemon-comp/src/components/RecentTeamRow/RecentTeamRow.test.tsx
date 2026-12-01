import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import RecentTeamRow from './RecentTeamRow';
import type { PokemonTeam, PokemonImage } from '@/types/pokemon';

// utils imports supabase (for authHeader); this row never uses it, so a stub is enough
vi.mock('@/lib/supabase', () => ({ default: { auth: {} } }));

// ---------- data ----------

const HOURS = 60 * 60 * 1000;

function sprite(id: number, fallbackUrl?: string): PokemonImage {
    return { id: String(id), name: `Pokemon #${id}`, spriteUrl: `${id}.png`, fallbackUrl };
}

// a team edited 2 hours ago with the given slots
function makeTeam(pokemon: (PokemonImage | null)[]): PokemonTeam {
    return {
        id: 't1',
        title: 'Rain Balance',
        last_modified: new Date(Date.now() - 2 * HOURS),
        pokemon,
    };
}

const FULL = [sprite(445), sprite(9), sprite(887), sprite(1017), sprite(892), sprite(645)];
const FIVE = [sprite(445), sprite(9), sprite(887), sprite(1017), sprite(892), null];

// ---------- tests ----------

describe('RecentTeamRow', () => {
    it('shows the name and when it was edited', () => {
        render(<RecentTeamRow team={makeTeam(FULL)} onOpen={vi.fn()} />);

        expect(screen.getByText('Rain Balance')).toBeInTheDocument();
        expect(screen.getByText('Edited 2 hours ago')).toBeInTheDocument();
    });

    it('adds "· 5 of 6" only when the team is not full', () => {
        render(<RecentTeamRow team={makeTeam(FIVE)} onOpen={vi.fn()} />);

        expect(screen.getByText('Edited 2 hours ago · 5 of 6')).toBeInTheDocument();
    });

    it('shows a sprite for each Pokemon and an empty circle for each empty slot', () => {
        const { container } = render(<RecentTeamRow team={makeTeam(FIVE)} onOpen={vi.fn()} />);

        expect(screen.getAllByRole('img')).toHaveLength(5);
        expect(screen.getByAltText('Pokemon #445')).toHaveAttribute('src', '445.png');
        expect(container.querySelectorAll('.recent_slot_empty')).toHaveLength(1);
    });

    it('swaps a missing female sprite for the normal one', () => {
        const team = makeTeam([sprite(25, 'normal-25.png'), null, null, null, null, null]);
        render(<RecentTeamRow team={team} onOpen={vi.fn()} />);
        const img = screen.getByAltText('Pokemon #25') as HTMLImageElement;

        fireEvent.error(img);

        expect(img.src).toContain('normal-25.png');
    });

    it('clicking anywhere on the row opens the team', () => {
        const onOpen = vi.fn();
        render(<RecentTeamRow team={makeTeam(FULL)} onOpen={onOpen} />);

        fireEvent.click(screen.getByText('Rain Balance'));

        expect(onOpen).toHaveBeenCalledWith('t1');
    });

    it('clicking Edit opens the team once, not twice', () => {
        const onOpen = vi.fn();
        render(<RecentTeamRow team={makeTeam(FULL)} onOpen={onOpen} />);

        fireEvent.click(screen.getByRole('button', { name: 'Edit →' }));

        // the click bubbles up to the row's onClick; the button has none of its own
        expect(onOpen).toHaveBeenCalledTimes(1);
        expect(onOpen).toHaveBeenCalledWith('t1');
    });
});
