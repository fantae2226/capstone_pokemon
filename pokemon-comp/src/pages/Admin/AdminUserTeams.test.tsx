import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

import AdminUserTeams from './AdminUserTeams';
import { WORK_ID_KEY } from '@/lib/utils';

// ---------- mocks ----------

const { mockGet, mockDelete } = vi.hoisted(() => ({
    mockGet: vi.fn(),
    mockDelete: vi.fn(),
}));

vi.mock('axios', () => ({
    default: {
        get: mockGet,
        delete: mockDelete,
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

// purely visual background, swapped for a plain div
vi.mock('@/components/animate-ui/components/backgrounds/hexagon', () => ({
    HexagonBackground: () => <div data-testid="hexagon-background" />,
}));

// navbar is tested on its own, swapped for a plain element
vi.mock('../Dashboard/Navbar', () => ({
    default: () => <nav data-testid="navbar" />,
}));

// ---------- data ----------

const HOME = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home';
const ADMIN_AUTH = { headers: { Authorization: 'Bearer test-token', 'x-work-id': '1234' } };

// GET /admin/users/u2/teams: the user plus their teams (same team shape as GET /teams)
const RESPONSE = {
    user: { id: 'u2', username: 'Misty', email: 'misty@cerulean.com', is_admin: false },
    teams: [
        {
            id: 't1',
            name: 'Water Squad',
            updated_at: '2026-11-20T12:00:00Z',
            team_pokemon: [{ slot: 0, species_id: 121, shiny: false, gender: null }],
        },
        { id: 't2', name: 'Gym Team', updated_at: '2026-11-18T12:00:00Z', team_pokemon: [] },
    ],
};

// the page reads :userId from the URL and has a back button to /admin
function renderPage(userId = 'u2') {
    return render(
        <MemoryRouter initialEntries={[`/admin/users/${userId}`]}>
            <Routes>
                <Route path="/admin/users/:userId" element={<AdminUserTeams />} />
                <Route path="/admin" element={<p>All Users Page</p>} />
            </Routes>
        </MemoryRouter>
    );
}

// the card that contains the given team name
function card(name: string) {
    return screen.getByText(name).closest('.team_container') as HTMLElement;
}

beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    sessionStorage.setItem(WORK_ID_KEY, '1234');
    mockGet.mockResolvedValue({ data: RESPONSE });
});

// ---------- loading ----------

describe('AdminUserTeams - loading', () => {
    it('loads the user from the id in the URL with admin headers', async () => {
        renderPage();

        expect(await screen.findByRole('heading', { name: 'Misty' })).toBeInTheDocument();
        expect(mockGet).toHaveBeenCalledWith(expect.stringContaining('/admin/users/u2/teams'), ADMIN_AUTH);
    });

    it('shows the email and team count under the name', async () => {
        renderPage();

        expect(await screen.findByText('misty@cerulean.com · 2 teams')).toBeInTheDocument();
    });

    it('shows "..." until the user has loaded', () => {
        mockGet.mockReturnValue(new Promise(() => {}));   // never finishes
        renderPage();

        expect(screen.getByRole('heading', { name: '...' })).toBeInTheDocument();
    });

    it('says when the user has no teams', async () => {
        mockGet.mockResolvedValue({ data: { ...RESPONSE, teams: [] } });
        renderPage();

        expect(await screen.findByText('This user has no teams.')).toBeInTheDocument();
        expect(screen.getByText('misty@cerulean.com · 0 teams')).toBeInTheDocument();
    });

    it('shows "User not found." for a 404', async () => {
        mockGet.mockRejectedValue({ isAxiosError: true, response: { status: 404 } });
        renderPage('not-a-real-id');

        expect(await screen.findByRole('alert')).toHaveTextContent('User not found.');
    });

    it('shows a general error for anything else', async () => {
        mockGet.mockRejectedValue({ isAxiosError: true, response: { status: 500 } });
        renderPage();

        expect(await screen.findByRole('alert')).toHaveTextContent('Could not load this user.');
    });
});

// ---------- team cards ----------

describe('AdminUserTeams - team cards', () => {
    it('shows each team with its sprites', async () => {
        renderPage();
        await screen.findByText('Water Squad');

        const images = within(card('Water Squad')).getAllByRole('img');
        expect(images[0]).toHaveAttribute('src', `${HOME}/121.png`);
        expect(screen.getByText('Gym Team')).toBeInTheDocument();
    });

    it('cards only have Delete, no Edit or Share', async () => {
        renderPage();
        await screen.findByText('Water Squad');

        const water = within(card('Water Squad'));
        expect(water.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
        expect(water.queryByRole('button', { name: 'Edit' })).toBeNull();
        expect(water.queryByRole('button', { name: 'Share' })).toBeNull();
    });

    it('deletes a team after confirming', async () => {
        mockDelete.mockResolvedValue({ data: { message: 'Team deleted' } });
        renderPage();
        await screen.findByText('Water Squad');

        await userEvent.click(within(card('Water Squad')).getByRole('button', { name: 'Delete' }));
        await userEvent.click(screen.getByRole('button', { name: 'Delete team' }));

        await waitFor(() => expect(screen.queryByText('Water Squad')).toBeNull());
        expect(mockDelete).toHaveBeenCalledWith(expect.stringContaining('/admin/teams/t1'), ADMIN_AUTH);
        expect(screen.getByText('misty@cerulean.com · 1 team')).toBeInTheDocument();
    });

    it('keeps the team and shows an error if the delete fails', async () => {
        mockDelete.mockRejectedValue(new Error('500'));
        renderPage();
        await screen.findByText('Water Squad');

        await userEvent.click(within(card('Water Squad')).getByRole('button', { name: 'Delete' }));
        await userEvent.click(screen.getByRole('button', { name: 'Delete team' }));

        expect(await screen.findByRole('alert')).toHaveTextContent('Could not delete team.');
        expect(screen.getByText('Water Squad')).toBeInTheDocument();
    });
});

// ---------- navigation ----------

describe('AdminUserTeams - navigation', () => {
    it('the back button returns to the users table', async () => {
        renderPage();
        await screen.findByText('Water Squad');

        await userEvent.click(screen.getByRole('button', { name: '← All users' }));

        expect(screen.getByText('All Users Page')).toBeInTheDocument();
    });
});
