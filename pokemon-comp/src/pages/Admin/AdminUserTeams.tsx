import { HexagonBackground } from "@/components/animate-ui/components/backgrounds/hexagon";
import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import PokeTeamContainer from "@/components/PokeTeamContainer/PokeTeamContainer";
import { adminHeaders, rowToTeam } from "@/lib/utils";
import type { PokemonTeam } from "@/types/pokemon";
import Navbar from "../Dashboard/Navbar";
import "../BrowseTeams/BrowseTeams.css";
import "./AdminUsers.css";

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';

//the user part of GET /admin/users/:id/teams
interface AdminProfile {
    id: string;
    username: string;
    email: string;
    is_admin: boolean;
}

//admin page showing one user's teams
export default function AdminUserTeams(){
    const { userId } = useParams();
    const navigate = useNavigate();
    const [profile, setProfile] = useState<AdminProfile | null>(null);
    const [teams, setTeams] = useState<PokemonTeam[]>([]);
    const [error, setError] = useState('');

    //load the user and their teams upon page load
    useEffect(() => {
        async function loadUserTeams() {
            try {
                const res = await axios.get(`${API}/admin/users/${userId}/teams`, {headers: await adminHeaders()});
                setProfile(res.data.user);
                setTeams(res.data.teams.map(rowToTeam));
            } catch (error) {
                console.error('Could not load user teams', error);
                setError(axios.isAxiosError(error) && error.response?.status === 404 ? 'User not found.' : 'Could not load this user.');
            }
        }

        loadUserTeams();
    }, [userId]);

    //function to delete one of the user's team
    async function deleteTeam(id: string){
        setError('');
        try {
            await axios.delete(`${API}/admin/teams/${id}`, {headers: await adminHeaders()});
            setTeams(prev => prev.filter(team => team.id !== id));
        } catch (error) {
            console.error('Could not delete team', error);
            setError('Could not delete team.')
        }
    }

    return(
        <div className="relative min-h-screen">
            <HexagonBackground className="fixed inset-0" />
            <div className="relative">
                <Navbar />
                <main className="browse_teams">
                    <button className="admin_back pc-btn" onClick={() => navigate('/admin')}>
                        ← All users
                    </button>

                    <div className="browse_teams_header">
                        <div>
                            <div className="admin_users_label pc-pixel">ADMIN · USER TEAMS</div>
                            <h1 className="browse_teams_count">{profile?.username ?? '...'}</h1>
                            {profile && (
                                <div className="admin_user_sub">
                                    {profile.email} · {teams.length} {teams.length === 1 ? 'team' : 'teams'}
                                </div>
                            )}
                        </div>
                    </div>

                    {error && <p className="admin_error" role="alert">{error}</p>}
                    {profile && teams.length === 0 && <p className="admin_empty">This user has no teams.</p>}

                    <div className="teams_container">
                        {teams.map(team => (
                            <PokeTeamContainer
                                key={team.id}
                                id={team.id}
                                title={team.title}
                                last_modified={team.last_modified}
                                pokemon={team.pokemon}
                                onDelete={deleteTeam}
                                canEdit={false}
                            />
                        ))}
                    </div>
                </main>
            </div>
        </div>
    )
}