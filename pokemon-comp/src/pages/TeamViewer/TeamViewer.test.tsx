import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

import TeamViewer from './TeamViewer';

// ---------- mocks ----------

const { mockGet, mockPut, mockPost } = vi.hoisted(() => ({
    mockGet: vi.fn(),
    mockPut: vi.fn(),
    mockPost: vi.fn(),
}));

// all backend + GraphQL calls go through axios
vi.mock('axios', () => ({
    default: { get: mockGet, put: mockPut, post: mockPost },
}));

// the page asks supabase for the logged in user's token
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

// ---------- fake PokeAPI data ----------

const GARCHOMP_RAW = {
    types: [{ type: { name: 'dragon' } }, { type: { name: 'ground' } }],
    id: 445,
    name: 'garchomp',
    stats: [
        { stat: { name: 'hp' }, base_stat: 108 },
        { stat: { name: 'attack' }, base_stat: 130 },
        { stat: { name: 'defense' }, base_stat: 95 },
        { stat: { name: 'special-attack' }, base_stat: 80 },
        { stat: { name: 'special-defense' }, base_stat: 85 },
        { stat: { name: 'speed' }, base_stat: 102 },
    ],
    species: { url: 'https://pokeapi.co/api/v2/pokemon-species/445/' },
    abilities: [
        { ability: { name: 'sand-veil' }, is_hidden: false },
        { ability: { name: 'rough-skin' }, is_hidden: true },
    ],
    sprites: { other: { home: { front_default: 'home.png', front_shiny: 'shiny.png', front_female: null, front_shiny_female: null } } },
    moves: [{ move: { name: 'earthquake' } }, { move: { name: 'fire-fang' } }],
};

// REST responses by URL ending (fetch is used for PokeAPI REST)
const REST: Record<string, unknown> = {
    'pokemon/445': GARCHOMP_RAW,
    'pokemon/garchomp': GARCHOMP_RAW,
    'pokemon-species/445/': { gender_rate: 4 },
    // zygarde: its power construct form is merged in, so its ability shows up on zygarde-50
    'pokemon/718': {
        ...GARCHOMP_RAW,
        id: 718,
        name: 'zygarde-50',
        types: [{ type: { name: 'dragon' } }, { type: { name: 'ground' } }],
        species: { url: 'https://pokeapi.co/api/v2/pokemon-species/718/' },
        abilities: [{ ability: { name: 'aura-break' }, is_hidden: false }],
    },
    'pokemon-species/718/': { gender_rate: -1 },
    'pokemon/zygarde-50-power-construct': {
        abilities: [{ ability: { name: 'power-construct' }, is_hidden: false }],
    },
    // picking a form or remapping an old row loads the base by name
    'pokemon/zygarde-50': {
        ...GARCHOMP_RAW,
        id: 718,
        name: 'zygarde-50',
        species: { url: 'https://pokeapi.co/api/v2/pokemon-species/718/' },
        abilities: [{ ability: { name: 'aura-break' }, is_hidden: false }],
    },
    // an old saved row of a form that's now hidden (fake ids for the tests)
    'pokemon/90001': { name: 'zygarde-50-power-construct', abilities: [{ ability: { name: 'power-construct' }, is_hidden: false }] },
    'pokemon/90002': { name: 'minior-orange-meteor', abilities: [{ ability: { name: 'shields-down' }, is_hidden: false }] },
    'pokemon/minior-red-meteor': {
        ...GARCHOMP_RAW,
        id: 774,
        name: 'minior-red-meteor',
        species: { url: 'https://pokeapi.co/api/v2/pokemon-species/774/' },
        abilities: [{ ability: { name: 'shields-down' }, is_hidden: false }],
    },
    'pokemon-species/774/': { gender_rate: -1 },
    // item picker lists: two categories and the berry list (the other categories 404 and are skipped)
    'item-category/held-items': { items: [{ name: 'leftovers' }, { name: 'assault-vest' }] },
    'item-category/choice': { items: [{ name: 'choice-scarf' }] },
    'berry?limit=100': { results: [{ name: 'sitrus' }] },
    'move/earthquake': {
        name: 'earthquake', power: 100, accuracy: 100, pp: 10, effect_chance: null,
        type: { name: 'ground' }, damage_class: { name: 'physical' },
        effect_entries: [{ language: { name: 'en' }, short_effect: 'Hits every adjacent Pokemon.' }],
    },
    'move/fire-fang': {
        name: 'fire-fang', power: 65, accuracy: 95, pp: 15, effect_chance: 10,
        type: { name: 'fire' }, damage_class: { name: 'physical' },
        effect_entries: [{ language: { name: 'en' }, short_effect: 'Has a $effect_chance% chance to burn.' }],
    },
    'item/choice-scarf': {
        name: 'choice-scarf', sprites: { default: 'scarf.png' },
        effect_entries: [{ language: { name: 'en' }, short_effect: 'Raises Speed, locks the holder into one move.' }],
    },
    'ability/rough-skin': {
        name: 'rough-skin',
        effect_entries: [{ language: { name: 'en' }, short_effect: 'Hurts attackers that make contact.' }],
    },
    // no effect text: the card should fall back to the NEWEST English flavor text, with line breaks removed
    'ability/sand-veil': {
        name: 'sand-veil',
        effect_entries: [],
        flavor_text_entries: [
            { language: { name: 'en' }, flavor_text: 'Old description.' },
            { language: { name: 'de' }, flavor_text: 'Deutsch.' },
            { language: { name: 'en' }, flavor_text: 'Boosts evasion\nin a sandstorm.' },
        ],
    },
};

