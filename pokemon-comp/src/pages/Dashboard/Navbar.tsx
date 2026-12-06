import User from '@/assets/User.png'
import Pokeball from '@/assets/Pokeball.png'
import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom';
import { WORK_ID_KEY } from '@/lib/utils';
import { Volume2, VolumeX } from 'lucide-react';
import { isMuted, toggleMuted } from '@/lib/sound';
import { useAuth } from '@/context/AuthContext';
import './Navbar.css'

// Checking if new repo works

export default function Navbar(){
    const [menuOpen, setMenuOpen] = useState(false);
    const [soundOff, setSoundOff] = useState(isMuted);
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const isAdmin = sessionStorage.getItem(WORK_ID_KEY) !== null;
    const { session, username } = useAuth();


    return (
        <div className='relative' style={{width: '100%'}}>
            <div className={`main_nav ${menuOpen ? 'menu-open' : ''}`}>
                <div className='logo'>
                    <img src={Pokeball} alt="PokeComp Home"/>
                    Poke-Comp
                </div>
                <div className="menu_hamburger"
                    data-sound={menuOpen ? 'back' : 'select'}
                    onClick={() => setMenuOpen(!menuOpen)}
                >
                    <span></span>
                    <span></span>
                    <span></span>
                </div>

                <div className='nav_link'>
                    <button className={pathname === '/dashboard' ? 'active' : ''}
                        onClick={() => navigate('/dashboard')}
                    >
                        Dashboard
                    </button>
                </div>
                {/* <div className='nav_link'>
                    <button value="browse_pokemon">Browse Pokemon</button>
                </div> */}
                <div className='nav_link'>
                    <button className={`browse_teams ${pathname === '/browse-teams' ? 'active' : ''}`}
                        value="browse_teams"
                        onClick={() => navigate('/browse-teams')}
                    >
                        Browse Teams
                    </button>
                </div>
                {isAdmin && (
                    <div className='nav_link'>
                        <button className={`admin_link ${pathname.startsWith('/admin') ? 'active' : ''}`}
                            onClick={() => navigate('/admin')}
                        >
                            Admin
                        </button>
                    </div>
                )}
                <div className='nav_link'>
                    <button className='sound_toggle'
                        data-sound="none"
                        aria-label={soundOff ? 'Turn sound on' : 'Turn sound off'}
                        aria-pressed={soundOff}
                        onClick={() => setSoundOff(toggleMuted())}
                    >
                        {soundOff ? <VolumeX size={22} /> : <Volume2 size={22} />}
                    </button>
                </div>
                <div className='nav_link'>
                    {session ? (
                        <button className='user' 
                            value="user_settings"
                            onClick={() => navigate('/user-settings')} 
                        >
                            <div className="user_wrapper">
                                <img className='user_profile' src={User} alt=""/>
                                <div className="username">{username ?? '...'}</div>
                            </div>
                        </button>
                    ) : (
                        //the dashboard is public, so logged out visitors get a way back to the login page
                        <button onClick={() => navigate('/')}>Sign in</button>
                    )}
                </div>
            </div>
        </div>
    )
};