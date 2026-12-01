import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import ImportTeamForm from './ImportTeamForm';

// ---------- mocks ----------

const { mockPost } = vi.hoisted(() => ({ mockPost: vi.fn() }));

vi.mock('axios', () => ({
    default: {
        post: mockPost,
        isAxiosError: (err: { isAxiosError?: boolean } | undefined) => err?.isAxiosError === true,
    },
}));

vi.mock('@/lib/supabase', () => ({
    default: {
        auth: {
            getSession: async () => ({ data: { session: { access_token: 'test-token' } } }),
        },
    },
}));

// ---------- data ----------

const AUTH = { headers: { Authorization: 'Bearer test-token' } };

// what POST /teams/import sends back: the new copy with its pokemon
const IMPORTED_ROW = {
    id: 'copy-1',
    name: 'Rain Balance',
    updated_at: '2026-11-30T12:00:00Z',
    team_pokemon: [{ slot: 0, species_id: 445, shiny: false, gender: null }],
};

// ---------- helpers ----------

function input() {
    return screen.getByPlaceholderText('Enter team code');
}

beforeEach(() => {
    mockPost.mockResolvedValue({ data: IMPORTED_ROW });
});

// ---------- tests ----------

describe('ImportTeamForm', () => {
    it('sends the code with the login token', async () => {
        render(<ImportTeamForm onImported={vi.fn()} />);

        await userEvent.type(input(), '1234 5678 9012');
        await userEvent.click(screen.getByRole('button', { name: 'Import' }));

        expect(mockPost).toHaveBeenCalledWith(
            expect.stringContaining('/teams/import'),
            { code: '1234 5678 9012' },
            AUTH
        );
    });

    it('hands the new team to the page and clears the box', async () => {
        const onImported = vi.fn();
        render(<ImportTeamForm onImported={onImported} />);

        await userEvent.type(input(), '123456789012');
        await userEvent.click(screen.getByRole('button', { name: 'Import' }));

        await waitFor(() => expect(onImported).toHaveBeenCalledTimes(1));
        const team = onImported.mock.calls[0][0];
        expect(team.id).toBe('copy-1');
        expect(team.title).toBe('Rain Balance');
        expect(team.pokemon).toHaveLength(6);           // turned into the team card shape
        expect(input()).toHaveValue('');
    });

    it('pressing Enter imports too', async () => {
        render(<ImportTeamForm onImported={vi.fn()} />);

        await userEvent.type(input(), '123456789012{Enter}');

        expect(mockPost).toHaveBeenCalledTimes(1);
    });

    it('shows the backend\'s error and keeps what was typed', async () => {
        mockPost.mockRejectedValue({ isAxiosError: true, response: { data: { error: 'No team has that code' } } });
        const onImported = vi.fn();
        render(<ImportTeamForm onImported={onImported} />);

        await userEvent.type(input(), '000000000000');
        await userEvent.click(screen.getByRole('button', { name: 'Import' }));

        expect(await screen.findByRole('alert')).toHaveTextContent('No team has that code');
        expect(onImported).not.toHaveBeenCalled();
        expect(input()).toHaveValue('000000000000');
    });

    it('shows a general error when the backend gives no message', async () => {
        mockPost.mockRejectedValue(new Error('Network Error'));
        render(<ImportTeamForm onImported={vi.fn()} />);

        await userEvent.type(input(), '123456789012');
        await userEvent.click(screen.getByRole('button', { name: 'Import' }));

        expect(await screen.findByRole('alert')).toHaveTextContent('Could not import team');
    });

    it('typing again clears the old error', async () => {
        mockPost.mockRejectedValue({ isAxiosError: true, response: { data: { error: 'Share codes are 12 digits' } } });
        render(<ImportTeamForm onImported={vi.fn()} />);

        await userEvent.type(input(), '123');
        await userEvent.click(screen.getByRole('button', { name: 'Import' }));
        await screen.findByRole('alert');

        await userEvent.type(input(), '4');

        expect(screen.queryByRole('alert')).toBeNull();
    });
});
