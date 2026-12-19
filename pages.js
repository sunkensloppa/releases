const tower = document.getElementById("belfry");
const status = document.getElementById("status");
const stage = document.getElementById("stages");
const phase = document.getElementById("phase");
const progress = document.getElementById("progress");
const amount = document.getElementById("amount");
const gold = document.getElementById("gold");
const sound = document.getElementById("sound");
const version = new URL(import.meta.url).search;
const settings = preferences();
let audio;
let ended = false;
let failed = false;

function preferences() {
    try {
        return JSON.parse(localStorage.getItem("sunkensloppa/settings.json")) ?? {};
    } catch {
        return {};
    }
}

function furnish() {
    if (["minimal", "reduced"].includes(settings.graphics?.effects)) tower.classList.add("still");
    const numbers = ["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"];
    const hours = tower.querySelector(".hours");
    for (const [i, label] of numbers.entries()) {
        const mark = document.createElement("span");
        mark.textContent = label;
        mark.style.setProperty("--angle", i * 30 + "deg");
        hours.append(mark);
    }
    const dust = tower.querySelector(".motes");
    for (let i = 0; i < 34; i++) {
        const mote = document.createElement("i");
        mote.style.cssText = `left:${i * 47 % 101}%;top:${i * 17 % 99}%;animation-delay:-${i * 1.37}s;animation-duration:${5 + i % 7}s`;
        dust.append(mote);
    }
}

function show(state, title, turn) {
    if (ended || failed) return;
    tower.dataset.stage = state;
    phase.textContent = title;
    stage.setAttribute("stroke-dashoffset", 100 - turn);
    progress.removeAttribute("aria-valuenow");
    amount.textContent = "";
}

function transfer(bytes, total) {
    if (tower.dataset.stage !== "downloading") return;
    if (total && bytes <= total) {
        const percent = Math.min(99, Math.floor(100 * bytes / total));
        if (progress.getAttribute("aria-valuenow") === String(percent)) return;
        progress.setAttribute("aria-valuenow", percent);
        amount.textContent = percent + "%";
        gold.style.transform = `scaleX(${percent / 100})`;
    } else {
        progress.removeAttribute("aria-valuenow");
        const measured = (bytes / 1048576).toFixed(1) + " MiB";
        if (amount.textContent !== measured) amount.textContent = measured;
    }
}

async function moduleResponse(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`Game download failed (HTTP ${response.status}).`);
    if (!response.body) throw new Error("The game download was empty.");
    const encoding = response.headers.get("Content-Encoding");
    const length = Number(response.headers.get("Content-Length"));
    const total = (!encoding || encoding === "identity") && length > 0 && Number.isSafeInteger(length) ? length : 0;
    let bytes = 0;
    let pending = false;
    show("downloading", "Downloading game", 25);
    transfer(0, total);
    let stream = response.body.pipeThrough(new TransformStream({
        transform(chunk, controller) {
            bytes += chunk.byteLength;
            if (!pending) {
                pending = true;
                requestAnimationFrame(() => {
                    pending = false;
                    transfer(bytes, total);
                });
            }
            controller.enqueue(chunk);
        },
        flush() {
            show("winding", "Winding the clock", 50);
        }
    }));
    if (new URL(path, document.baseURI).pathname.endsWith(".gzip")) {
        stream = stream.pipeThrough(new DecompressionStream("gzip"));
    }
    return new Response(stream, {headers: {"Content-Type": "application/wasm"}});
}

function failure(message) {
    if (ended || failed) return;
    failed = true;
    audio?.stop(false);
    tower.dataset.stage = "error";
    tower.querySelector(".failure").hidden = false;
    document.getElementById("problem").textContent = message;
    sound.hidden = true;
    const retry = document.getElementById("retry");
    retry.onclick = () => location.reload();
}

function ready() {
    if (ended || failed) return;
    show("ready", "Ready", 100);
    ended = true;
    progress.setAttribute("aria-valuenow", "100");
    amount.textContent = "100%";
    gold.style.transform = "scaleX(1)";
    audio?.stop(true);
    tower.inert = true;
    document.getElementById("game").focus({preventScroll: true});
    const finish = () => {
        tower.remove();
        tower.replaceChildren();
        audio = null;
    };
    tower.addEventListener("transitionend", event => {
        if (event.target === tower && event.propertyName === "opacity") finish();
    });
    setTimeout(finish, 850);
}

function hearEngine() {
    const observer = new MutationObserver(() => {
        if (failed) return;
        if (status.hasAttribute("data-frame-status")) {
            observer.disconnect();
            ready();
        } else if (status.textContent.startsWith("error:")) {
            observer.disconnect();
            failure(status.textContent.slice(6).trim());
        } else if (status.textContent === "starting…") {
            show("starting", "Starting the engine", 66);
        } else {
            show("scene", status.textContent, 83);
        }
    });
    observer.observe(status, {childList: true, attributes: true, attributeFilter: ["data-frame-status"]});
    return observer;
}

async function start() {
    furnish();
    if (!navigator.gpu) {
        failure("WebGPU is unavailable. Open the game in a current WebGPU browser over HTTPS or localhost.");
        return;
    }
    const observer = hearEngine();
    import("./chimes.js" + version).then(module => {
        if (!ended && !failed) audio = module.chimes(sound, settings.audio, version);
    }).catch(() => sound.hidden = true);
    try {
        const game = await import(tower.dataset.module);
        const response = await moduleResponse(tower.dataset.game);
        await game.default({module_or_path: response});
    } catch (error) {
        observer.disconnect();
        failure(error?.message || String(error));
    }
}

start();
