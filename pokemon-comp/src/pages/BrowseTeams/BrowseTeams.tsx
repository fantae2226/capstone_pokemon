import { HexagonBackground } from "@/components/animate-ui/components/backgrounds/hexagon"
import { useState, useEffect, type SubmitEvent } from "react"
import axios from "axios"
import supabase from "@/lib/supabase"
import PokeTeamContainer from "@/components/EditTeams/PokeTeamContainer"
import type { PokemonTeam, PokemonImage } from "@/types/pokemon"
import Navbar from "../Dashboard/Navbar";
import "./BrowseTeams.css";




const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const TEAM_SIZE = 6;
const SPRITE_URL = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home';

//build a PokemonImage type shaped response from a pokemon Home sprite
function rowToSprite(row: any): PokemonImage {
    const shinyFolder = row.shiny ? '/shiny' : '';
    const female = row.gender === 'female';
    const femaleFolder = female ? '/female' : '';
    return {
        id: String(row.species_id),
        name: `Pokemon #${row.species_id}`,
        spriteUrl: `${SPRITE_URL}${shinyFolder}${femaleFolder}/${row.species_id}.png`,
        fallbackUrl: female ? `${SPRITE_URL}${shinyFolder}/${row.species_id}.png` : undefined
    };
}


//page that holds all of a users teams
export default function BrowseTeams(){
    const [teams, setTeams] = useState<PokemonTeam[]>([]);
    const [importCode, setImportCode] = useState('');
    const [importError, setImportError] = useState('');

    //quick function to do session checking
    async function authHeader(){
        const {data:{session}} = await supabase.auth.getSession();
        return {Authorization: `Bearer ${session?.access_token}`};
    }

    function rowToTeam(row: any): PokemonTeam {
        const pokemon: (PokemonImage | null)[] = Array(TEAM_SIZE).fill(null);
        (row.team_pokemon ?? []).forEach((p: any) => {
            pokemon[p.slot] = rowToSprite(p);
        });
        return {
            id: row.id,
            title: row.name,
            last_modified: new Date(row.updated_at),
            pokemon
        };
    }

    //load the logged in user's teams when the page opens
    useEffect(() => {
        async function loadTeams() {
            try {
                const res = await axios.get(`${API}/teams`, {headers: await authHeader() });
                setTeams(res.data.map(rowToTeam));
            } catch (error) {
                console.error('Could not load teams', error);
            }
        }

        loadTeams();
    }, []);

    // async function fetchPokemonImg(idOrName:number | string):Promise<PokemonImage>{
        
    //     const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${idOrName}`);
    //     if(!res.ok){
    //         throw new Error(`PokeAPI request failed: ${res.status}`);
    //     }

    //     const data = await res.json();
    //     return {
    //         id: data.id,
    //         name: data.name,
    //         spriteUrl: data.sprites.other.home.front_default
    //     }

    // }

    //function to add team 
    async function addTeam(){
        try {
            const res = await axios.post(`${API}/teams`, {}, {headers: await authHeader() });
            setTeams(prev => [...prev, rowToTeam(res.data)]);
            
        } catch (error) {
            console.error('Could not add team', error)
        }
    }

    //function to delete games
    async function deleteTeam(id: string){
        try {
            await axios.delete(`${API}/teams/${id}`, {headers: await authHeader()});
            setTeams(prev => prev.filter(team => team.id !== id));
        } catch (error) {
            console.error('Could not delete team', error)
        }
    }

    //function to import a team from a share code
    async function importTeam(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setImportError('');

        try{
            const res = await axios.post(`${API}/teams/import`, {code: importCode}, {headers: await authHeader()});
            setTeams(prev => [...prev, rowToTeam(res.data)]);
            setImportCode('');
        } catch (error){
            setImportError(axios.isAxiosError(error) && error.response?.data?.error
            ? error.response.data.error
            : 'Could not import team');
        }
    }

    //function to get/make team share code
    async function shareTeam(id: string): Promise<string | null> {
        try{
            const res = await axios.post(`${API}/teams/${id}/share`, {}, {headers: await authHeader()});
            return res.data.share_code;
        } catch(error) {
            console.error('Could not share team', error);
            return null;
        }
    }

    //jsx will contain team container blocks using poketeam container
    return(
        <div className="relative min-h-screen">
            <HexagonBackground className="fixed inset-0" />
            <div className="relative">
                <Navbar />
                <main className="browse_teams">
                    <div className="browse_teams_header">
                        <div>
                            <div className="browse_teams_label pc-pixel">YOUR TEAMS</div>
                            <h1 className="browse_teams_count">
                                {teams.length} {teams.length === 1 ? 'team' : 'teams'}
                            </h1>
                        </div>
                        <div className="browse_teams_actions">
                            <form className="import_form" onSubmit={importTeam}>
                                <input
                                    className="import_input"
                                    value={importCode}
                                    onChange={e => setImportCode(e.target.value)}
                                    placeholder="Enter team code"
                                    inputMode="numeric"
                                    maxLength={14}
                                />
                                <button type="submit" className="pc-btn">Import</button>
                                {importError && <span className="import_error">{importError}</span>}
                            </form>
                            <button className="add_btn pc-btn pc-btn-primary" onClick={addTeam}>
                                Add Team
                            </button>
                        </div>
                    </div>
                    <div className="teams_container">
                        {teams.map(team => (
                            <PokeTeamContainer
                                key={team.id}
                                id={team.id}
                                title={team.title}
                                last_modified={team.last_modified}
                                pokemon={team.pokemon}
                                onDelete={deleteTeam}
                                onShare={shareTeam}
                            />
                        ))}
                    </div>
                </main>
            </div>
        </div>
    )
}