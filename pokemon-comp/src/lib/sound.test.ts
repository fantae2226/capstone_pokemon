import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { fireEvent } from '@testing-library/react';
import { MUTE_KEY, isMuted, setMuted, toggleMuted, playSound, startSoundListener } from './sound';

// ---------- helpers ----------

// names of the sounds that played, in order ("select", "back", ...)
let played: string[] = [];

// puts plain HTML on the page; el() grabs one of its elements by id
function page(html: string) {
    document.body.innerHTML = html;
}
function el(id: string) {
    return document.getElementById(id)!;
}

function hover(target: Element, pointerType = 'mouse') {
    fireEvent.pointerOver(target, { pointerType });
}

// moves the fake clock forward, used to get past the hover throttle
function wait(ms: number) {
    vi.setSystemTime(Date.now() + ms);
}

beforeAll(() => {
    // only fake Date so Date.now() is under our control, real timers still work.
    // started once (not per test) so the clock only ever moves forward
    vi.useFakeTimers({ toFake: ['Date'] });
    startSoundListener();
});

afterAll(() => {
    vi.useRealTimers();
});

beforeEach(() => {
    played = [];
    // record which file each play() call came from instead of playing it
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLMediaElement) {
        played.push(this.src.split('/').pop()!.replace('.mp3', ''));
        return Promise.resolve();
    });

    localStorage.clear();
    setMuted(false);
    document.body.innerHTML = '';
    // the listener remembers the last hovered element and time between tests: reset both
    hover(document.body);
    wait(1000);
});

afterEach(() => {
    vi.restoreAllMocks();
});

// ---------- playSound / mute ----------

describe('playSound', () => {
    it('plays the file that matches the name', () => {
        playSound('save');
        playSound('error');

        expect(played).toEqual(['save', 'error']);
    });

    it('plays nothing while muted', () => {
        setMuted(true);
        playSound('select');

        expect(played).toEqual([]);
    });

    it('does not crash when play() returns nothing (like jsdom)', () => {
        vi.mocked(HTMLMediaElement.prototype.play).mockImplementation(() => undefined as unknown as Promise<void>);

        expect(() => playSound('hover')).not.toThrow();
    });
});

describe('mute setting', () => {
    it('setMuted saves the choice to localStorage', () => {
        setMuted(true);
        expect(isMuted()).toBe(true);
        expect(localStorage.getItem(MUTE_KEY)).toBe('true');

        setMuted(false);
        expect(isMuted()).toBe(false);
        expect(localStorage.getItem(MUTE_KEY)).toBe('false');
    });

    it('starts muted when localStorage says so', async () => {
        localStorage.setItem(MUTE_KEY, 'true');
        vi.resetModules(); // forget the already loaded sound.ts so the import below runs it again
        const fresh = await import('./sound');

        expect(fresh.isMuted()).toBe(true);
    });

    it('toggleMuted mutes silently and plays select when sound comes back on', () => {
        expect(toggleMuted()).toBe(true);
        expect(played).toEqual([]);

        expect(toggleMuted()).toBe(false);
        expect(played).toEqual(['select']);
    });
});

// ---------- clicks ----------

describe('click sounds', () => {
    it('plays select when a button is clicked', () => {
        page('<button id="b">Go</button>');
        fireEvent.click(el('b'));

        expect(played).toEqual(['select']);
    });

    it('plays select when clicking something inside a button (its icon)', () => {
        page('<button><img id="icon" alt="" /></button>');
        fireEvent.click(el('icon'));

        expect(played).toEqual(['select']);
    });

    it('plays back for data-sound="back"', () => {
        page('<button id="b" data-sound="back">Cancel</button>');
        fireEvent.click(el('b'));

        expect(played).toEqual(['back']);
    });

    it('plays nothing for data-sound="none"', () => {
        page('<button id="b" data-sound="none">Save</button>');
        fireEvent.click(el('b'));

        expect(played).toEqual([]);
    });

    it('ignores plain elements unless they opt in with data-sound', () => {
        page('<div id="plain">text</div><table><tbody><tr id="row" data-sound="select"><td id="cell">x</td></tr></tbody></table>');
        fireEvent.click(el('plain'));
        expect(played).toEqual([]);

        fireEvent.click(el('cell'));
        expect(played).toEqual(['select']);
    });

    it('still plays when a parent stops the click from bubbling (like Modal)', () => {
        page('<div id="box"><button id="b">Inside modal</button></div>');
        el('box').addEventListener('click', e => e.stopPropagation());
        fireEvent.click(el('b'));

        expect(played).toEqual(['select']);
    });

    it('plays nothing while muted', () => {
        setMuted(true);
        page('<button id="b">Go</button>');
        fireEvent.click(el('b'));

        expect(played).toEqual([]);
    });
});

// ---------- hover ----------

describe('hover sounds', () => {
    it('plays hover when the mouse enters a button', () => {
        page('<button id="b">Go</button>');
        hover(el('b'));

        expect(played).toEqual(['hover']);
    });

    it('does not repeat while moving around inside the same button', () => {
        page('<button id="b"><span id="text">Go</span></button>');
        hover(el('b'));
        wait(500);
        hover(el('text'));

        expect(played).toEqual(['hover']);
    });

    it('plays again after leaving and coming back', () => {
        page('<button id="b">Go</button><p id="gap">gap</p>');
        hover(el('b'));
        wait(500);
        hover(el('gap'));
        hover(el('b'));

        expect(played).toEqual(['hover', 'hover']);
    });

    it('throttles fast sweeps across many buttons', () => {
        page('<button id="a">A</button><button id="b">B</button><button id="c">C</button>');
        hover(el('a'));
        wait(30);
        hover(el('b')); // too soon after a
        wait(200);
        hover(el('c'));

        expect(played).toEqual(['hover', 'hover']);
    });

    it('ignores touch screens, only mouse hovers', () => {
        page('<button id="b">Go</button>');
        hover(el('b'), 'touch');

        expect(played).toEqual([]);
    });

    it('ignores disabled buttons', () => {
        page('<button id="b" disabled>Go</button>');
        hover(el('b'));

        expect(played).toEqual([]);
    });
});
