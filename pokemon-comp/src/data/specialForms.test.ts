import { describe, it, expect } from 'vitest';

import { SPECIAL_FORMS, FORM_MERGES, COSMETIC_FORMS, specialFormFor, formLabel, baseOfForm } from './specialForms';

const NO_MOVES = [null, null, null, null];

describe('SPECIAL_FORMS table', () => {
    const entries = Object.values(SPECIAL_FORMS).flat();

    it('has every mega, both primals and the 14 stat-changing battle forms (97 + 2 + 14)', () => {
        const forms = new Set(entries.map(e => e.form));
        expect(forms.size).toBe(113);
        expect(entries.filter(e => e.kind === 'primal').map(e => e.form)).toEqual(['kyogre-primal', 'groudon-primal']);
    });

    it('every form needs an item, a move or an ability to unlock it', () => {
        entries.forEach(e => expect(Boolean(e.item || e.move || e.ability), e.form).toBe(true));
    });

    it('mega and primal names match their kind, and every battle form has a label', () => {
        entries.forEach(e => {
            if(e.kind === 'mega') expect(e.form, e.form).toMatch(/-mega(-[xyz])?$/);
            if(e.kind === 'primal') expect(e.form, e.form).toMatch(/-primal$/);
            if(e.kind === 'battle') expect(e.label, e.form).toBeTruthy();
        });
    });

    it('hidden forms never point at themselves, and are never a base in the table', () => {
        Object.entries({ ...FORM_MERGES, ...COSMETIC_FORMS }).forEach(([hidden, target]) => {
            expect(target, hidden).not.toBe(hidden);
            expect(SPECIAL_FORMS[hidden], hidden).toBeUndefined();
        });
    });
});

