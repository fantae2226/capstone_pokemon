import { useState, useEffect } from "react";
import type { Stats, UsageCard } from "@/types/pokemon";
import { typeIcon } from "@/types/pokemon";
import StatHexagon from "../StatHexagon/StatHexagon";
import './MostUsedCarousel.css';

//time for each card before it auto slides to next one
const SLIDE_MS = 5000;
//caps for the StatHexagon, any stat over 180 only hits the border 
const HEX_CAPS: Stats = {
    hp: 180,
    atk: 180,
    def: 180,
    spatk: 180,
    spdef: 180,
    spe: 180,
};

interface MostUsedCarouselProps {
    cards: UsageCard[];
}

//keeps a number inside range 0 <-> total - 1, wrapping around at both ends
function wrap(n: number, total: number){
    return (n % total + total) % total
}

//where a card sits compared to the current card
// 0 = center, -1 = left, 1 = right, otherwise its hidden
//causes cards to wrap around like a carousel with last card appearing to the left and second card to appear to the right if we are on the first card in the carousel
function offsetFrom(i: number, current: number, total: number){
    let offset = wrap(i - current, total);
    if(offset > total / 2) offset -= total;
    return offset;
}

//css class for each offset
function positionClass(offset: number){
    if(offset === 0) return 'is_center';
    if(offset === -1) return 'is_prev';
    if(offset === 1) return 'is_next';
    return offset < 0 ? 'is_far_prev' : 'is_far_next';
}

interface CarouselCardProps {
    card: UsageCard;
    position: string;
    onSelect: () => void;
}

//one pokemon card in the carousel
function CarouselCard({ card, position, onSelect }: CarouselCardProps){
    const bst = Object.values(card.baseStats).reduce((sum, stat) => sum + stat, 0);

    return (
        <article
            className={`usage_card pc-cut ${position}`}
            aria-hidden={position !== 'is_center'}
            data-sound="select"
            onClick={onSelect}
        >
            <div className="usage_card_top">
                <span className="usage_pct pc-mono">{card.usage}% of teams</span>
                <img className="usage_sprite" src={card.spriteUrl} alt={card.name} />
            </div>

            <div className="usage_strip">
                <span className="usage_rank pc-pixel">#{card.rank}</span>
                <div className="usage_name_block">
                    <span className="usage_name">{card.name.replace(/-/g, ' ')}</span>
                    <span className="usage_types">
                        {card.types.map(t => (
                            <img key={t} className="usage_type" src={typeIcon(t)} alt={t} />
                        ))}
                    </span>
                </div>
            </div>

            <div className="usage_hexagon">
                <StatHexagon untrained={card.baseStats} real={card.baseStats} caps={HEX_CAPS} up={null} down={null} />
            </div>

            <div className="usage_bst pc-mono">BST {bst}</div>
        </article>
    );
}

//dashboard carousel for top 10 most used Pokemon according to player teams
export default function MostUsedCarousel( {cards} : MostUsedCarouselProps){
    const [current, setCurrent] = useState(0);
    const [paused, setPaused] = useState(false); //pause button
    const [hovering, setHovering] = useState(false); //mouse over cards
    const total = cards.length;

    //auto-slide: wait 5s then move to next card (loops to first card if we reach end of cards list)
    //time refreshes to 5s every time current card changes, so clicking arrow will restart the timer
    useEffect(() => {
        if(paused || hovering || total < 2) return;

        const timer = setTimeout(() => {
            setCurrent(c => (c + 1) % total);
        }, SLIDE_MS);

        return () => clearTimeout(timer);
    }, [current, paused, hovering, total]);

    function goPrev(){
        setCurrent(c => wrap(c - 1, total));
    }

    function goNext(){
        setCurrent(c => wrap(c + 1, total));
    }

    return (
        <section className="most_used" aria-label="Most used Pokemon">
            <div className="most_used_header">
                <div>
                    <div className="most_used_label pc-pixel">MOST USED</div>
                    <h2 className="most_used_title">Top {total} across all teams</h2>
                </div>
                <div className="most_used_controls">
                    <span className="most_used_scale pc-mono">Base stats · scale 0–180</span>
                    <button className="pause_btn pc-btn pc-cut" onClick={() => setPaused(p => !p)} aria-pressed={paused}>
                        {paused ? '▶ PLAY' : '❚❚ PAUSE'}
                    </button>
                </div>
            </div>

            <div
                className="carousel_stage pc-panel"
                onMouseEnter={() => setHovering(true)}
                onMouseLeave={() => setHovering(false)}
            >
                {cards.map((card, i) => (
                    <CarouselCard
                        key={card.rank}
                        card={card}
                        position={positionClass(offsetFrom(i, current, total))}
                        onSelect={() => setCurrent(i)}
                    />    
                ))}

                {total > 1 && (
                    <>
                        <button className="carousel_arrow carousel_arrow_prev pc-cut" onClick={goPrev} aria-label="Previous Pokemon">‹</button>
                        <button className="carousel_arrow carousel_arrow_next pc-cut" onClick={goNext} aria-label="Next Pokemon">›</button>
                    </>
                )}
            </div>

            {total > 1 && (
                <div className="carousel_dots">
                    {cards.map((card, i) => (
                        <button
                            key={card.rank}
                            className={i === current ? 'carousel_dot active' : 'carousel_dot'}
                            onClick={() => setCurrent(i)}
                            aria-label={`Show #${card.rank}`}
                        />
                    ))}
                </div>
            )}
        </section>
    );

}