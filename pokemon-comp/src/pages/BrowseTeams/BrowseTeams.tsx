import { HexagonBackground } from "@/components/animate-ui/components/backgrounds/hexagon"
import { useState, useEffect} from "react"
import axios from "axios"
import PokeTeamContainer from "@/components/PokeTeamContainer/PokeTeamContainer"
import ImportTeamForm from "@/components/ImportTeamForm/ImportTeamForm"
import type { PokemonTeam } from "@/types/pokemon"
import { rowToTeam, authHeader } from "@/lib/utils"
import Navbar from "../Dashboard/Navbar";
import "./BrowseTeams.css";




const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';


//page that holds all of a users teams
export default function BrowseTeams(){
    const [teams, setTeams] = useState<PokemonTeam[]>([]);
    

    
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
                            <ImportTeamForm onImported={team => setTeams(prev => [...prev, team])} />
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