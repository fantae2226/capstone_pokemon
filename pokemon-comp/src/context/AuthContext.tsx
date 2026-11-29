import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { Session, User} from "@supabase/supabase-js";
import supabase from "@/lib/supabase";
import { WORK_ID_KEY } from "@/lib/utils";

type AuthContextType = {
    session: Session | null,
    user: User | null, 
    loading: boolean
};

const AuthContext = createContext<AuthContextType>({
    session: null,
    user: null,
    loading: true
});

export function AuthProvider({ children }:{ children : ReactNode}) {
    const [session, setSession] = useState<Session | null>(null);
    const [loading, setLoading] = useState(true);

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

    return (
        <AuthContext.Provider value={{ session, user: session?.user ?? null, loading }}>
            {children}
        </AuthContext.Provider>
    )
}

export const useAuth = () => useContext(AuthContext);