function mockFetch() {
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockImplementation(async (url: string) => {
        const key = Object.keys(REST).find(k => url.endsWith(k));
        return key
            ? { ok: true, json: async () => REST[key] }
            : { ok: false, status: 404, json: async () => ({}) };
    });
}

// one Pokemon the way the GraphQL table query returns it
function gqlMon(id: number, name: string, abilities: string[]) {
    return {
        id,
        name,
        pokemontypes: [{ type: { name: 'dragon' } }, { type: { name: 'ground' } }],
        pokemonstats: [{ base_stat: 102, stat: { name: 'speed' } }],
        pokemonabilities: abilities.map(a => ({ ability: { name: a } })),
    };
}

// GraphQL (axios.post): the Pokemon table, the move name list, and move learners
function mockGraphQL() {
    mockPost.mockImplementation(async (_url: string, body: { query: string }) => {
        if (body.query.includes('pokemonforms')) {
            return { data: { data: { pokemon: [
                gqlMon(445, 'garchomp', ['rough-skin']),
                gqlMon(718, 'zygarde-50', ['aura-break']),
                gqlMon(774, 'minior-red-meteor', ['shields-down']),
                // these three should never show in the browser
                gqlMon(10118, 'zygarde-50-power-construct', ['power-construct']),   //merged into zygarde-50
                gqlMon(10130, 'minior-orange-meteor', ['shields-down']),            //cosmetic
                gqlMon(10136, 'minior-red', ['shields-down']),                      //battle form
            ] } } };
        }
        // the battle forms query asks for names _in a list
        if (body.query.includes('_in')) {
            return { data: { data: { pokemon: [gqlMon(10058, 'garchomp-mega', ['sand-force'])] } } };
        }
        if (body.query.includes('pokemonmoves')) {
            return { data: { data: { move: [{ name: 'earthquake' }, { name: 'fire-fang' }] } } };
        }
        return { data: { data: { pokemon: [] } } };
    });
}

// a saved team as the backend returns it
const SAVED_TEAM = {
    name: 'Rain Balance',
    team_pokemon: [{
        slot: 0, species_id: 445, item: 'choice-scarf',
        move1: 'earthquake', move2: 'fire-fang', move3: null, move4: null,
        nature: 'jolly', ability: 'rough-skin', gender: 'male', shiny: false, level: 50,
        ev_hp: 0, ev_atk: 252, ev_def: 0, ev_spa: 0, ev_spd: 4, ev_spe: 252,
    }],
};

