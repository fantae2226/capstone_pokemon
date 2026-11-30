import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

import AdminLogin from './AdminLogin';
import { WORK_ID_KEY } from '@/lib/utils';

// ---------- mocks ----------

const { mockPost, mockSetSession } = vi.hoisted(() => ({
    mockPost: vi.fn(),
    mockSetSession: vi.fn(),
}));

// isAxiosError is real logic in axios, so the mock copies it: true for errors that say they're axios errors
vi.mock('axios', () => ({
    default: {
        post: mockPost,
        isAxiosError: (err: { isAxiosError?: boolean } | undefined) => err?.isAxiosError === true,
    },
}));

vi.mock('@/lib/supabase', () => ({
    default: { auth: { setSession: mockSetSession } },
}));

// purely visual background, swapped for a plain div
vi.mock('@/components/animate-ui/components/backgrounds/hexagon', () => ({
    HexagonBackground: () => <div data-testid="hexagon-background" />,
}));

// ---------- helpers ----------

// the page navigates to /admin and links to /, so both get stand-in routes
function renderPage() {
    return render(
        <MemoryRouter initialEntries={['/admin/login']}>
            <Routes>
                <Route path="/admin/login" element={<AdminLogin />} />
                <Route path="/admin" element={<p>Admin Users Page</p>} />
                <Route path="/" element={<p>Regular Login Page</p>} />
            </Routes>
        </MemoryRouter>
    );
}

// fills all three fields and presses Login
async function submit(email = 'admin@example.com', password = 'Admin123!', workId = '1234') {
    await userEvent.type(screen.getByLabelText('Email'), email);
    await userEvent.type(screen.getByLabelText('Password'), password);
    await userEvent.type(screen.getByLabelText('Work ID'), workId);
    await userEvent.click(screen.getByRole('button', { name: 'Login' }));
}

beforeEach(() => {
    sessionStorage.clear();
    mockSetSession.mockResolvedValue({ data: {}, error: null });
});

// ---------- form ----------

describe('AdminLogin - form', () => {
    it('renders the email, password and work ID fields', () => {
        renderPage();

        expect(screen.getByRole('heading', { name: 'Admin login' })).toBeInTheDocument();
        expect(screen.getByLabelText('Email')).toBeInTheDocument();
        expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
        expect(screen.getByLabelText('Work ID')).toHaveAttribute('type', 'password');
    });

    it('links back to the regular login page', async () => {
        renderPage();

        await userEvent.click(screen.getByRole('link', { name: 'Back to regular login' }));

        expect(screen.getByText('Regular Login Page')).toBeInTheDocument();
    });
});

// ---------- logging in ----------

describe('AdminLogin - logging in', () => {
    it('sends all three fields to the backend', async () => {
        mockPost.mockResolvedValue({ data: { access_token: 'a', refresh_token: 'r' } });
        renderPage();

        await submit();

        expect(mockPost).toHaveBeenCalledWith(
            expect.stringContaining('/admin/login'),
            { email: 'admin@example.com', password: 'Admin123!', workId: '1234' }
        );
    });

    it('saves the work ID, hands the tokens to Supabase and opens /admin', async () => {
        mockPost.mockResolvedValue({ data: { access_token: 'access-1', refresh_token: 'refresh-1' } });
        renderPage();

        await submit('admin@example.com', 'Admin123!', ' 1234 ');

        expect(await screen.findByText('Admin Users Page')).toBeInTheDocument();
        // spaces around the work id are trimmed before saving
        expect(sessionStorage.getItem(WORK_ID_KEY)).toBe('1234');
        expect(mockSetSession).toHaveBeenCalledWith({ access_token: 'access-1', refresh_token: 'refresh-1' });
    });

    it('shows "Invalid credentials" when the backend says no, and saves nothing', async () => {
        mockPost.mockRejectedValue({ isAxiosError: true, response: { status: 401 } });
        renderPage();

        await submit();

        expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials');
        expect(sessionStorage.getItem(WORK_ID_KEY)).toBeNull();
        expect(mockSetSession).not.toHaveBeenCalled();
        expect(screen.queryByText('Admin Users Page')).toBeNull();
    });

    it('shows a server message when the backend cannot be reached', async () => {
        // an axios error with no response means the request never got an answer
        mockPost.mockRejectedValue({ isAxiosError: true });
        renderPage();

        await submit();

        expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server. Try again.');
    });

    it('disables the button while signing in, then turns it back on', async () => {
        // a promise we finish by hand, so the test can look at the page mid-request
        let reject!: (err: unknown) => void;
        mockPost.mockReturnValue(new Promise((_, r) => { reject = r; }));
        renderPage();

        await submit();
        expect(screen.getByRole('button', { name: 'Signing in...' })).toBeDisabled();

        reject({ isAxiosError: true, response: { status: 401 } });
        await waitFor(() => expect(screen.getByRole('button', { name: 'Login' })).toBeEnabled());
    });
});
