import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import supabase from "@/lib/supabase"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

//where admin's work id is kept for the tab
export const WORK_ID_KEY = 'pc-work-id';

export async function adminHeaders(){
  const {data: {session}} = await supabase.auth.getSession();
  return {
    Authorization: `Bearer ${session?.access_token}`,
    'x-work-id': sessionStorage.getItem(WORK_ID_KEY) ?? ''
  };
}