// TeamViewer reads :teamId from the URL, so it has to sit inside a matching Route
function renderViewer() {
    return render(
        <MemoryRouter initialEntries={['/team-viewer/team-1']}>
            <Routes>
                <Route path="/team-viewer/:teamId" element={<TeamViewer />} />
                <Route path="/browse-teams" element={<p>Browse Teams Page</p>} />
            </Routes>
        </MemoryRouter>
    );
}

beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
    mockFetch();
    mockGraphQL();
    mockGet.mockResolvedValue({ data: { name: '', team_pokemon: [] } });
    mockPut.mockResolvedValue({ data: {} });
});

// ---------- first render ----------

describe('TeamViewer - empty team', () => {
    it('renders the background, team name input and Save Team button', () => {
        renderViewer();

        expect(screen.getByTestId('hexagon-background')).toBeTruthy();
        expect(screen.getByPlaceholderText('Team Name')).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Save Team' })).toBeTruthy();
    });

    it('renders six empty slots, each with an Add button', () => {
        const { container } = renderViewer();

        expect(container.querySelectorAll('.team_slot')).toHaveLength(6);
        expect(screen.getAllByAltText('Empty team slot')).toHaveLength(6);
        expect(screen.getAllByRole('button', { name: 'Add' })).toHaveLength(6);
    });

    it('holds a typed team name', () => {
        renderViewer();
        const input = screen.getByPlaceholderText('Team Name') as HTMLInputElement;

        fireEvent.change(input, { target: { value: 'Rain Team' } });

        expect(input.value).toBe('Rain Team');
    });

    it('does not show Delete buttons, a status message or a modal on first render', () => {
        renderViewer();

        expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
        expect(screen.queryByText('Saved')).toBeNull();
        expect(screen.queryByText('Save Failed')).toBeNull();
    });

    it('goes back to Browse Teams from the back link', async () => {
        renderViewer();

        await userEvent.click(screen.getByRole('button', { name: '← Your teams' }));

        expect(screen.getByText('Browse Teams Page')).toBeInTheDocument();
    });
});

// ---------- loading and saving ----------

describe('TeamViewer - loading and saving', () => {
    it('loads the team name and its Pokemon from the backend with the user token', async () => {
        mockGet.mockResolvedValue({ data: SAVED_TEAM });
        renderViewer();

        expect(await screen.findByDisplayValue('Rain Balance')).toBeInTheDocument();
        expect(await screen.findByText('garchomp')).toBeInTheDocument();
        expect(mockGet).toHaveBeenCalledWith(
            expect.stringContaining('/teams/team-1'),
            { headers: { Authorization: 'Bearer test-token' } }
        );
        // slot 0 filled, the other 5 still empty
        expect(screen.getAllByRole('button', { name: 'Add' })).toHaveLength(5);
    });

    it('saves the whole team in one PUT and shows Saved', async () => {
        mockGet.mockResolvedValue({ data: SAVED_TEAM });
        renderViewer();
        await screen.findByText('garchomp');

        await userEvent.click(screen.getByRole('button', { name: 'Save Team' }));

        expect(await screen.findByText('Saved')).toBeInTheDocument();
        expect(mockPut).toHaveBeenCalledWith(
            expect.stringContaining('/teams/team-1'),
            {
                name: 'Rain Balance',
                pokemon: [{
                    slot: 0, species_id: 445, item: 'choice-scarf',
                    moves: ['earthquake', 'fire-fang', null, null],
                    nature: 'jolly', ability: 'rough-skin', gender: 'male', shiny: false, level: 50,
                    evs: { hp: 0, atk: 252, def: 0, spatk: 0, spdef: 4, spe: 252 },
                }],
            },
            { headers: { Authorization: 'Bearer test-token' } }
        );
    });

    it('shows Save Failed when the backend rejects the save', async () => {
        mockPut.mockRejectedValue(new Error('500'));
        renderViewer();

        await userEvent.click(screen.getByRole('button', { name: 'Save Team' }));

        expect(await screen.findByText('Save Failed')).toBeInTheDocument();
    });

    it('removes a Pokemon from its slot with Delete', async () => {
        mockGet.mockResolvedValue({ data: SAVED_TEAM });
        renderViewer();
        await screen.findByText('garchomp');

        await userEvent.click(screen.getByRole('button', { name: 'Delete' }));

        expect(screen.queryByText('garchomp')).toBeNull();
        expect(screen.getAllByRole('button', { name: 'Add' })).toHaveLength(6);
    });
});

