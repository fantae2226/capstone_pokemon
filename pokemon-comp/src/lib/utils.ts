import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import supabase from "@/lib/supabase"
import type { PokemonTeam, PokemonImage } from "@/types/pokemon"
import type { SyntheticEvent } from "react"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

//our Express backend: Render's URL from VITE_API_URL when deployed, the local server otherwise
export const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';

//token header for the normal logged in routes (moved from BrowseTeams and TeamViewer)
export async function authHeader(){
  const {data: {session}} = await supabase.auth.getSession();
  return { Authorization: `Bearer ${session?.access_token}` };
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

//moved from BrowseTeams so the admin teams page can use them too
const TEAM_SIZE = 6;
const SPRITE_URL = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home';

//build a PokemonImage type shaped response from a pokemon Home sprite
export function rowToSprite(row: any): PokemonImage {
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

//turn a teams row from the backend (with its team_pokemon) into what PokeTeamContainer shows
export function rowToTeam(row: any): PokemonTeam {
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

//onError for a team sprite: if the female sprite doesn't exist, swap to the normal one (only once, so it can't loop)
export function spriteFallback(sprite: PokemonImage){
    return (e: SyntheticEvent<HTMLImageElement>) => {
        if(sprite.fallbackUrl && e.currentTarget.src !== sprite.fallbackUrl){
            e.currentTarget.src = sprite.fallbackUrl;
        }
    };
}

//how long ago a date was, in words: "just now", "5 minutes ago", "2 hours ago", "yesterday", "4 days ago"
//a week or older just shows the date. now can be passed in so tests can pick the time
export function timeAgo(date: Date, now: Date = new Date()){
    const minutes = Math.floor((now.getTime() - date.getTime()) / 60000);
    if(minutes < 1) return 'just now';
    if(minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;

    const hours = Math.floor(minutes / 60);
    if(hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;

    const days = Math.floor(hours / 24);
    if(days === 1) return 'yesterday';
    if(days < 7) return `${days} days ago`;

    return date.toLocaleDateString();
}

//one entry of PokeAPI's stats list (the REST api and GraphQL use the same shape)
type RawStat = {
  base_stat: number;
  stat: {name: string }
};

//finds one stat.s value in the rawGraphQL stat list, 0 if missing
export function findStat(rawStats: RawStat[], apiName: string): number {
    return rawStats.find(s => s.stat.name === apiName)?.base_stat ?? 0;
}