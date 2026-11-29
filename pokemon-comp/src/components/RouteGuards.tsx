import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useEffect, useState } from "react";
import axios from "axios";
import { adminHeaders } from "@/lib/utils";

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export function ProtectedRoute(){
    const { session, loading } = useAuth();
    if (loading){
        //return a placeholder loading component until I go and create a proper one
        return(<div>Loading...</div>);
    }

    return session ? <Outlet /> : <Navigate to="/" replace />
}

export function PublicOnlyRoute(){
    const { session, loading } = useAuth();
    if (loading){
        //return a placeholder loading component until I go and create a proper one
        return(<div>Loading...</div>);
    }

    return session ? <Navigate to="/dashboard" replace /> : <Outlet />
}

export function AdminRoute(){
    const { session, loading } = useAuth();
    const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
    const token = session?.access_token;

    //the frontend never sees work ids, so it has to ask the backend if this is an admin session
    useEffect(() => {
        if(loading) return;

        async function checkAdmin(){
            if(!token){
                setIsAdmin(false);
                return;
            }
            try {
                await axios.get(`${API}/admin/me`, {headers: await adminHeaders()});
                setIsAdmin(true);
            } catch {
                setIsAdmin(false);
            }
        }

        checkAdmin();
    }, [token, loading]);

    if(loading || isAdmin === null){
        return(<div>Loading...</div>);
    }

    return isAdmin ? <Outlet /> : <Navigate to="/admin/login" replace />
}