// ---------- adding and editing ----------

describe('TeamViewer - adding and editing', () => {
    it('Add opens the browser; picking a Pokemon fills the slot and opens the editor', async () => {
        renderViewer();

        await userEvent.click(screen.getAllByRole('button', { name: 'Add' })[0]);
        const browserRow = await screen.findByText('garchomp');
        await userEvent.click(browserRow);

        // the editor (inside the popup) shows the new Pokemon's details
        expect(await screen.findByText('Lv.50')).toBeInTheDocument();
        // the browser closed when the editor opened: never two popups at once
        expect(document.querySelectorAll('.modal-overlay')).toHaveLength(1);
        expect(screen.queryByPlaceholderText('Search for a pokemon...')).toBeNull();
    });

    it('Save in the editor closes it and keeps the Pokemon in the slot', async () => {
        renderViewer();
        await userEvent.click(screen.getAllByRole('button', { name: 'Add' })[0]);
        await userEvent.click(await screen.findByText('garchomp'));
        await screen.findByText('Lv.50');

        await userEvent.click(screen.getByRole('button', { name: 'Save' }));

        expect(document.querySelector('.modal-overlay')).toBeNull();
        expect(screen.getByText('garchomp')).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: 'Add' })).toHaveLength(5);
    });

    it('clicking a filled slot opens the editor with rich move and item cards', async () => {
        mockGet.mockResolvedValue({ data: SAVED_TEAM });
        renderViewer();

        await userEvent.click(await screen.findByText('garchomp'));

        // details come from PokeAPI REST through loadDetails
        expect(await screen.findByText('Hits every adjacent Pokemon.')).toBeInTheDocument();
        // $effect_chance is filled in with the move's real chance
        expect(await screen.findByText('Has a 10% chance to burn.')).toBeInTheDocument();
        expect(await screen.findByText('Raises Speed, locks the holder into one move.')).toBeInTheDocument();
    });

    it('the item picker lists items from the categories, every berry and the primal orbs', async () => {
        mockGet.mockResolvedValue({ data: SAVED_TEAM });
        renderViewer();

        await userEvent.click(await screen.findByText('garchomp'));
        await userEvent.click(await screen.findByText('Raises Speed, locks the holder into one move.'));
        const search = screen.getByPlaceholderText('Search Items...');

        await userEvent.type(search, 'assault');
        expect(await screen.findByText('assault vest')).toBeInTheDocument();   // from held-items (shown with spaces)

        await userEvent.clear(search);
        await userEvent.type(search, 'sitrus');
        expect(await screen.findByText('sitrus berry')).toBeInTheDocument();   // berry list + "-berry"

        await userEvent.clear(search);
        await userEvent.type(search, 'blue');
        expect(await screen.findByText('blue orb')).toBeInTheDocument();       // added by name
    });

    it('Zygarde gets Power Construct from its merged form', async () => {
        mockGet.mockResolvedValue({ data: {
            name: 'Zygarde Test',
            team_pokemon: [{ ...SAVED_TEAM.team_pokemon[0], species_id: 718, item: null, ability: 'aura-break' }],
        } });
        renderViewer();

        await userEvent.click(await screen.findByText('zygarde 50'));
        await userEvent.click(screen.getByRole('tab', { name: 'Details' }));

        expect(screen.getByRole('radio', { name: /aura break/ })).toBeInTheDocument();
        expect(screen.getByRole('radio', { name: /power construct/ })).toBeInTheDocument();
    });

    it('ability cards fall back to the newest English flavor text', async () => {
        mockGet.mockResolvedValue({ data: SAVED_TEAM });
        renderViewer();
        await userEvent.click(await screen.findByText('garchomp'));

        await userEvent.click(screen.getByRole('tab', { name: 'Details' }));

        const sandVeil = screen.getByRole('radio', { name: /sand veil/ });
        await waitFor(() => expect(within(sandVeil).getByText('Boosts evasion in a sandstorm.')).toBeInTheDocument());
    });

    it('Cancel in the editor closes it', async () => {
        mockGet.mockResolvedValue({ data: SAVED_TEAM });
        renderViewer();
        await userEvent.click(await screen.findByText('garchomp'));

        await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

        expect(document.querySelector('.modal-overlay')).toBeNull();
    });
});


