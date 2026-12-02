import { HexagonBackground } from "@/components/animate-ui/components/backgrounds/hexagon"
import { useState, useEffect, useCallback } from "react"
import { useParams, useNavigate } from "react-router-dom";
import pokeball from '../../assets/Pokeball.png';
import type { TeamPokemon } from "@/types/pokemon";
import PokemonEditor from "@/components/PokemonEditor/PokemonEditor";
// import SearchPicker from "@/components/SearchPicker/SearchPicker";
import Modal from "@/components/Modal/Modal";
import PokemonBrowser from "@/components/PokemonBrowser/PokemonBrowser";
import type { PokemonSummary, DetailKind, DetailMaps, MoveInfo, ItemInfo, AbilityInfo, FormInfo } from "@/types/pokemon";
import { FORM_MERGES, SPECIAL_FORMS, COSMETIC_FORMS, baseOfForm } from "@/data/specialForms";
import { playSound } from "@/lib/sound";
import './TeamViewer.css';
import Navbar from "../Dashboard/Navbar";
import axios from "axios";
import { findStat, authHeader, API } from "@/lib/utils";

const TEAM_SIZE = 6;

function withSprite(p: TeamPokemon) : TeamPokemon{
    const s = p.sprites;
    const female = p.gender === 'female';
    const url = p.shiny
        ? (female && s.shinyFemale) || s.shiny
        : (female && s.female) || s.default;
    return {...p, spriteUrl: url || s.default};
}

//function to read data from PokeAPI and shap it into a TeamPokemon
async function fetchPokemon(idOrName:number | string): Promise<TeamPokemon> {
    const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${idOrName}`);
    if(!res.ok) throw new Error(`PokeAPI request failed: ${res.status}`);

    const data = await res.json();
    
    //old saved teams can hold a form that's now hidden: load the pokemon it belongs to instead
    const mergedInto = FORM_MERGES[data.name];
    const target = mergedInto ?? COSMETIC_FORMS[data.name];
    if(target){
        const pokemon = await fetchPokemon(target);
        if(!mergedInto) return pokemon;

        //a merged form (zygarde power construct, greninja battle bond...) keeps its own ability selected
        return { ...pokemon, ability: data.abilities[0]?.ability.name ?? pokemon.ability };
    }

    const speciesRes = await fetch(data.species.url);
    if(!speciesRes.ok) throw new Error(`PokeAPI species request failed: ${speciesRes.status}`);
    const speciesData = await speciesRes.json();
    const genderRate = speciesData.gender_rate;
    const genderOptions: ('male' | 'female')[] =
        genderRate === -1 ? []
        : genderRate === 0 ? ['male']
        : genderRate === 8 ? ['female']
        : ['male', 'female'];
    
    const availableAbilities = data.abilities.map((a: any) => ({ name: a.ability.name, hidden: a.is_hidden }));

    //forms merged into this one (zygarde's power construct forms) add their abilities to its list
    const mergedForms = Object.keys(FORM_MERGES).filter(form => FORM_MERGES[form] === data.name);

    for(const form of mergedForms){
        const formRes = await fetch(`https://pokeapi.co/api/v2/pokemon/${form}`);
        if(!formRes.ok) continue;
        const formData = await formRes.json();
        formData.abilities.forEach((a: any) => {
            if(!availableAbilities.some((existing: { name: string }) => existing.name === a.ability.name)){
                availableAbilities.push({ name: a.ability.name, hidden: a.is_hidden });
            }
        });
    }

    const home = data.sprites.other.home;


    return withSprite({
        id: String(data.id), //note: this is species id for the pokemon, dont forget
        name: data.name,
        spriteUrl: home.front_default ?? pokeball,
        types: data.types.map((t: any) => t.type.name),
        baseStats: {
            hp: findStat(data.stats, 'hp'),
            atk: findStat(data.stats, 'attack'),
            def: findStat(data.stats, 'defense'),
            spatk: findStat(data.stats, 'special-attack'),
            spdef: findStat(data.stats, 'special-defense'),
            spe: findStat(data.stats, 'speed')
        },
        moves: [null, null, null, null],
        item: null,
        availableMoves: data.moves.map((m: any) => m.move.name),

        //defaults for a freshly picked pokemon
        nature: 'serious',
        ability: availableAbilities[0]?.name ?? null, //first ability = regular slot 1
        availableAbilities,
        gender: genderOptions[0] ?? null, //male if it can be either
        genderOptions,
        shiny: false,
        level: 50,
        evs: { hp: 0, atk: 0, def: 0, spatk: 0, spdef: 0, spe: 0 },
        sprites: {
            default: home.front_default ?? pokeball,
            shiny: home.front_shiny,
            female: home.front_female,
            shinyFemale: home.front_shiny_female
        }
    });
}

