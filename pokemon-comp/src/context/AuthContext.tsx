import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { Session, User} from "@supabase/supabase-js";
import supabase from "@/lib/supabase";
import { WORK_ID_KEY } from "@/lib/utils";

type AuthContextType = {
    session: Session | null,
    user: User | null, 
    loading: boolean,
    username: string | null,
    setUsername: (name: string) => void
};

const AuthContext = createContext<AuthContextType>({
    session: null,
    user: null,
    loading: true,
    username: null,
    setUsername: () => {}
});

export function AuthProvider({ children }:{ children : ReactNode}) {
    const [session, setSession] = useState<Session | null>(null);
    const [loading, setLoading] = useState(true);
    const [username, setUsername] = useState<string | null>(null);

    useEffect(() => {
        supabase.auth.getSession().then( ({ data }) => {
            setSession(data.session);
            setLoading(false);
        });

        const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
            if(event === 'SIGNED_OUT') sessionStorage.removeItem(WORK_ID_KEY);
            setSession(session);
        });

        return () => listener.subscription.unsubscribe();

    }, []);

    //the logged in user's username from the users table, loaded again only when a different user logs in
    const userId = session?.user.id;
    useEffect(() => {
        if(!userId){
            setUsername(null);
            return;
        }
        supabase.from('users').select('username').eq('id', userId).single()
            .then(({ data, error }) => {
                if(error) console.error('Could not load username', error);
                setUsername(data?.username ?? null);
            });
    }, [userId]);

    return (
        <AuthContext.Provider value={{ session, user: session?.user ?? null, loading, username, setUsername }}>
            {children}
        </AuthContext.Provider>
    )
}

export const useAuth = () => useContext(AuthContext);