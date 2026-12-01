import { describe, it, expect } from 'vitest';

import { SPECIAL_FORMS, FORM_MERGES, specialFormFor } from './specialForms';

const NO_MOVES = [null, null, null, null];

describe('SPECIAL_FORMS table', () => {
    const entries = Object.values(SPECIAL_FORMS).flat();

    it('has every mega and both primals (97 + 2 forms)', () => {
        const forms = new Set(entries.map(e => e.form));
        expect(forms.size).toBe(99);
        expect(entries.filter(e => e.kind === 'primal').map(e => e.form)).toEqual(['kyogre-primal', 'groudon-primal']);
    });

    it('every form needs an item or a move to unlock it', () => {
        entries.forEach(e => expect(Boolean(e.item || e.move), e.form).toBe(true));
    });

    it('every form name matches its kind', () => {
        entries.forEach(e => {
            const pattern = e.kind === 'mega' ? /-mega(-[xyz])?$/ : /-primal$/;
            expect(e.form, e.form).toMatch(pattern);
        });
    });

    it('the merged Zygarde forms are the ones in the table', () => {
        Object.values(FORM_MERGES).forEach(target => expect(SPECIAL_FORMS[target]).toBeDefined());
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
});