const GRAPHQL_URL = 'https://graphql.pokeapi.co/v1beta2';
const SPRITE_URL = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home';

let pokemonTableCache: Promise<PokemonSummary[]> | null = null;

//excluded forms - costume and event forms that aren't battle only, causing the query to leave them in unless i manually remove them
const EXCLUDED_FORMS = ['-totem', 'pikachu-', '-starter', 'eternatus-eternamax', 'gimmighoul-roaming'];


//turns one raw GraphQL pokemon into the shape the table uses
function toSummary(raw: any): PokemonSummary {
    return {
        id: String(raw.id),
        name: raw.name,
        spriteUrl: `${SPRITE_URL}/${raw.id}.png`,
        types: raw.pokemontypes.map((t: any) => t.type.name),
        baseStats: {
            hp: findStat(raw.pokemonstats, 'hp'),
            atk: findStat(raw.pokemonstats, 'attack'),
            def: findStat(raw.pokemonstats, 'defense'),
            spatk: findStat(raw.pokemonstats, 'special-attack'),
            spdef: findStat(raw.pokemonstats, 'special-defense'),
            spe: findStat(raw.pokemonstats, 'speed')
        },
        abilities: raw.pokemonabilities.map( (a: any) => a.ability.name)
    };
}

function fetchAllPokemon(): Promise<PokemonSummary[]> {
    if(!pokemonTableCache) {
        pokemonTableCache = (async () => {
            const res = await axios.post(GRAPHQL_URL, { query: `{
                    pokemon(
                        order_by: {id: asc},
                        where: { pokemonforms: { is_battle_only: { _eq: false } } }
                    ) {
                        id
                        name
                        pokemontypes(order_by: {slot: asc}) { type { name } }
                        pokemonstats {base_stat stat { name } }
                        pokemonabilities { ability { name } }
                    }
                }`});
            const json = res.data;
            if(json.errors) throw new Error(json.errors[0].message);
            const list: PokemonSummary[] = json.data.pokemon
                .filter((p: any) => !EXCLUDED_FORMS.some(pattern => p.name.includes(pattern)))
                .map(toSummary);
            return mergeForms(list);

        })().catch(error => { pokemonTableCache = null; throw error; });
    }
    return pokemonTableCache;
}

//every mega / primal / battle form name with no dupes (zygarde-mega and necrozma-ultra are listed under two bases)
const BATTLE_FORM_NAMES = Array.from(new Set(Object.values(SPECIAL_FORMS).flat().map(f => f.form)));


//hides the FORM_MERGES rows and gives their abilities to the form they belong to
function mergeForms(list: PokemonSummary[]): PokemonSummary[] {
    const byName = new Map(list.map(p => [p.name, p]));

    for(const [form, target] of Object.entries(FORM_MERGES)){
        const from = byName.get(form);
        const to = byName.get(target);
        if(!from || !to) continue;
        to.abilities = Array.from(new Set([...to.abilities, ...from.abilities]));
    }

    return list.filter(p => 
        !(p.name in FORM_MERGES) &&
        !(p.name in COSMETIC_FORMS) &&
        !BATTLE_FORM_NAMES.includes(p.name) 
    );
}



let battleFormsCache: Promise<PokemonSummary[]> | null = null;

//stats, types and abilities of every form in SPECIAL_FORMS, for the browser's "Show battle forms" toggle
function fetchBattleForms(): Promise<PokemonSummary[]> {
    if(!battleFormsCache){
        battleFormsCache = (async () => {
            const res = await axios.post(GRAPHQL_URL, {
                query: `query ($names: [String!]) {
                    pokemon(order_by: {id: asc}, where: { name: { _in: $names } }) {
                        id
                        name
                        pokemontypes(order_by: {slot: asc}) { type { name } }
                        pokemonstats {base_stat stat { name } }
                        pokemonabilities { ability { name } }
                    }
                }`,
                variables: { names: BATTLE_FORM_NAMES }
            });
            const json = res.data;
            if(json.errors) throw new Error(json.errors[0].message);
            return json.data.pokemon.map(toSummary);
        })().catch(error => { battleFormsCache = null; throw error; });
    }
    return battleFormsCache;
}

