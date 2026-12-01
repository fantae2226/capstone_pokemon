import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import supabase from "@/lib/supabase"
import type { PokemonTeam, PokemonImage } from "@/types/pokemon"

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

//one entry of PokeAPI's stats list (the REST api and GraphQL use the same shape)
type RawStat = {
  base_stat: number;
  stat: {name: string }
};

//finds one stat.s value in the rawGraphQL stat list, 0 if missing
export function findStat(rawStats: RawStat[], apiName: string): number {
    return rawStats.find(s => s.stat.name === apiName)?.base_stat ?? 0;
}