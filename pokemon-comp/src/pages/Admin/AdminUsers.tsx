import { HexagonBackground } from "@/components/animate-ui/components/backgrounds/hexagon"
import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import axios from "axios"
import { adminHeaders } from "@/lib/utils"
import Navbar from "../Dashboard/Navbar";
import "./AdminUsers.css";

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';

//one row from GET /admin/users
interface AdminUser {
    id: string;
    username: string;
    email: string;
    is_admin: boolean;
    member_since: string | null;
    team_count: number;
}

//admin page that lists every user
export default function AdminUsers(){
    const [users, setUsers] = useState<AdminUser[]>([]);
    const [search, setSearch] = useState('');
    const [confirmingId, setConfirmingId] = useState<string | null>(null);
    const [error, setError] = useState('');
    const navigate = useNavigate();

    //load every user when the page opens
    useEffect(() => {
        async function loadUsers(){
            try {
                const res = await axios.get(`${API}/admin/users`, {headers: await adminHeaders()});
                setUsers(res.data);
            } catch (error) {
                console.error('Could not load users', error);
                setError('Could not load users.');
            }
        }

        loadUsers();
    }, []);

    //function to delete a user (backend cascades their teams and pokemon)
    async function deleteUser(id: string){
        setError('');
        try {
            await axios.delete(`${API}/admin/users/${id}`, {headers: await adminHeaders()});
            setUsers(prev => prev.filter(u => u.id !== id));
        } catch (error) {
            console.error('Could not delete user', error);
            setError('Could not delete user.');
        } finally {
            setConfirmingId(null);
        }
    }

    //search by username or email, ignoring capitals
    const term = search.trim().toLowerCase();
    const shownUsers = users.filter(u =>
        u.username?.toLowerCase().includes(term) || u.email?.toLowerCase().includes(term)
    );

    return(
        <div className="relative min-h-screen">
            <HexagonBackground className="fixed inset-0" />
            <div className="relative">
                <Navbar />
                <main className="admin_users">
                    <div className="admin_users_header">
                        <div>
                            <div className="admin_users_label pc-pixel">ADMIN · ALL USERS</div>
                            <h1 className="admin_users_count">
                                {users.length} {users.length === 1 ? 'user' : 'users'}
                            </h1>
                        </div>
                        <input
                            className="admin_search"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search username or email"
                        />
                    </div>

                    {error && <p className="admin_error" role="alert">{error}</p>}

                    <div className="admin_table_panel pc-panel pc-cut">
                        <table className="admin_table">
                            <thead>
                                <tr>
                                    <th>Username</th>
                                    <th>Email</th>
                                    <th>Member since</th>
                                    <th className="th_num">Teams</th>
                                    <th></th>
                                </tr>
                            </thead>
                            <tbody>
                                {shownUsers.map(u => (
                                    <tr key={u.id} onClick={() => navigate(`/admin/users/${u.id}`)}>
                                        <td className="admin_username">{u.username}</td>
                                        <td>{u.email}</td>
                                        <td>{u.member_since ? new Date(u.member_since).toLocaleDateString() : '—'}</td>
                                        <td className="admin_num pc-mono">{u.team_count}</td>
                                        <td className="admin_actions" onClick={e => e.stopPropagation()}>
                                            {u.is_admin ? (
                                                <span className="admin_badge pc-pixel">ADMIN</span>
                                            ) : confirmingId === u.id ? (
                                                <span className="admin_confirm">
                                                    <span>Delete {u.username}?</span>
                                                    <button className="keep_btn" onClick={() => setConfirmingId(null)}>Keep</button>
                                                    <button className="confirm_delete_btn" onClick={() => deleteUser(u.id)}>Delete user</button>
                                                </span>
                                            ) : (
                                                <button className="delete_btn" onClick={() => setConfirmingId(u.id)}>Delete</button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        {users.length > 0 && shownUsers.length === 0 && (
                            <p className="admin_empty">No users match "{search}"</p>
                        )}
                    </div>
                </main>
            </div>
        </div>
    )
}