let moveNamesCache: Promise<string[]> | null = null;

//cache every move at least one pokemon learns (excludes gimmick type moves like Z-Moves, Max Moves, etc...)
function fetchAllMoveNames(): Promise<string[]> {
    if(!moveNamesCache){
        moveNamesCache = (async () => {
            const res = await axios.post(GRAPHQL_URL, {query : `{
                    move(
                        where: { pokemonmoves: { pokemon_id: { _is_null: false }}},
                        order_by: { name: asc }
                    ) {
                        name    
                    }
                }`});
            const json = res.data;
            if(json.errors) throw new Error(json.errors[0].message);
            return json.data.move.map((m: any) => m.name);
        })().catch(error => {moveNamesCache = null; throw error;});
    }
    return moveNamesCache;
}

//gets ids of every pokemon that learns all of the moves provided
async function fetchMoveLearners(moves: string[]): Promise<Set<string>> {
    const conditions = moves.map(move => ({
        pokemonmoves: { move : { name: { _eq: move }}}
    }));

    const res = await axios.post(GRAPHQL_URL, {
        query: `query ($conditions: [pokemon_bool_exp!]) {
                pokemon(where: { _and: $conditions }) {
                    id
                }
            }`,
        variables: { conditions }
    });
    const json = res.data;
    if(json.errors) throw new Error(json.errors[0].message);
    return new Set(json.data.pokemon.map((p: any) => String(p.id)));
}
const POKEAPI_URL = 'https://pokeapi.co/api/v2';

//------------------------------------------------------------------
//held item names for the item picker
//------------------------------------------------------------------

//apparently PokeAPI stopped using item attributes and instead uses item catagories for recent items...
const ITEM_CATEGORIES = [
    'held-items',       //leftovers, assault vest, rocky helmet, booster energy...
    'choice',           //choice band / specs / scarf
    'bad-held-items',   //flame orb, toxic orb, iron ball...
    'type-enhancement', //charcoal, mystic water...
    'plates',
    'memories',
    'species-specific', //light ball, thick club, rusted sword...
    'jewels',
    'mega-stones',
];

//primal orbs are plot advancement but also trigger unique forms so they need to be added by hand
//ultranecrozium z is a z-crystal (the rest aren't usable here) but it turns necrozma ultra, so it's added too
const EXTRA_ITEMS = ['red-orb', 'blue-orb', 'ultranecrozium-z'];

let itemNamesCache: Promise<string[]> | null = null;

//reads one PokeAPI list and turns its enteries into item names
async function fetchNameList(url: string, suffix = ''): Promise<string[]>{
    const res = await fetch(url);
    if(!res.ok) throw new Error(`PokeAPI request failed: ${res.status}`);
    const data = await res.json();
    //categories list entries under 'items', berry list is under results
    const entries: { name: string }[] = data.items ?? data.results ?? [];
    return entries.map(entry => entry.name + suffix);
}

//cache every held item: the categories above, every berry, and the primal orbs
function fetchAllItemNames(): Promise<string[]> {
    if(!itemNamesCache){
        itemNamesCache = (async () => {
            const results = await Promise.allSettled([
                ...ITEM_CATEGORIES.map(category => fetchNameList(`${POKEAPI_URL}/item-category/${category}`)),
                fetchNameList(`${POKEAPI_URL}/berry?limit=100`, '-berry'),
            ]);

            //keep whichever lists loaded, skip failed ones
            const names: string[] = [...EXTRA_ITEMS];
            results.forEach(result => {
                if(result.status === 'fulfilled') names.push(...result.value);
            });
            return Array.from(new Set(names)).sort();
        })().catch(error => { itemNamesCache = null; throw error; });
    }
    return itemNamesCache;
}


//------------------------------------------------------------------
//move / item / ability details for the editor's cards
//------------------------------------------------------------------


//one request per name, ever: the promise is kept so repeat lookups reuse it
const detailCache = new Map<string, Promise<any>>();

