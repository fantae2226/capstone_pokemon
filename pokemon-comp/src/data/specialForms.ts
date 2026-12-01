//special battle forms: megas (mega stone, or Dragon Ascent for Rayquaza) and primals (red / blue orb)
//generated from PokeAPI's data: every mega stone in the mega-stones item category maps to exactly one entry below

export type SpecialFormKind = 'mega' | 'primal' | 'battle';

export interface SpecialForm {
    form: string;           //the battle form's PokeAPI name, e.g. 'charizard-mega-x'
    kind: SpecialFormKind;
    label?: string;
    item?: string;          //held item it needs (a mega stone or an orb)
    move?: string;          //move it must know instead (Rayquaza)
    ability?: string;       //ability it must have as well (Zygarde)
}

//base pokemon (its PokeAPI name) -> the special forms it can turn into
export const SPECIAL_FORMS: Record<string, SpecialForm[]> = {
    'venusaur': [{ form: 'venusaur-mega', kind: 'mega', item: 'venusaurite' }],
    'charizard': [
        { form: 'charizard-mega-x', kind: 'mega', item: 'charizardite-x' },
        { form: 'charizard-mega-y', kind: 'mega', item: 'charizardite-y' },
    ],
    'blastoise': [{ form: 'blastoise-mega', kind: 'mega', item: 'blastoisinite' }],
    'alakazam': [{ form: 'alakazam-mega', kind: 'mega', item: 'alakazite' }],
    'gengar': [{ form: 'gengar-mega', kind: 'mega', item: 'gengarite' }],
    'kangaskhan': [{ form: 'kangaskhan-mega', kind: 'mega', item: 'kangaskhanite' }],
    'pinsir': [{ form: 'pinsir-mega', kind: 'mega', item: 'pinsirite' }],
    'gyarados': [{ form: 'gyarados-mega', kind: 'mega', item: 'gyaradosite' }],
    'aerodactyl': [{ form: 'aerodactyl-mega', kind: 'mega', item: 'aerodactylite' }],
    'mewtwo': [
        { form: 'mewtwo-mega-x', kind: 'mega', item: 'mewtwonite-x' },
        { form: 'mewtwo-mega-y', kind: 'mega', item: 'mewtwonite-y' },
    ],
    'ampharos': [{ form: 'ampharos-mega', kind: 'mega', item: 'ampharosite' }],
    'scizor': [{ form: 'scizor-mega', kind: 'mega', item: 'scizorite' }],
    'heracross': [{ form: 'heracross-mega', kind: 'mega', item: 'heracronite' }],
    'houndoom': [{ form: 'houndoom-mega', kind: 'mega', item: 'houndoominite' }],
    'tyranitar': [{ form: 'tyranitar-mega', kind: 'mega', item: 'tyranitarite' }],
    'blaziken': [{ form: 'blaziken-mega', kind: 'mega', item: 'blazikenite' }],
    'gardevoir': [{ form: 'gardevoir-mega', kind: 'mega', item: 'gardevoirite' }],
    'mawile': [{ form: 'mawile-mega', kind: 'mega', item: 'mawilite' }],
    'aggron': [{ form: 'aggron-mega', kind: 'mega', item: 'aggronite' }],
    'medicham': [{ form: 'medicham-mega', kind: 'mega', item: 'medichamite' }],
    'manectric': [{ form: 'manectric-mega', kind: 'mega', item: 'manectite' }],
    'banette': [{ form: 'banette-mega', kind: 'mega', item: 'banettite' }],
    'absol': [
        { form: 'absol-mega', kind: 'mega', item: 'absolite' },
        { form: 'absol-mega-z', kind: 'mega', item: 'absolite-z' },
    ],
    'garchomp': [
        { form: 'garchomp-mega', kind: 'mega', item: 'garchompite' },
        { form: 'garchomp-mega-z', kind: 'mega', item: 'garchompite-z' },
    ],
    'lucario': [
        { form: 'lucario-mega', kind: 'mega', item: 'lucarionite' },
        { form: 'lucario-mega-z', kind: 'mega', item: 'lucarionite-z' },
    ],
    'abomasnow': [{ form: 'abomasnow-mega', kind: 'mega', item: 'abomasite' }],
    'latias': [{ form: 'latias-mega', kind: 'mega', item: 'latiasite' }],
    'latios': [{ form: 'latios-mega', kind: 'mega', item: 'latiosite' }],
    'swampert': [{ form: 'swampert-mega', kind: 'mega', item: 'swampertite' }],
    'sceptile': [{ form: 'sceptile-mega', kind: 'mega', item: 'sceptilite' }],
    'sableye': [{ form: 'sableye-mega', kind: 'mega', item: 'sablenite' }],
    'altaria': [{ form: 'altaria-mega', kind: 'mega', item: 'altarianite' }],
    'gallade': [{ form: 'gallade-mega', kind: 'mega', item: 'galladite' }],
    'audino': [{ form: 'audino-mega', kind: 'mega', item: 'audinite' }],
    'sharpedo': [{ form: 'sharpedo-mega', kind: 'mega', item: 'sharpedonite' }],
    'slowbro': [{ form: 'slowbro-mega', kind: 'mega', item: 'slowbronite' }],
    'steelix': [{ form: 'steelix-mega', kind: 'mega', item: 'steelixite' }],
    'pidgeot': [{ form: 'pidgeot-mega', kind: 'mega', item: 'pidgeotite' }],
    'glalie': [{ form: 'glalie-mega', kind: 'mega', item: 'glalitite' }],
    'diancie': [{ form: 'diancie-mega', kind: 'mega', item: 'diancite' }],
    'metagross': [{ form: 'metagross-mega', kind: 'mega', item: 'metagrossite' }],
    'rayquaza': [{ form: 'rayquaza-mega', kind: 'mega', move: 'dragon-ascent' }],   //no stone: needs to know Dragon Ascent
    'camerupt': [{ form: 'camerupt-mega', kind: 'mega', item: 'cameruptite' }],
    'lopunny': [{ form: 'lopunny-mega', kind: 'mega', item: 'lopunnite' }],
    'salamence': [{ form: 'salamence-mega', kind: 'mega', item: 'salamencite' }],
    'beedrill': [{ form: 'beedrill-mega', kind: 'mega', item: 'beedrillite' }],
    'clefable': [{ form: 'clefable-mega', kind: 'mega', item: 'clefablite' }],
    'victreebel': [{ form: 'victreebel-mega', kind: 'mega', item: 'victreebelite' }],
    'starmie': [{ form: 'starmie-mega', kind: 'mega', item: 'starminite' }],
    'dragonite': [{ form: 'dragonite-mega', kind: 'mega', item: 'dragoninite' }],
    'meganium': [{ form: 'meganium-mega', kind: 'mega', item: 'meganiumite' }],
    'feraligatr': [{ form: 'feraligatr-mega', kind: 'mega', item: 'feraligite' }],
    'skarmory': [{ form: 'skarmory-mega', kind: 'mega', item: 'skarmorite' }],
    'froslass': [{ form: 'froslass-mega', kind: 'mega', item: 'froslassite' }],
    'emboar': [{ form: 'emboar-mega', kind: 'mega', item: 'emboarite' }],
    'excadrill': [{ form: 'excadrill-mega', kind: 'mega', item: 'excadrite' }],
    'scolipede': [{ form: 'scolipede-mega', kind: 'mega', item: 'scolipite' }],
    'scrafty': [{ form: 'scrafty-mega', kind: 'mega', item: 'scraftinite' }],
    'eelektross': [{ form: 'eelektross-mega', kind: 'mega', item: 'eelektrossite' }],
    'chandelure': [{ form: 'chandelure-mega', kind: 'mega', item: 'chandelurite' }],
    'chesnaught': [{ form: 'chesnaught-mega', kind: 'mega', item: 'chesnaughtite' }],
    'delphox': [{ form: 'delphox-mega', kind: 'mega', item: 'delphoxite' }],
    'greninja': [
        { form: 'greninja-mega', kind: 'mega', item: 'greninjite' },
        { form: 'greninja-ash', kind: 'battle', label: 'Ash', ability: 'battle-bond' },
    ],   //mega first, so holding greninjite wins over battle bond
    'pyroar-male': [{ form: 'pyroar-mega', kind: 'mega', item: 'pyroarite' }],
    'floette-eternal': [{ form: 'floette-mega', kind: 'mega', item: 'floettite' }],   //only the Eternal Flower form can mega evolve
    'malamar': [{ form: 'malamar-mega', kind: 'mega', item: 'malamarite' }],
    'barbaracle': [{ form: 'barbaracle-mega', kind: 'mega', item: 'barbaracite' }],
    'dragalge': [{ form: 'dragalge-mega', kind: 'mega', item: 'dragalgite' }],
    'hawlucha': [{ form: 'hawlucha-mega', kind: 'mega', item: 'hawluchanite' }],
    'zygarde-50': [
        { form: 'zygarde-mega', kind: 'mega', item: 'zygardite', ability: 'power-construct' },
        { form: 'zygarde-complete', kind: 'battle', label: 'Complete', ability: 'power-construct' },
    ],   //needs Power Construct as well as the stone
    'zygarde-10': [
        { form: 'zygarde-mega', kind: 'mega', item: 'zygardite', ability: 'power-construct' },
        { form: 'zygarde-complete', kind: 'battle', label: 'Complete', ability: 'power-construct' },
    ],   //needs Power Construct as well as the stone   
    'drampa': [{ form: 'drampa-mega', kind: 'mega', item: 'drampanite' }],
    'falinks': [{ form: 'falinks-mega', kind: 'mega', item: 'falinksite' }],
    'raichu': [
        { form: 'raichu-mega-x', kind: 'mega', item: 'raichunite-x' },
        { form: 'raichu-mega-y', kind: 'mega', item: 'raichunite-y' },
    ],
    'chimecho': [{ form: 'chimecho-mega', kind: 'mega', item: 'chimechite' }],
    'staraptor': [{ form: 'staraptor-mega', kind: 'mega', item: 'staraptite' }],
    'heatran': [{ form: 'heatran-mega', kind: 'mega', item: 'heatranite' }],
    'darkrai': [{ form: 'darkrai-mega', kind: 'mega', item: 'darkranite' }],
    'golurk': [{ form: 'golurk-mega', kind: 'mega', item: 'golurkite' }],
    'meowstic-male': [{ form: 'meowstic-male-mega', kind: 'mega', item: 'meowsticite' }],   //both genders share one stone
    'crabominable': [{ form: 'crabominable-mega', kind: 'mega', item: 'crabominite' }],
    'golisopod': [{ form: 'golisopod-mega', kind: 'mega', item: 'golisopite' }],
    'magearna': [{ form: 'magearna-mega', kind: 'mega', item: 'magearnite' }],   //both forms share one stone
    'magearna-original': [{ form: 'magearna-original-mega', kind: 'mega', item: 'magearnite' }],
    'zeraora': [{ form: 'zeraora-mega', kind: 'mega', item: 'zeraorite' }],
    'scovillain': [{ form: 'scovillain-mega', kind: 'mega', item: 'scovillainite' }],
    'glimmora': [{ form: 'glimmora-mega', kind: 'mega', item: 'glimmoranite' }],
    'tatsugiri-curly': [{ form: 'tatsugiri-curly-mega', kind: 'mega', item: 'tatsugirinite' }],   //all three forms share one stone
    'tatsugiri-droopy': [{ form: 'tatsugiri-droopy-mega', kind: 'mega', item: 'tatsugirinite' }],
    'tatsugiri-stretchy': [{ form: 'tatsugiri-stretchy-mega', kind: 'mega', item: 'tatsugirinite' }],
    'baxcalibur': [{ form: 'baxcalibur-mega', kind: 'mega', item: 'baxcalibrite' }],
    'meowstic-female': [{ form: 'meowstic-female-mega', kind: 'mega', item: 'meowsticite' }],

    'kyogre': [{ form: 'kyogre-primal', kind: 'primal', item: 'blue-orb' }],   //primal reversion: Blue Orb
    'groudon': [{ form: 'groudon-primal', kind: 'primal', item: 'red-orb' }],   //primal reversion: Red Orb
        //other in-battle forms that change stats (forms that only change the sprite, like castform's, are left out)
    'zacian': [{ form: 'zacian-crowned', kind: 'battle', label: 'Crowned', item: 'rusted-sword' }],
    'zamazenta': [{ form: 'zamazenta-crowned', kind: 'battle', label: 'Crowned', item: 'rusted-shield' }],
    'aegislash-shield': [{ form: 'aegislash-blade', kind: 'battle', label: 'Blade', ability: 'stance-change' }],
    'darmanitan-standard': [{ form: 'darmanitan-zen', kind: 'battle', label: 'Zen', ability: 'zen-mode' }],
    'darmanitan-galar-standard': [{ form: 'darmanitan-galar-zen', kind: 'battle', label: 'Zen', ability: 'zen-mode' }],
    'palafin-zero': [{ form: 'palafin-hero', kind: 'battle', label: 'Hero', ability: 'zero-to-hero' }],
    'wishiwashi-solo': [{ form: 'wishiwashi-school', kind: 'battle', label: 'School', ability: 'schooling' }],
    'eiscue-ice': [{ form: 'eiscue-noice', kind: 'battle', label: 'Noice', ability: 'ice-face' }],
    'meloetta-aria': [{ form: 'meloetta-pirouette', kind: 'battle', label: 'Pirouette', move: 'relic-song' }],
    'necrozma-dusk': [{ form: 'necrozma-ultra', kind: 'battle', label: 'Ultra', item: 'ultranecrozium-z' }],
    'necrozma-dawn': [{ form: 'necrozma-ultra', kind: 'battle', label: 'Ultra', item: 'ultranecrozium-z' }],
    'minior-red-meteor': [{ form: 'minior-red', kind: 'battle', label: 'Core', ability: 'shields-down' }],
    'terapagos': [{ form: 'terapagos-terastal', kind: 'battle', label: 'Terastal', ability: 'tera-shift' }],
};