describe('specialFormFor', () => {
    it('picks the right mega for the stone held', () => {
        expect(specialFormFor('charizard', 'charizardite-x', NO_MOVES, 'blaze')?.form).toBe('charizard-mega-x');
        expect(specialFormFor('charizard', 'charizardite-y', NO_MOVES, 'blaze')?.form).toBe('charizard-mega-y');
        expect(specialFormFor('garchomp', 'garchompite-z', NO_MOVES, 'rough-skin')?.form).toBe('garchomp-mega-z');
    });

    it('is null without the stone, with another pokemon\'s stone, or for a pokemon with no mega', () => {
        expect(specialFormFor('charizard', null, NO_MOVES, 'blaze')).toBeNull();
        expect(specialFormFor('charizard', 'leftovers', NO_MOVES, 'blaze')).toBeNull();
        expect(specialFormFor('charizard', 'venusaurite', NO_MOVES, 'blaze')).toBeNull();
        expect(specialFormFor('pikachu', 'light-ball', NO_MOVES, 'static')).toBeNull();
    });

    it('Rayquaza needs Dragon Ascent instead of a stone', () => {
        expect(specialFormFor('rayquaza', 'life-orb', ['dragon-ascent', null, null, null], 'air-lock')?.form).toBe('rayquaza-mega');
        expect(specialFormFor('rayquaza', 'life-orb', ['outrage', null, null, null], 'air-lock')).toBeNull();
    });

    it('Zygarde needs Power Construct as well as Zygardite', () => {
        expect(specialFormFor('zygarde-50', 'zygardite', NO_MOVES, 'power-construct')?.form).toBe('zygarde-mega');
        expect(specialFormFor('zygarde-10', 'zygardite', NO_MOVES, 'power-construct')?.form).toBe('zygarde-mega');
        expect(specialFormFor('zygarde-50', 'zygardite', NO_MOVES, 'aura-break')).toBeNull();
    });

    it('forms that share a stone each get their own mega', () => {
        expect(specialFormFor('tatsugiri-droopy', 'tatsugirinite', NO_MOVES, 'commander')?.form).toBe('tatsugiri-droopy-mega');
        expect(specialFormFor('meowstic-female', 'meowsticite', NO_MOVES, 'competitive')?.form).toBe('meowstic-female-mega');
        expect(specialFormFor('magearna-original', 'magearnite', NO_MOVES, 'soul-heart')?.form).toBe('magearna-original-mega');
    });

    it('primals use their orb, and the wrong orb does nothing', () => {
        const kyogre = specialFormFor('kyogre', 'blue-orb', NO_MOVES, 'drizzle');
        expect(kyogre).toEqual({ form: 'kyogre-primal', kind: 'primal', item: 'blue-orb' });
        expect(specialFormFor('kyogre', 'red-orb', NO_MOVES, 'drizzle')).toBeNull();
        expect(specialFormFor('groudon', 'red-orb', NO_MOVES, 'drought')?.form).toBe('groudon-primal');
    });

    it('Zygarde: Mega with Zygardite, Complete without it, nothing without Power Construct', () => {
        expect(specialFormFor('zygarde-50', 'zygardite', NO_MOVES, 'power-construct')?.form).toBe('zygarde-mega');
        expect(specialFormFor('zygarde-50', 'leftovers', NO_MOVES, 'power-construct')?.form).toBe('zygarde-complete');
        expect(specialFormFor('zygarde-10', null, NO_MOVES, 'power-construct')?.form).toBe('zygarde-complete');
        expect(specialFormFor('zygarde-50', null, NO_MOVES, 'aura-break')).toBeNull();
    });

    it('battle forms unlock with their item, move or ability', () => {
        expect(specialFormFor('zacian', 'rusted-sword', NO_MOVES, 'intrepid-sword')?.form).toBe('zacian-crowned');
        expect(specialFormFor('zacian', 'leftovers', NO_MOVES, 'intrepid-sword')).toBeNull();
        expect(specialFormFor('aegislash-shield', 'leftovers', NO_MOVES, 'stance-change')?.form).toBe('aegislash-blade');
        expect(specialFormFor('darmanitan-galar-standard', null, NO_MOVES, 'zen-mode')?.form).toBe('darmanitan-galar-zen');
        expect(specialFormFor('darmanitan-galar-standard', null, NO_MOVES, 'gorilla-tactics')).toBeNull();
        expect(specialFormFor('meloetta-aria', null, ['relic-song', null, null, null], 'serene-grace')?.form).toBe('meloetta-pirouette');
        expect(specialFormFor('necrozma-dawn', 'ultranecrozium-z', NO_MOVES, 'prism-armor')?.form).toBe('necrozma-ultra');
    });

    it('Greninja: Mega with Greninjite (even with Battle Bond), Ash with Battle Bond alone', () => {
        expect(specialFormFor('greninja', 'greninjite', NO_MOVES, 'protean')?.form).toBe('greninja-mega');
        expect(specialFormFor('greninja', 'greninjite', NO_MOVES, 'battle-bond')?.form).toBe('greninja-mega');
        expect(specialFormFor('greninja', 'life-orb', NO_MOVES, 'battle-bond')?.form).toBe('greninja-ash');
        expect(specialFormFor('greninja', 'life-orb', NO_MOVES, 'protean')).toBeNull();
    });

    it('Minior turns Core with Shields Down', () => {
        expect(specialFormFor('minior-red-meteor', null, NO_MOVES, 'shields-down')?.form).toBe('minior-red');
    });
});

describe('baseOfForm', () => {
    it('finds the base a form comes from, the first one listed when two share it', () => {
        expect(baseOfForm('charizard-mega-y')).toBe('charizard');
        expect(baseOfForm('greninja-ash')).toBe('greninja');
        expect(baseOfForm('zygarde-mega')).toBe('zygarde-50');
        expect(baseOfForm('necrozma-ultra')).toBe('necrozma-dusk');
    });

    it('is null for anything that isn\'t a form', () => {
        expect(baseOfForm('garchomp')).toBeNull();
        expect(baseOfForm('charizard')).toBeNull();
    });
});

describe('formLabel', () => {
    it('says Mega, Primal, or the battle form\'s own label', () => {
        expect(formLabel({ form: 'charizard-mega-x', kind: 'mega', item: 'charizardite-x' })).toBe('Mega');
        expect(formLabel({ form: 'kyogre-primal', kind: 'primal', item: 'blue-orb' })).toBe('Primal');
        expect(formLabel(SPECIAL_FORMS['zacian'][0])).toBe('Crowned');
    });
});