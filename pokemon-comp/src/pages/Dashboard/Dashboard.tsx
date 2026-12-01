import { HexagonBackground } from '@/components/animate-ui/components/backgrounds/hexagon';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import MostUsedCarousel from '@/components/MostUsedCarousel/MostUsedCarousel';
import RecentTeamRow from '@/components/RecentTeamRow/RecentTeamRow';
import ImportTeamForm from '@/components/ImportTeamForm/ImportTeamForm';
import type { UsageCard, PokemonTeam } from '@/types/pokemon';
import { findStat, authHeader, rowToTeam } from '@/lib/utils';
import pokeball from '@/assets/Pokeball.png';
import Navbar from './Navbar';
import './Dashboard.css';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';

//one entry from GET /stats/most-used
interface UsageEntry {
    rank: number;
    species_id: number;
    usage: number;
}

//reads one pokemon's name, types, sprite, and base stats from PokeAPI to build a carousel card
async function fetchUsageCard(entry: UsageEntry): Promise<UsageCard> {
    const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${entry.species_id}`);
    if(!res.ok) throw new Error(`PokeAPI request failed: ${res.status}`);

    const data = await res.json();

    return {
        rank: entry.rank,
        usage: entry.usage,
        name: data.name,
        types: data.types.map((t: { type: { name: string } }) => t.type.name),
        spriteUrl: data.sprites.other.home.front_default ?? pokeball,
        baseStats: {
            hp: findStat(data.stats, 'hp'),
            atk: findStat(data.stats, 'attack'),
            def: findStat(data.stats, 'defense'),
            spatk: findStat(data.stats, 'special-attack'),
            spdef: findStat(data.stats, 'special-defense'),
            spe: findStat(data.stats, 'speed')
        }
    };
}

//the 4 versions of the "Your teams" section
type TeamsView = 'loading' | 'signed_out' | 'new_user' | 'teams';

//decides which version of the "Your teams" section to show
function getTeamsView(loading: boolean, signedIn: boolean, teams: PokemonTeam[] | null): TeamsView {
    if(loading) return 'loading';               //still checking for a session
    if(!signedIn) return 'signed_out';          //logged out visitor
    if(teams === null) return 'loading';        //logged in, teams not back yet
    if(teams.length === 0) return 'new_user';   //logged in, no teams
    return 'teams';
}


export default function Dashboard() {
    const { session, loading } = useAuth();
    const navigate = useNavigate();
    const [usageCards, setUsageCards] = useState<UsageCard[]>([]);
    const [recentTeams, setRecentTeams] = useState<PokemonTeam[] | null>(null);
    const token = session?.access_token;
    //load the top 10, then fill in each one's details from PokeAPI
    useEffect(() => {
        async function loadMostUsed(){
            try {
                const res = await axios.get(`${API}/stats/most-used`);
                const entries: UsageEntry[] = res.data.pokemon;
                const results = await Promise.allSettled(entries.map(fetchUsageCard));

                //keep the ones that loaded, skip any PokeAPI failed on
                const cards: UsageCard[] = [];
                results.forEach(result => {
                    if(result.status === 'fulfilled') cards.push(result.value);
                });
                setUsageCards(cards);
            } catch (error) {
                console.error('Could not load most used Pokemon', error);
            }
        }

        loadMostUsed();
    }, []);

    //load the user's 3 most recently editied teams (requires user to be logged in)
    useEffect(() => {
        if(!token) return;

        async function loadRecentTeams(){
            try {
                const res = await axios.get(`${API}/teams`, {headers: await authHeader()});
                //backend already sorts newest edit first, so the first 3 are the most recent
                setRecentTeams(res.data.slice(0, 3).map(rowToTeam));
            } catch (error) {
                console.error('Could not load teams', error);
                setRecentTeams([]);
            }
        }

        loadRecentTeams();
    }, [token]);

    //function to make a new team and go straight into the editor
    async function createTeam(){
        try {
            const res = await axios.post(`${API}/teams`, {}, {headers: await authHeader()});
            navigate(`/team-viewer/${res.data.id}`);
        } catch (error) {
            console.error('Could not create team', error);
        }
    }

    //an imported team is the newest edit, so it goes to the top (still only 3 rows)
    function addImported(team: PokemonTeam){
        setRecentTeams(prev => [team, ...(prev ?? [])].slice(0, 3));
    }

    //which version of the teams section to show
    const teamsView = getTeamsView(loading, session !== null, recentTeams);
    

    return (
        <div className="relative min-h-screen">
            <HexagonBackground className='fixed inset-0'/>
            <div className="relative">
                <Navbar />
                <main className="dashboard">
                    {usageCards.length > 0 && <MostUsedCarousel cards={usageCards} />}

                    <section className="your_teams" aria-label="Your teams">
                        <div className="your_teams_header">
                            <div>
                                <div className="your_teams_label pc-pixel">YOUR TEAMS</div>
                                <h2 className="your_teams_title">Recently edited</h2>
                            </div>
                            {session && (
                                <div className="your_teams_actions">
                                    <ImportTeamForm onImported={addImported} />
                                    <button className="new_team_btn pc-btn pc-btn-primary pc-cut" onClick={createTeam}>
                                        + New Team
                                    </button>
                                </div>
                            )}
                        </div>

                        {teamsView === 'signed_out' && (
                            <div className="teams_prompt pc-panel pc-cut">
                                <div>
                                    <div className="teams_prompt_title">Sign in to build your own teams</div>
                                    <p className="teams_prompt_text">
                                        Create teams, set every Pokémon's moves, EVs and nature, and share them with a code.
                                    </p>
                                </div>
                                <button className="pc-btn pc-btn-primary" onClick={() => navigate('/')}>Sign in</button>
                            </div>
                        )}

                        {teamsView === 'new_user' && (
                            <div className="teams_prompt pc-panel pc-cut">
                                <div>
                                    <div className="teams_prompt_title">Build your first team</div>
                                    <p className="teams_prompt_text">
                                        You don't have any teams yet. Start one from scratch, or import a team with a share code.
                                    </p>
                                </div>
                                <button className="pc-btn pc-btn-primary" onClick={createTeam}>+ New Team</button>
                            </div>
                        )}

                        {teamsView === 'teams' && (
                            <div className="recent_rows">
                                {recentTeams!.map(team => (
                                    <RecentTeamRow
                                        key={team.id}
                                        team={team}
                                        onOpen={id => navigate(`/team-viewer/${id}`)}
                                    />
                                ))}
                            </div>
                        )}
                    </section>
                </main>
            </div>
        </div>
    )
}