//forms PokeAPI lists as separate pokemon that are really the same one with another ability
//they're hidden from the browser, and their ability is added to the form they belong to
export const FORM_MERGES: Record<string, string> = {
    'zygarde-50-power-construct': 'zygarde-50',
    'zygarde-10-power-construct': 'zygarde-10',
    'greninja-battle-bond': 'greninja',
    'rockruff-own-tempo': 'rockruff',
};

//forms that only look different (same stats, types and abilities): hidden from the browser, and old saved teams open as the target
export const COSMETIC_FORMS: Record<string, string> = {
    //minior's colours: meteor and core (minior-red, the core form, is the battle form above so it isn't here)
    'minior-orange-meteor': 'minior-red-meteor',
    'minior-yellow-meteor': 'minior-red-meteor',
    'minior-green-meteor': 'minior-red-meteor',
    'minior-blue-meteor': 'minior-red-meteor',
    'minior-indigo-meteor': 'minior-red-meteor',
    'minior-violet-meteor': 'minior-red-meteor',
    'minior-orange': 'minior-red-meteor',
    'minior-yellow': 'minior-red-meteor',
    'minior-green': 'minior-red-meteor',
    'minior-blue': 'minior-red-meteor',
    'minior-indigo': 'minior-red-meteor',
    'minior-violet': 'minior-red-meteor',

    'keldeo-resolute': 'keldeo-ordinary',
    'zarude-dada': 'zarude',
    'maushold-family-of-three': 'maushold-family-of-four',
    'dudunsparce-three-segment': 'dudunsparce-two-segment',

    'koraidon-limited-build': 'koraidon',
    'koraidon-sprinting-build': 'koraidon',
    'koraidon-swimming-build': 'koraidon',
    'koraidon-gliding-build': 'koraidon',
    'miraidon-low-power-mode': 'miraidon',
    'miraidon-drive-mode': 'miraidon',
    'miraidon-aquatic-mode': 'miraidon',
    'miraidon-glide-mode': 'miraidon',
};

//the base pokemon a special form comes from (the first one listed, e.g. zygarde-mega -> zygarde-50), or null if it isn't a form
export function baseOfForm(form: string): string | null {
    const entry = Object.entries(SPECIAL_FORMS).find(([, forms]) => forms.some(f => f.form === form));
    return entry ? entry[0] : null;
}

//the text for a form's toggle and ability tag: 'Mega', 'Primal', or the battle form's own label
export function formLabel(form: SpecialForm){
    if(form.kind === 'mega') return 'Mega';
    if(form.kind === 'primal') return 'Primal';
    return form.label ?? 'Form';
}

//the special form a pokemon turns into with its current item, moves and ability, or null if it can't
export function specialFormFor(name: string, item: string | null | undefined, moves: (string | null)[], ability: string | null): SpecialForm | null {
    const options = SPECIAL_FORMS[name] ?? [];
    return options.find(f =>
        (!f.item || f.item === item) &&
        (!f.move || moves.includes(f.move)) &&
        (!f.ability || f.ability === ability)
    ) ?? null;
}