// ---------- battle forms and hidden forms ----------

// the Pokemon sent in the last Save Team PUT
function lastSavedPokemon() {
    const body = mockPut.mock.calls[mockPut.mock.calls.length - 1][1];
    return body.pokemon;
}

describe('TeamViewer - forms', () => {
    it('the browser hides merged, cosmetic and battle form rows', async () => {
        renderViewer();
        await userEvent.click(screen.getAllByRole('button', { name: 'Add' })[0]);
        await screen.findByText('garchomp');

        const names = Array.from(document.querySelectorAll('.row_name')).map(el => el.textContent);
        expect(names).toEqual(['garchomp', 'zygarde 50', 'minior red meteor']);
    });

    it('a merged form\'s ability is added to its target for the ability filter', async () => {
        renderViewer();
        await userEvent.click(screen.getAllByRole('button', { name: 'Add' })[0]);
        await screen.findByText('garchomp');

        await userEvent.click(screen.getByRole('button', { name: 'Add Filter' }));
        await userEvent.click(screen.getByRole('button', { name: 'Ability' }));
        await userEvent.type(screen.getByPlaceholderText('Search for an ability...'), 'power');
        await userEvent.click(screen.getByRole('button', { name: 'power construct' }));
        await userEvent.click(screen.getByRole('button', { name: 'Apply' }));

        const names = Array.from(document.querySelectorAll('.row_name')).map(el => el.textContent);
        expect(names).toEqual(['zygarde 50']);
    });

    it('picking a form adds its base Pokemon holding the item the form needs', async () => {
        renderViewer();
        await userEvent.click(screen.getAllByRole('button', { name: 'Add' })[0]);
        await userEvent.click(await screen.findByRole('button', { name: 'Show Battle Forms' }));

        await userEvent.click(await screen.findByText('garchomp mega'));
        await screen.findByText('Lv.50');
        await userEvent.click(screen.getByRole('button', { name: 'Save' }));
        await userEvent.click(screen.getByRole('button', { name: 'Save Team' }));

        await screen.findByText('Saved');
        expect(lastSavedPokemon()[0]).toMatchObject({ species_id: 445, item: 'garchompite' });
    });

    it('an old saved merged form opens as its target with the merged ability selected', async () => {
        mockGet.mockResolvedValue({ data: {
            name: 'Old Team',
            team_pokemon: [{ ...SAVED_TEAM.team_pokemon[0], species_id: 90001, item: null, ability: null }],
        } });
        renderViewer();

        expect(await screen.findByText('zygarde 50')).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: 'Save Team' }));

        await screen.findByText('Saved');
        expect(lastSavedPokemon()[0]).toMatchObject({ species_id: 718, ability: 'power-construct' });
    });

    it('an old saved cosmetic form opens as its target', async () => {
        mockGet.mockResolvedValue({ data: {
            name: 'Old Team',
            team_pokemon: [{ ...SAVED_TEAM.team_pokemon[0], species_id: 90002, item: null, ability: null }],
        } });
        renderViewer();

        expect(await screen.findByText('minior red meteor')).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: 'Save Team' }));

        await screen.findByText('Saved');
        expect(lastSavedPokemon()[0]).toMatchObject({ species_id: 774, ability: 'shields-down' });
    });
});