function fetchDetailJson(kind: DetailKind, name: string): Promise<any> {
    const key = `${kind}/${name}`;
    if(!detailCache.has(key)){
        detailCache.set(key, fetch(`${POKEAPI_URL}/${key}`)
            .then(res => {
                if(!res.ok) throw new Error(`PokeAPI request failed: ${res.status}`);
                return res.json();
            })
            .catch(error => { detailCache.delete(key); throw error; }));
    }
    return detailCache.get(key)!;
}

//short English effect text, falling back to the newest English flavor text (newer moves/abilities have no effect text yet)
function englishText(raw: any): string {
    const effect = raw.effect_entries?.find((e: any) => e.language.name === 'en');
    if(effect) return effect.short_effect.replace('$effect_chance', String(raw.effect_chance ?? ''));

    const flavor = [...(raw.flavor_text_entries ?? [])].reverse().find((f: any) => f.language.name === 'en');
    return flavor ? (flavor.flavor_text ?? flavor.text ?? '').replace(/\s+/g, ' ') : '';
}

function toMoveInfo(raw: any): MoveInfo {
    return {
        name: raw.name,
        type: raw.type.name,
        category: raw.damage_class?.name ?? 'status',
        power: raw.power,
        accuracy: raw.accuracy,
        pp: raw.pp,
        description: englishText(raw)
    };
}

function toItemInfo(raw: any): ItemInfo {
    return {
        name: raw.name,
        spriteUrl: raw.sprites?.default ?? null,
        description: englishText(raw)
    };
}

function toAbilityInfo(raw: any): AbilityInfo {
    return {
        name: raw.name,
        description: englishText(raw)
    };
}

// a mega/primal form: just what the editor's mega view needs
function toFormInfo(raw: any): FormInfo {
    return {
        name: raw.name,
        types: raw.types.map((t: any) => t.type.name),
        baseStats: {
            hp: findStat(raw.stats, 'hp'),
            atk: findStat(raw.stats, 'attack'),
            def: findStat(raw.stats, 'defense'),
            spatk: findStat(raw.stats, 'special-attack'),
            spdef: findStat(raw.stats, 'special-defense'),
            spe: findStat(raw.stats, 'speed')
        },
        abilities: raw.abilities.map((a: any) => a.ability.name),
        sprites: {
            default: raw.sprites.other.home.front_default,
            shiny: raw.sprites.other.home.front_shiny
        }
    };
}

const TO_INFO = { move: toMoveInfo, item: toItemInfo, ability: toAbilityInfo, pokemon: toFormInfo };

