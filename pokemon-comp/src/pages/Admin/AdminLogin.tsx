import { HexagonBackground } from "@/components/animate-ui/components/backgrounds/hexagon";
import pokeball from '../../assets/Pokeball.png';
import { useState, type SubmitEvent } from "react";
import { useNavigate, Link } from "react-router-dom";
import axios from "axios";
import supabase from "@/lib/supabase";
import { WORK_ID_KEY, API } from "@/lib/utils";
import { playSound } from "@/lib/sound";
import '../LoginSignup/LoginSignup.css';


export default function AdminLogin() {
    const [form, setForm] = useState({ email: '', password: '', workId: ''});
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const navigate = useNavigate();

    async function handleAdminLogin(e: SubmitEvent<HTMLFormElement>){
        e.preventDefault();
        setError('');
        setSubmitting(true);

        try {
            //backend checks all three fields from the form and only sends tokens back if they're all right
            const res = await axios.post(`${API}/admin/login`, form);

            //save the work id first so it can be used when AdminRoute makes a check
            sessionStorage.setItem(WORK_ID_KEY, form.workId.trim());

            //hand the tokens to supabase -> onAuthStateChange fires -> AuthContext gets the session
            await supabase.auth.setSession({
                access_token: res.data.access_token,
                refresh_token: res.data.refresh_token
            });

            playSound('select');
            navigate('/admin', { replace: true });
        } catch (err) {
            playSound('error');
            setError(axios.isAxiosError(err) && err.response
                ? 'Invalid credentials'
                : 'Could not reach the server. Try again.');
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="login-page">
            <HexagonBackground className="login-hexagon-bg"/>

            <div className="login-content">
                <div className="login-frame">

                    {/* left / top screen */}
                    <section className="login-screen login-screen-top pc-cut">
                        <div>
                            <div className="login-logo">
                                <img src={pokeball} alt="Pokeball"/>
                                <div className="login-logo-text">PokeComp</div>
                            </div>
                            <p className="login-tagline">Admin access. Sign in with your email, password, and work ID.</p>
                        </div>
                    </section>

                    {/* right / bottom screen: the form */}
                    <section className="login-screen login-screen-bottom pc-cut">
                        <form className="login-form" onSubmit={handleAdminLogin}>
                            <h1 className="login-heading">Admin login</h1>

                            <label htmlFor="admin-email" className="login-label">Email</label>
                            <input
                                type="text"
                                id="admin-email"
                                placeholder="name@example.com"
                                className="login-input"
                                value={form.email}
                                onChange={(e) => setForm({...form, email: e.target.value})}
                            />

                            <label htmlFor="admin-password" className="login-label">Password</label>
                            <input
                                type="password"
                                id="admin-password"
                                placeholder="Your password"
                                className="login-input"
                                value={form.password}
                                onChange={(e) => setForm({...form, password: e.target.value})}
                            />

                            <label htmlFor="admin-work-id" className="login-label">Work ID</label>
                            <input
                                type="password"
                                id="admin-work-id"
                                inputMode="numeric"
                                placeholder="Your work ID"
                                className="login-input"
                                value={form.workId}
                                onChange={(e) => setForm({...form, workId: e.target.value})}
                            />

                            {error && <p className="login-error" role="alert">{error}</p>}
                            <button type="submit" className="login-submit-btn pc-btn pc-btn-primary" data-sound="none" disabled={submitting}>
                                {submitting ? 'Signing in...' : 'Login'}
                            </button>
                            <Link to="/" className="login-switch-link">Back to regular login</Link>
                        </form>
                    </section>

                </div>
            </div>
        </div>
    );
}