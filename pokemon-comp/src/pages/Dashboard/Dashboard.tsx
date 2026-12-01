import { HexagonBackground } from '@/components/animate-ui/components/backgrounds/hexagon';
import { useState, useEffect } from 'react';
import axios from 'axios';
import MostUsedCarousel from '@/components/MostUsedCarousel/MostUsedCarousel';
import type { UsageCard } from '@/types/pokemon';
import { findStat } from '@/lib/utils';
import pokeball from '@/assets/Pokeball.png';
import Navbar from './Navbar';
import './Dashboard.css';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';

//one entry from GET /stats/most-used
interface UsageEntry {
    rank: number;
    species_id: number;
    usage: number;
}

//reads one pokemon's name, types, sprite, and base stats from PokeAPI to build a carousel card
async function fetchUsageCard(entry: UsageEntry): Promise<UsageCard> {
    const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${entry.species_id}`);
    if(!res.ok) throw new Error(`PokeAPI request failed: ${res.status}`);

    const data = await res.json();

    return {
        rank: entry.rank,
        usage: entry.usage,
        name: data.name,
        types: data.types.map((t: { type: { name: string } }) => t.type.name),
        spriteUrl: data.sprites.other.home.front_default ?? pokeball,
        baseStats: {
            hp: findStat(data.stats, 'hp'),
            atk: findStat(data.stats, 'attack'),
            def: findStat(data.stats, 'defense'),
            spatk: findStat(data.stats, 'special-attack'),
            spdef: findStat(data.stats, 'special-defense'),
            spe: findStat(data.stats, 'speed')
        }
    };
}


export default function Dashboard() {
    const [usageCards, setUsageCards] = useState<UsageCard[]>([]);

    //load the top 10, then fill in each one's details from PokeAPI
    useEffect(() => {
        async function loadMostUsed(){
            try {
                const res = await axios.get(`${API}/stats/most-used`);
                const entries: UsageEntry[] = res.data.pokemon;
                const results = await Promise.allSettled(entries.map(fetchUsageCard));

                //keep the ones that loaded, skip any PokeAPI failed on
                const cards: UsageCard[] = [];
                results.forEach(result => {
                    if(result.status === 'fulfilled') cards.push(result.value);
                });
                setUsageCards(cards);
            } catch (error) {
                console.error('Could not load most used Pokemon', error);
            }
        }

        loadMostUsed();
    }, []);

    return (
        <div className="relative min-h-screen">
            <HexagonBackground className='fixed inset-0'/>
            <div className="relative">
                <Navbar />
                <main className="dashboard">
                    {usageCards.length > 0 && <MostUsedCarousel cards={usageCards} />}
                </main>
            </div>
        </div>
    )
}