export default function TeamViewer(){
    const { teamId } = useParams<{ teamId: string}>();

    const [team, setTeam] = useState<(TeamPokemon | null)[]>(Array(TEAM_SIZE).fill(null));
    const [teamName, setTeamName] = useState('');
    const [selected, setSelected] = useState<number | null>(null);
    const [draft, setDraft] = useState<TeamPokemon | null>(null);

    const [pickingSlot, setPickingSlot] = useState<number|null>(null);
    
    const [allItemNames, setAllItemNames] = useState<string[]>([]);

    //new modal stuff
    const [allPokemon, setAllPokemon] = useState<PokemonSummary[]>([]);
    const [battleForms, setBattleForms] = useState<PokemonSummary[]>([]);
    const [allMoveNames, setAllMoveNames] = useState<string[]>([]);

    //details shown on the editor's move / item / ability cards
    const [details, setDetails] = useState<DetailMaps>({ move: {}, item: {}, ability: {}, pokemon: {} });

    //fetches any of these names we don't have yet and adds them to details
    const loadDetails = useCallback(async (kind: DetailKind, names: string[]) => {
        const results = await Promise.allSettled(names.map(name => fetchDetailJson(kind, name)));

        setDetails(prev => {
            const added: Record<string, any> = {};
            results.forEach((result, i) => {
                if(result.status === 'fulfilled' && !prev[kind][names[i]]){
                    added[names[i]] = TO_INFO[kind](result.value);
                }
            });
            //nothing new: return the same object so React skips the re-render
            if(Object.keys(added).length === 0) return prev;
            return { ...prev, [kind]: { ...prev[kind], ...added } };
        });
    }, []);

    const [saving, setSaving] = useState(false);
    const [status, setStatus] = useState('');


    useEffect(() => {
        async function loadTeam() {
            try {
                const res = await axios.get(`${API}/teams/${teamId}`, {headers: await authHeader()});
                setTeamName(res.data.name);

                const loaded: (TeamPokemon | null)[] = Array(TEAM_SIZE).fill(null);
                
                await Promise.all(res.data.team_pokemon.map(async (row: any) => {
                    const pokemon = await fetchPokemon(row.species_id);
                    loaded[row.slot] = withSprite({
                        ...pokemon,
                        item: row.item,
                        moves: [row.move1, row.move2, row.move3, row.move4],
                        nature: row.nature ?? pokemon.nature,
                        ability: row.ability ?? pokemon.ability, //old rows have null, so use the default
                        gender: row.gender ?? pokemon.gender,
                        shiny: row.shiny,
                        level: row.level,
                        evs: {
                            hp: row.ev_hp,
                            atk: row.ev_atk,
                            def: row.ev_def,
                            spatk: row.ev_spa,
                            spdef: row.ev_spd,
                            spe: row.ev_spe
                        }
                    });
                }));
                 
                setTeam(loaded);

            } catch (error) {
                console.error('Could not load team', error)
            }
        }

        loadTeam();

    }, [teamId]);

    //download the item names immediatly so we don't query the api at every keystroke
    useEffect(() => {
        fetchAllItemNames()
            .then(setAllItemNames)
            .catch(error => console.error('Could not load PokeAPI item names', error));
    }, []);

    //grab all pokemon data from graphQL query
    useEffect(() => {
        fetchAllPokemon()
            .then(list => {
                console.log('loaded', list.length, list[0]);//test to see if the cache of pokemon was loaded
                setAllPokemon(list);
            })
            .catch(error => console.error('Could not load pokemon table data', error));
    }, []);

    //grab the mega / primal / battle forms for the browser's toggle
    useEffect(() => {
        fetchBattleForms()
            .then(setBattleForms)
            .catch(error => console.error('Could not load battle forms', error));
    }, []);

    //grab every learnable move name once, so move search filters locally instead of making constant calls
    useEffect(() => {
        fetchAllMoveNames()
            .then(names => {
                console.log(names.length,
                    names.includes('u-turn'),
                    names.includes('max-flare'),
                    names.includes('breakneck-blitz--physical')
                ); //test to see filter is removing gimmick moves
                fetchMoveLearners(['u-turn', 'knock-off']).then(ids => console.log('learners', ids.size, ids.has('6')));//test ti see if fetchMoveLearners works    
                setAllMoveNames(names);
            })
            .catch(error => console.error('Could not load move names', error));
    }, []);

    function openEditor(slot: number, pokemon: TeamPokemon){
        setDraft({ ...pokemon });
        setSelected(slot);
    }

    function closeEditor(){
        setSelected(null);
        setDraft(null);
    }

    function saveEditor(){
        if(selected === null || !draft) return;
        setTeam(prev => prev.map( (p, i) => (i === selected ? draft : p) ));
        closeEditor();
    }

    function handleAdd(slot: number){
        setPickingSlot(slot);
    };

    async function handlePickPokemon(name: string){
        const slot = pickingSlot;
        if(slot === null) return;

        try {
            //a battle form row adds its base pokemon, already set up to unlock that form
            const base = baseOfForm(name);
            const form = base ? SPECIAL_FORMS[base].find(f => f.form === name) : undefined;

            let pokemon = await fetchPokemon(base ?? name);
            if(form){
                pokemon = {
                    ...pokemon,
                    item: form.item ?? pokemon.item,
                    ability: form.ability ?? pokemon.ability,
                    moves: form.move ? [form.move, null, null, null] : pokemon.moves
                };
            }
            setTeam(prev => prev.map( (p, i) => (i === slot ? pokemon : p) ));
            openEditor(slot, pokemon);
            setPickingSlot(null);
        } catch (error) {
            console.error('Could not load pokemon', error)
        }
    }

    // //merges any user changes (moves, items) into the pokemon of 1 slot
    // function updatePokemon(slot: number, changes: Partial<TeamPokemon>){
    //     setTeam(prev => prev.map( (p, i) => (i === slot && p ? {...p, ...changes} : p) ));
    // }

    function handleDelete(slot: number){
        setTeam(prev => prev.map( (p, i) => (i === slot ? null : p) ));
        if (selected === slot){
            setSelected(null);
        }
    };

    //sends whole team (name + all filled slots) to backend in one request
    async function handleSave(){
        setSaving(true);
        setStatus('');
        try {
            const pokemon = team.flatMap((p, slot) =>
                p ? [{
                        slot, 
                        species_id: Number(p.id), 
                        item: p.item ?? null, 
                        moves: p.moves,
                        nature: p.nature,
                        ability: p.ability,
                        gender: p.gender,
                        shiny: p.shiny,
                        level: p.level,
                        evs: p.evs 
                    }] : []
            );
            await axios.put(`${API}/teams/${teamId}`, {name: teamName, pokemon}, {headers: await authHeader()});
            setStatus('Saved');
            playSound('save');
        } catch (error) {
            console.error('Could not save team', error);
            setStatus('Save Failed');
            playSound('error');
        } finally {
            setSaving(false);
        }
    }

    // const selectedPokemon = selected !== null ? team[selected] : null;


    const navigate = useNavigate();

    return(
        <div className="relative min-h-screen">
            <HexagonBackground className='fixed inset-0'/>
            <div className="relative">
                <Navbar />
                <main className="team_viewer">
                    <button className="team_viewer_back" data-sound="back" onClick={() => navigate('/browse-teams')}>
                        ← Your teams
                    </button>

                    <div className="team_viewer_header">
                        <label className="team_name_field">
                            <span className="team_name_label pc-pixel">TEAM NAME</span>
                            <input 
                                type="text" 
                                className="team_name_input"
                                value={teamName}
                                onChange={e => setTeamName(e.target.value)}
                                placeholder="Team Name" 
                            />
                        </label>
                        <div className="team_viewer_actions">
                            {status && <span className="team_viewer_status">{status}</span>}
                            <button className="save_btn pc-btn pc-btn-primary" data-sound="none" onClick={handleSave} disabled={saving}>
                                {saving ? 'Saving...' : 'Save Team'}
                            </button>
                        </div>
                    </div>

                    <div className="team_viewer_slots">
                        {team.map((p, i) => (
                            <div
                                key={i}
                                className={`team_slot pc-cut ${p ? 'team_slot_filled pc-paper' : 'team_slot_empty'} ${selected === i ? 'team_slot_selected' : ''}`}
                                data-sound={p ? 'select' : undefined}
                                // temporary guard, will be lifted later to lead to pokemon customizer
                                onClick={() => p && openEditor(i, p)}
                            >
                                <div className="team_slot_top">
                                    <span className="team_slot_number pc-pixel">SLOT {i + 1}</span>
                                    <img src={p ? p.spriteUrl : pokeball} alt={p ? p.name : 'Empty team slot'} />
                                </div>

                                {p ? (
                                    <>
                                        <span className="team_slot_name">{p.name.replace(/-/g, ' ')}</span>
                                        <button className="team_slot_delete" onClick={e => {e.stopPropagation(); handleDelete(i);} }>
                                            Delete
                                        </button>
                                    </>
                                ) : (
                                    <button className="team_slot_add" onClick={() => handleAdd(i)}>
                                        Add
                                    </button>
                                )}

                            </div>
                        ))}
                    </div>
                    {pickingSlot !== null && (
                        <Modal onClose={() => setPickingSlot(null)}>
                            <PokemonBrowser
                                pokemon={allPokemon}
                                battleForms={battleForms}
                                moveNames={allMoveNames}
                                fetchMoveLearners={fetchMoveLearners}
                                onPick={handlePickPokemon}
                                onCancel={() => setPickingSlot(null)}
                            />
                        </Modal>
                    )}
                    {/* Pokemon Editor Data */}

                    { selected !== null && draft && (
                        <Modal onClose={closeEditor}>
                            <PokemonEditor
                                pokemon={draft}
                                onChange={changes => setDraft(prev => (prev ? withSprite({...prev, ...changes}) : prev))}
                                itemOptions={allItemNames}
                                details={details}
                                loadDetails={loadDetails}
                            />
                            <div className="editor_actions">
                                <button className="pc-btn" data-sound="back" onClick={closeEditor}>Cancel</button>
                                <button className="pc-btn pc-btn-primary" onClick={saveEditor}>Save</button>
                            </div>
                        </Modal>
                    )}

                </main>
            </div>
        </div>
    )
}