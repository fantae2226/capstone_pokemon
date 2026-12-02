import type { PokemonTeam } from "@/types/pokemon";
import { spriteFallback, timeAgo } from "@/lib/utils";
import './RecentTeamRow.css';

interface RecentTeamRowProps {
    team: PokemonTeam;
    onOpen: (id: string) => void;
}

//one row in the dashboard's "Recently edited" list: name + when, the 6 sprites, Edit
export default function RecentTeamRow({ team, onOpen }: RecentTeamRowProps){
    const filled = team.pokemon.filter(Boolean).length;

    return (
        <article className="recent_row pc-cut" data-sound="select" onClick={() => onOpen(team.id)}>
            <div className="recent_row_name pc-paper">
                <span className="recent_row_title">{team.title}</span>
                <span className="recent_row_meta">
                    Edited {timeAgo(team.last_modified)}{filled < 6 && ` · ${filled} of 6`}
                </span>
            </div>

            <div className="recent_row_sprites">
                {team.pokemon.map((sprite, i) =>
                    sprite ? (
                        <span key={`slot-${i}`} className="recent_slot">
                            <img src={sprite.spriteUrl} alt={sprite.name} onError={spriteFallback(sprite)} />
                        </span>
                    ) : (
                        <span key={`empty-${i}`} className="recent_slot recent_slot_empty" />
                    )
                )}
            </div>

            {/* no onClick of its own: the click bubbles up to the row. it's a real button so keyboard users can Tab to it */}
            <button type="button" className="recent_row_edit">Edit →</button>
        </article>
    );
}