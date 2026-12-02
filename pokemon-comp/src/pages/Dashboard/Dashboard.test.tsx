import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

import Dashboard from './Dashboard';
import Navbar from './Navbar';
import { WORK_ID_KEY } from '@/lib/utils';
import { MUTE_KEY, setMuted } from '@/lib/sound';

// ---------- mocks ----------

const { mockGet, mockPost, auth } = vi.hoisted(() => ({
    mockGet: vi.fn(),
    mockPost: vi.fn(),
    // what useAuth() returns; each test sets it to signed in, signed out or loading
    auth: { session: null as { access_token: string } | null, loading: false, username: null as string | null },
}));

vi.mock('axios', () => ({
    default: {
        get: mockGet,
        post: mockPost,
        isAxiosError: (err: { isAxiosError?: boolean } | undefined) => err?.isAxiosError === true,
    },
}));

vi.mock('@/context/AuthContext', () => ({
    useAuth: () => auth,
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

// ---------- data ----------

const AUTH = { headers: { Authorization: 'Bearer test-token' } };

// GET /stats/most-used
const MOST_USED = {
    total_teams: 10,
    pokemon: [
        { rank: 1, species_id: 445, teams: 3, usage: 30 },
        { rank: 2, species_id: 9, teams: 1, usage: 10 },
    ],
};

// what PokeAPI sends back for each species (only the parts the dashboard reads)
const POKEAPI: Record<number, object> = {
    445: {
        name: 'garchomp',
        types: [{ type: { name: 'dragon' } }, { type: { name: 'ground' } }],
        sprites: { other: { home: { front_default: 'garchomp.png' } } },
        stats: [
            { base_stat: 108, stat: { name: 'hp' } },
            { base_stat: 130, stat: { name: 'attack' } },
            { base_stat: 95, stat: { name: 'defense' } },
            { base_stat: 80, stat: { name: 'special-attack' } },
            { base_stat: 85, stat: { name: 'special-defense' } },
            { base_stat: 102, stat: { name: 'speed' } },
        ],
    },
    9: {
        name: 'blastoise',
        types: [{ type: { name: 'water' } }],
        sprites: { other: { home: { front_default: 'blastoise.png' } } },
        stats: [
            { base_stat: 79, stat: { name: 'hp' } },
            { base_stat: 83, stat: { name: 'attack' } },
            { base_stat: 100, stat: { name: 'defense' } },
            { base_stat: 85, stat: { name: 'special-attack' } },
            { base_stat: 105, stat: { name: 'special-defense' } },
            { base_stat: 78, stat: { name: 'speed' } },
        ],
    },
};

// GET /teams: 4 teams, newest edit first (the backend sorts them)
function teamRow(id: string, name: string) {
    return {
        id,
        name,
        updated_at: new Date().toISOString(),
        team_pokemon: [{ slot: 0, species_id: 445, shiny: false, gender: null }],
    };
}
const TEAMS = [teamRow('t1', 'Rain Balance'), teamRow('t2', 'Trick Room'), teamRow('t3', 'Hyper Offense'), teamRow('t4', 'Old Team')];

// ---------- helpers ----------

// answers each GET by its url; teams can be swapped per test
function mockBackend(teams: object[] = TEAMS) {
    mockGet.mockImplementation((url: string) => {
        if (url.includes('/stats/most-used')) return Promise.resolve({ data: MOST_USED });
        if (url.includes('/teams')) return Promise.resolve({ data: teams });
        return Promise.reject(new Error(`unexpected GET ${url}`));
    });
}

// PokeAPI is reached with fetch, not axios; skipIds fail like a bad request
function mockPokeApi(skipIds: number[] = []) {
    vi.stubGlobal('fetch', vi.fn((url: string) => {
        const id = Number(url.split('/').pop());
        if (skipIds.includes(id)) return Promise.resolve({ ok: false, status: 500 });
        return Promise.resolve({ ok: true, json: async () => POKEAPI[id] });
    }));
}

function signedIn() { auth.session = { access_token: 'test-token' }; auth.loading = false; auth.username = 'TestUser1'; }
function signedOut() { auth.session = null; auth.loading = false; auth.username = null; }
// the dashboard sends people to /, /team-viewer/:id and more, so each gets a stand-in page
function renderDashboard() {
    return render(
        <MemoryRouter initialEntries={['/dashboard']}>
            <Routes>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/" element={<p>Login Page</p>} />
                <Route path="/team-viewer/:teamId" element={<p>Team Viewer Page</p>} />
            </Routes>
        </MemoryRouter>
    );
}

function renderNavbar() {
    return render(
        <MemoryRouter initialEntries={['/dashboard']}>
            <Routes>
                <Route path="/dashboard" element={<Navbar />} />
                <Route path="/" element={<p>Login Page</p>} />
                <Route path="/browse-teams" element={<p>Browse Teams Page</p>} />
                <Route path="/user-settings" element={<p>User Settings Page</p>} />
                <Route path="/admin" element={<p>Admin Page</p>} />
            </Routes>
        </MemoryRouter>
    );
}

// the title of each "Recently edited" row, top to bottom
function rowTitles() {
    return Array.from(document.querySelectorAll('.recent_row_title')).map(el => el.textContent);
}

beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    sessionStorage.clear();
    setMuted(false); // sound starts on in every test
    signedIn();
    mockBackend();
    mockPokeApi();
});

afterEach(() => {
    vi.unstubAllGlobals();
});

// ---------- navbar ----------

describe('Navbar', () => {
    it('renders the logo, Browse Teams and the user button when signed in', () => {
        renderNavbar();

        expect(screen.getByText('Poke-Comp')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Browse Teams' })).toBeInTheDocument();
        expect(screen.getByText('TestUser1')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
    });

    it('shows Sign in instead of the user button when signed out', () => {
        signedOut();
        renderNavbar();

        expect(screen.queryByText('TestUser1')).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
        expect(screen.getByText('Login Page')).toBeInTheDocument();
    });

    it('toggles the mobile menu when the hamburger is clicked', () => {
        const { container } = renderNavbar();
        const nav = container.querySelector('.main_nav')!;

        expect(nav.className).not.toContain('menu-open');
        fireEvent.click(container.querySelector('.menu_hamburger')!);
        expect(nav.className).toContain('menu-open');
        fireEvent.click(container.querySelector('.menu_hamburger')!);
        expect(nav.className).not.toContain('menu-open');
    });

    it('highlights Dashboard on the dashboard', () => {
        renderNavbar();

        expect(screen.getByRole('button', { name: 'Dashboard' })).toHaveClass('active');
    });

    it('links Browse Teams to /browse-teams', () => {
        renderNavbar();

        fireEvent.click(screen.getByRole('button', { name: 'Browse Teams' }));

        expect(screen.getByText('Browse Teams Page')).toBeInTheDocument();
    });

    it('links the user button to /user-settings', () => {
        renderNavbar();

        fireEvent.click(screen.getByText('TestUser1').closest('button')!);

        expect(screen.getByText('User Settings Page')).toBeInTheDocument();
    });

    it('only shows the Admin link after an admin login', () => {
        renderNavbar();
        expect(screen.queryByRole('button', { name: 'Admin' })).toBeNull();
    });

    it('the Admin link goes to /admin when a work id is saved', () => {
        sessionStorage.setItem(WORK_ID_KEY, '1234');
        renderNavbar();

        fireEvent.click(screen.getByRole('button', { name: 'Admin' }));

        expect(screen.getByText('Admin Page')).toBeInTheDocument();
    });

    it('mute button turns sound off and back on, and remembers it', () => {
        renderNavbar();
        const button = screen.getByRole('button', { name: 'Turn sound off' });
        expect(button).toHaveAttribute('aria-pressed', 'false');

        fireEvent.click(button);
        expect(button).toHaveAccessibleName('Turn sound on');
        expect(button).toHaveAttribute('aria-pressed', 'true');
        expect(localStorage.getItem(MUTE_KEY)).toBe('true');

        fireEvent.click(button);
        expect(button).toHaveAccessibleName('Turn sound off');
        expect(localStorage.getItem(MUTE_KEY)).toBe('false');
    });

    it('mute button shows the saved setting when the page loads', () => {
        setMuted(true);
        renderNavbar();

        expect(screen.getByRole('button', { name: 'Turn sound on' })).toHaveAttribute('aria-pressed', 'true');
    });
});

// ---------- most used ----------

describe('Dashboard - most used', () => {
    it('loads the top Pokemon and fills them in from PokeAPI', async () => {
        renderDashboard();

        expect(await screen.findByRole('heading', { name: 'Top 2 across all teams' })).toBeInTheDocument();
        expect(screen.getByText('garchomp')).toBeInTheDocument();
        expect(screen.getByText('30% of teams')).toBeInTheDocument();
        expect(screen.getByText('BST 600')).toBeInTheDocument();
        expect(fetch).toHaveBeenCalledWith('https://pokeapi.co/api/v2/pokemon/445');
    });

    it('asks for most used without a login token (the route is public)', async () => {
        signedOut();
        renderDashboard();

        await screen.findByText('garchomp');
        expect(mockGet).toHaveBeenCalledWith(expect.stringContaining('/stats/most-used'));
    });

    it('skips a card PokeAPI fails on and keeps the rest', async () => {
        mockPokeApi([9]);
        renderDashboard();

        expect(await screen.findByRole('heading', { name: 'Top 1 across all teams' })).toBeInTheDocument();
        expect(screen.queryByText('blastoise')).toBeNull();
    });

    it('shows no carousel if the usage stats cannot be loaded', async () => {
        mockGet.mockImplementation((url: string) =>
            url.includes('/stats/most-used') ? Promise.reject(new Error('500')) : Promise.resolve({ data: TEAMS })
        );
        renderDashboard();

        await screen.findByText('Rain Balance');
        expect(screen.queryByText('MOST USED')).toBeNull();
    });
});

// ---------- your teams ----------

describe('Dashboard - your teams', () => {
    it('signed out: asks to sign in, with no import or New Team, and never loads teams', async () => {
        signedOut();
        renderDashboard();

        expect(await screen.findByText('Sign in to build your own teams')).toBeInTheDocument();
        expect(screen.queryByPlaceholderText('Enter team code')).toBeNull();
        expect(screen.queryByRole('button', { name: '+ New Team' })).toBeNull();
        expect(mockGet).not.toHaveBeenCalledWith(expect.stringContaining('/teams'), expect.anything());
    });

    it('signed out: the Sign in button goes to the login page', async () => {
        signedOut();
        renderDashboard();

        const prompt = (await screen.findByText('Sign in to build your own teams')).closest('.teams_prompt') as HTMLElement;
        fireEvent.click(prompt.querySelector('button')!);

        expect(screen.getByText('Login Page')).toBeInTheDocument();
    });

    it('while the session is still loading, shows neither the prompt nor any rows', () => {
        auth.session = null;
        auth.loading = true;
        renderDashboard();

        expect(screen.queryByText('Sign in to build your own teams')).toBeNull();
        expect(screen.queryByText('Build your first team')).toBeNull();
        expect(rowTitles()).toEqual([]);
    });

    it('a new user with no teams gets the "build your first team" invite', async () => {
        mockBackend([]);
        renderDashboard();

        expect(await screen.findByText('Build your first team')).toBeInTheDocument();
    });

    it('shows only the 3 most recently edited teams, using the login token', async () => {
        renderDashboard();

        await screen.findByText('Rain Balance');
        expect(rowTitles()).toEqual(['Rain Balance', 'Trick Room', 'Hyper Offense']);
        expect(mockGet).toHaveBeenCalledWith(expect.stringContaining('/teams'), AUTH);
    });

    it('treats a failed teams request like having no teams', async () => {
        mockGet.mockImplementation((url: string) =>
            url.includes('/stats/most-used') ? Promise.resolve({ data: MOST_USED }) : Promise.reject(new Error('500'))
        );
        renderDashboard();

        expect(await screen.findByText('Build your first team')).toBeInTheDocument();
    });

    it('clicking a row opens that team in the editor', async () => {
        renderDashboard();

        fireEvent.click(await screen.findByText('Trick Room'));

        expect(screen.getByText('Team Viewer Page')).toBeInTheDocument();
    });

    it('+ New Team makes a team and goes straight into the editor', async () => {
        mockPost.mockResolvedValue({ data: { id: 'new-team' } });
        renderDashboard();
        await screen.findByText('Rain Balance');

        fireEvent.click(screen.getByRole('button', { name: '+ New Team' }));

        expect(await screen.findByText('Team Viewer Page')).toBeInTheDocument();
        expect(mockPost).toHaveBeenCalledWith(expect.stringContaining('/teams'), {}, AUTH);
    });

    it('the invite\'s + New Team works too', async () => {
        mockBackend([]);
        mockPost.mockResolvedValue({ data: { id: 'new-team' } });
        renderDashboard();

        const invite = (await screen.findByText('Build your first team')).closest('.teams_prompt') as HTMLElement;
        fireEvent.click(invite.querySelector('button')!);

        expect(await screen.findByText('Team Viewer Page')).toBeInTheDocument();
    });

    it('an imported team goes to the top and there are still only 3 rows', async () => {
        mockPost.mockResolvedValue({ data: teamRow('copy-1', 'Imported Team') });
        renderDashboard();
        await screen.findByText('Rain Balance');

        await userEvent.type(screen.getByPlaceholderText('Enter team code'), '123456789012');
        await userEvent.click(screen.getByRole('button', { name: 'Import' }));

        await waitFor(() => expect(rowTitles()).toEqual(['Imported Team', 'Rain Balance', 'Trick Room']));
    });
});