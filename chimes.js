const preference = "sunkensloppa/belfrySound";

function remember(value) {
    try {
        localStorage.setItem(preference, value);
    } catch {}
}

function wanted() {
    try {
        return localStorage.getItem(preference) !== "off";
    } catch {
        return true;
    }
}

function level(value) {
    return Number.isFinite(value) && value >= 0 && value <= 100 ? value / 100 : 1;
}

function decode(context, encoded) {
    const stream = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
    return context.decodeAudioData(stream.buffer);
}

export function chimes(button, settings, version) {
    const volume = level(settings?.master) * level(settings?.interface);
    const label = button.querySelector("span");
    if (!window.AudioContext || volume === 0) {
        button.disabled = true;
        label.textContent = volume ? "Audio unavailable" : "Muted in settings";
        return;
    }
    let context, mix, score, loop, bell;
    let enabled = false;
    let finished = false;

    function mark(on) {
        enabled = on;
        button.setAttribute("aria-pressed", String(on));
        label.textContent = on ? "Sound on" : "Sound off";
    }

    function gain(value, seconds) {
        const now = context.currentTime;
        mix.gain.cancelScheduledValues(now);
        mix.gain.setTargetAtTime(value, now, seconds);
    }

    function focus() {
        const away = document.hidden || (settings?.mute_unfocused !== false && !document.hasFocus());
        gain(enabled && !away ? volume : 0, .035);
    }

    function setup() {
        if (!context) {
            context = new AudioContext();
            mix = context.createGain();
            mix.gain.value = 0;
            mix.connect(context.destination);
            document.addEventListener("visibilitychange", focus);
            window.addEventListener("blur", focus);
            window.addEventListener("focus", focus);
        }
    }

    async function turnOn(gesture) {
        try {
            setup();
            if (gesture) await context.resume();
            if (finished || context.state !== "running") return;
            if (gesture) remember("on");
            mark(true);
            focus();
            score ??= import("./belfry/music.js" + version).then(parts =>
                Promise.all([decode(context, parts.movement), decode(context, parts.arrival)]));
            const [wheels, arrival] = await score;
            if (finished || loop) return;
            bell = arrival;
            loop = context.createBufferSource();
            loop.buffer = wheels;
            loop.loop = true;
            loop.loopStart = .296;
            loop.loopEnd = loop.loopStart + 10.8;
            loop.connect(mix);
            const swing = document.querySelector(".pendulum")?.getAnimations()[0];
            const position = (swing?.currentTime ?? 0) / 1000 % 10.8;
            loop.start(0, loop.loopStart + position);
        } catch {
            mark(false);
            button.disabled = true;
            label.textContent = "Audio unavailable";
        }
    }

    function stop(ready) {
        finished = true;
        button.onclick = null;
        if (!context) return;
        document.removeEventListener("visibilitychange", focus);
        window.removeEventListener("blur", focus);
        window.removeEventListener("focus", focus);
        const ring = ready && bell && enabled && !document.hidden && document.hasFocus();
        if (ring) {
            const stroke = context.createBufferSource();
            stroke.buffer = bell;
            stroke.connect(mix);
            stroke.start();
        }
        if (loop) loop.stop(context.currentTime + .09);
        mix.gain.setTargetAtTime(0, context.currentTime + (ring ? .24 : 0), ring ? .38 : .03);
        setTimeout(() => context.close().catch(() => {}), ring ? 2200 : 180);
    }

    button.onclick = () => {
        if (!enabled) return turnOn(true);
        remember("off");
        mark(false);
        focus();
    };
    if (wanted()) turnOn(false);
    return {stop};
}
