//all UI sounds live here. Views never touch Audio directly
export type SoundName = 'hover' | 'select' | 'back' | 'save' | 'error';

export const MUTE_KEY = 'pokecomp_muted';
const VOLUME = 0.25; //on by default at a quiet volume
const HOVER_GAP_MS = 100; //throttle so that hover sound doesn't repeat at super speeds when scrolling across multiple selectables

//one Audio object per sound, loaded once when this file is first imported
const sounds: Record<SoundName, HTMLAudioElement> = {
    hover: new Audio('/sounds/hover.mp3'),
    select: new Audio('/sounds/select.mp3'),
    back: new Audio('/sounds/back.mp3'),
    save: new Audio('/sounds/save.mp3'),
    error: new Audio('/sounds/error.mp3'),
};

Object.values(sounds).forEach(a => {a.volume = VOLUME; a.preload = 'auto';});

let muted = localStorage.getItem(MUTE_KEY) === 'true';

export function isMuted() { return muted; }

export function setMuted(value: boolean){
    muted = value;
    localStorage.setItem(MUTE_KEY, String(value));
}

//flips mute and returns the new value. turning sound back on plays a click so you know it worked
export function toggleMuted(){
    setMuted(!muted);
    if (!muted) playSound('select');
    return muted;
}

export function playSound(name: SoundName) {
    if(muted) return;
    const audio = sounds[name];
    audio.currentTime = 0; // restart it if it's still playing from the last click
    // play() returns a promise that rejects when the browser blocks audio
    // (before the user's first click on the page). we just skip the sound then
    audio.play()?.catch(() => {});
}


//what counts as clickable, anything else(table rows, cards) has to opt in with data-sound
const CLICKABLE = 'button, a[href], select, [role="button"], [data-sound]';

function clickableFrom(target: EventTarget | null): HTMLElement | null {
    if(!(target instanceof Element)) return null;
    const element = target.closest<HTMLElement>(CLICKABLE);
    if(!element || element.matches(':disabled')) return null;
    return element;
}

let lastHovered: HTMLElement | null = null;
let lastHoverAt = 0;

function onPointerOver(e: PointerEvent) {
    if(e.pointerType !== 'mouse') return; //touch screens can't hover
    const element = clickableFrom(e.target);
    if (element === lastHovered) return; //still in same button
    lastHovered = element
    if (!element) return;

    const now = Date.now();
    if (now - lastHoverAt < HOVER_GAP_MS) return;
    lastHoverAt = now;
    playSound('hover');
}

function onClick(e: MouseEvent) {
    const element = clickableFrom(e.target);
    if(!element) return;
    const kind = element.dataset.sound;
    if (kind === 'none') return; // e.g. Save: it plays save/error itself once the request finishes
    playSound(kind === 'back' ? 'back' : 'select');
}

let started = false;
export function startSoundListener(){
    if(started) return;
    started = true;
    // `true` = capture phase: we hear the click before any stopPropagation() in your components
    document.addEventListener('pointerover', onPointerOver, true);
    document.addEventListener('click', onClick, true);
}