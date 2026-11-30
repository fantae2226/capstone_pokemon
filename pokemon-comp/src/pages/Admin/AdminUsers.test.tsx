import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

import AdminUsers from './AdminUsers';
import { WORK_ID_KEY } from '@/lib/utils';

// ---------- mocks ----------

const { mockGet, mockDelete } = vi.hoisted(() => ({
    mockGet: vi.fn(),
    mockDelete: vi.fn(),
}));

vi.mock('axios', () => ({
    default: { get: mockGet, delete: mockDelete },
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

// adminHeaders() sends the token plus the work id saved in this tab
const ADMIN_AUTH = { headers: { Authorization: 'Bearer test-token', 'x-work-id': '1234' } };

// three users as GET /admin/users returns them
const USERS = [
    { id: 'u1', username: 'AdminAsh', email: 'ash@example.com', is_admin: true, member_since: '2026-09-01T12:00:00Z', team_count: 3 },
    { id: 'u2', username: 'Misty', email: 'misty@cerulean.com', is_admin: false, member_since: '2026-10-15T12:00:00Z', team_count: 1 },
    { id: 'u3', username: 'Brock', email: 'brock@pewter.com', is_admin: false, member_since: null, team_count: 0 },
];

// rows open the user's page, so the page sits in a router with a stand-in route for it
function renderPage() {
    return render(
        <MemoryRouter initialEntries={['/admin']}>
            <Routes>
                <Route path="/admin" element={<AdminUsers />} />
                <Route path="/admin/users/:userId" element={<p>User Teams Page</p>} />
            </Routes>
        </MemoryRouter>
    );
}

// the table row that contains the given username
function row(username: string) {
    return screen.getByText(username).closest('tr') as HTMLElement;
}

beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    sessionStorage.setItem(WORK_ID_KEY, '1234');
    mockGet.mockResolvedValue({ data: USERS });
});

// ---------- loading ----------

describe('AdminUsers - loading', () => {
    it('loads every user with the token and the work ID header', async () => {
        renderPage();

        expect(await screen.findByText('Misty')).toBeInTheDocument();
        expect(screen.getByText('3 users')).toBeInTheDocument();
        expect(mockGet).toHaveBeenCalledWith(expect.stringContaining('/admin/users'), ADMIN_AUTH);
    });

    it('says "1 user" for a single user', async () => {
        mockGet.mockResolvedValue({ data: [USERS[1]] });
        renderPage();

        expect(await screen.findByText('1 user')).toBeInTheDocument();
    });

    it('shows each user\'s email, join date and team count', async () => {
        renderPage();
        await screen.findByText('Misty');

        const misty = within(row('Misty'));
        expect(misty.getByText('misty@cerulean.com')).toBeInTheDocument();
        expect(misty.getByText(new Date('2026-10-15T12:00:00Z').toLocaleDateString())).toBeInTheDocument();
        expect(misty.getByText('1')).toBeInTheDocument();
    });

    it('shows a dash when the join date is missing', async () => {
        renderPage();
        await screen.findByText('Brock');

        expect(within(row('Brock')).getByText('—')).toBeInTheDocument();
    });

    it('shows an error if the users cannot be loaded', async () => {
        mockGet.mockRejectedValue(new Error('403'));
        renderPage();

        expect(await screen.findByRole('alert')).toHaveTextContent('Could not load users.');
        expect(screen.getByText('0 users')).toBeInTheDocument();
    });
});

// ---------- search ----------

describe('AdminUsers - search', () => {
    it('filters by username, ignoring capitals', async () => {
        renderPage();
        await screen.findByText('Misty');

        await userEvent.type(screen.getByPlaceholderText('Search username or email'), 'MIS');

        expect(screen.getByText('Misty')).toBeInTheDocument();
        expect(screen.queryByText('Brock')).toBeNull();
        expect(screen.queryByText('AdminAsh')).toBeNull();
    });

    it('filters by email', async () => {
        renderPage();
        await screen.findByText('Misty');

        await userEvent.type(screen.getByPlaceholderText('Search username or email'), 'pewter');

        expect(screen.getByText('Brock')).toBeInTheDocument();
        expect(screen.queryByText('Misty')).toBeNull();
    });

    it('says when nobody matches, and the count still shows every user', async () => {
        renderPage();
        await screen.findByText('Misty');

        await userEvent.type(screen.getByPlaceholderText('Search username or email'), 'gary');

        expect(screen.getByText('No users match "gary"')).toBeInTheDocument();
        expect(screen.getByText('3 users')).toBeInTheDocument();
    });
});

// ---------- rows ----------

describe('AdminUsers - rows', () => {
    it('clicking a row opens that user\'s teams', async () => {
        renderPage();
        await screen.findByText('Misty');

        await userEvent.click(screen.getByText('Misty'));

        expect(screen.getByText('User Teams Page')).toBeInTheDocument();
    });

    it('admins get a badge and no Delete button', async () => {
        renderPage();
        await screen.findByText('AdminAsh');

        const ash = within(row('AdminAsh'));
        expect(ash.getByText('ADMIN')).toBeInTheDocument();
        expect(ash.queryByRole('button', { name: 'Delete' })).toBeNull();
    });

    it('clicking Delete asks to confirm and does not open the user', async () => {
        renderPage();
        await screen.findByText('Misty');

        await userEvent.click(within(row('Misty')).getByRole('button', { name: 'Delete' }));

        expect(screen.getByText('Delete Misty?')).toBeInTheDocument();
        expect(screen.queryByText('User Teams Page')).toBeNull();
        expect(mockDelete).not.toHaveBeenCalled();
    });

    it('Keep cancels the delete', async () => {
        renderPage();
        await screen.findByText('Misty');

        await userEvent.click(within(row('Misty')).getByRole('button', { name: 'Delete' }));
        await userEvent.click(screen.getByRole('button', { name: 'Keep' }));

        expect(screen.queryByText('Delete Misty?')).toBeNull();
        expect(within(row('Misty')).getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    });

    it('only the clicked row asks to confirm', async () => {
        renderPage();
        await screen.findByText('Misty');

        await userEvent.click(within(row('Misty')).getByRole('button', { name: 'Delete' }));

        expect(within(row('Brock')).getByRole('button', { name: 'Delete' })).toBeInTheDocument();
        expect(screen.queryByText('Delete Brock?')).toBeNull();
    });

    it('deletes the user after confirming', async () => {
        mockDelete.mockResolvedValue({ data: { message: 'User deleted' } });
        renderPage();
        await screen.findByText('Misty');

        await userEvent.click(within(row('Misty')).getByRole('button', { name: 'Delete' }));
        await userEvent.click(screen.getByRole('button', { name: 'Delete user' }));

        await waitFor(() => expect(screen.queryByText('Misty')).toBeNull());
        expect(mockDelete).toHaveBeenCalledWith(expect.stringContaining('/admin/users/u2'), ADMIN_AUTH);
        expect(screen.getByText('2 users')).toBeInTheDocument();
    });

    it('keeps the user and shows an error if the delete fails', async () => {
        mockDelete.mockRejectedValue(new Error('500'));
        renderPage();
        await screen.findByText('Misty');

        await userEvent.click(within(row('Misty')).getByRole('button', { name: 'Delete' }));
        await userEvent.click(screen.getByRole('button', { name: 'Delete user' }));

        expect(await screen.findByRole('alert')).toHaveTextContent('Could not delete user.');
        expect(screen.getByText('Misty')).toBeInTheDocument();
        expect(screen.queryByText('Delete Misty?')).toBeNull();
    });
});
