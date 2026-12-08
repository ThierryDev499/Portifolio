const TRANSITION_MS = 300;

export const HERO_POSES = Object.freeze({
  idle: 0,
  left: 1,
  right: 2,
  notice: 3,
  wave: 4,
  point: 5,
});

const MOTION = Object.freeze([
  { x: 0, y: 0, tilt: 0 },
  { x: -3, y: 0, tilt: -0.6 },
  { x: 3, y: 0, tilt: 0.6 },
  { x: 0, y: -2, tilt: 0 },
  { x: 0, y: -3, tilt: -0.4 },
  { x: 0, y: 1, tilt: 0.3 },
]);

const COPY = Object.freeze({
  left: {
    title: "De olho nos detalhes.",
    text: "Entender o processo faz parte de construir uma boa solução.",
  },
  right: {
    title: "Uma ideia, muitos caminhos.",
    text: "Software, automação e IA se encontram no meu trabalho.",
  },
  greeting: {
    title: "Oi, que bom te ver por aqui.",
    text: "Conheça os projetos abaixo e veja como transformo processos em soluções.",
  },
});

function step(state, holdMs = 0) {
  return Object.freeze({ state, pose: HERO_POSES[state], holdMs });
}

const SEQUENCES = Object.freeze({
  left: Object.freeze([step("left", 2400), step("idle")]),
  right: Object.freeze([step("right", 2400), step("idle")]),
  center: Object.freeze([
    step("notice", 650),
    step("wave", 1350),
    step("point", 1800),
    step("idle"),
  ]),
});
const REDUCED_GREETING = Object.freeze([step("point")]);
const EMPTY_SEQUENCE = Object.freeze([]);

/** Classify an entry into the hero, without tracking every cursor pixel. */
export function heroZoneFromPosition(clientX, left, width) {
  if (![clientX, left, width].every(Number.isFinite) || width <= 0) return null;
  const position = (clientX - left) / width;
  if (position < 0 || position > 1) return null;
  if (position < 0.32) return "left";
  if (position <= 0.68) return "center";
  return "right";
}

/** The sprite has three columns and two rows; frames are numbered from zero. */
export function heroSpritePosition(pose) {
  if (!Number.isInteger(pose) || pose < 0 || pose > 5) {
    throw new RangeError("A hero sprite pose must be an integer from 0 to 5.");
  }
  return `${(pose % 3) * 50}% ${Math.floor(pose / 3) * 100}%`;
}

/** Reduced motion has a single, persistent pose and no timed sequence. */
export function heroSequence(zone, { reducedMotion = false } = {}) {
  if (!Object.hasOwn(SEQUENCES, zone)) return EMPTY_SEQUENCE;
  if (reducedMotion) return zone === "center" ? REDUCED_GREETING : EMPTY_SEQUENCE;
  return SEQUENCES[zone];
}

export function initInteractiveHero(document) {
  const hero = document.querySelector(".interactive-hero");
  const window = document.defaultView;
  if (!hero || !window) return () => {};

  const button = hero.querySelector("#heroInteraction");
  const stage = hero.querySelector("#heroStage");
  const layers = [...hero.querySelectorAll("[data-character-layer]")];
  const title = hero.querySelector("#heroMessageTitle");
  const text = hero.querySelector("#heroMessageText");
  const hint = hero.querySelector("#heroHint");
  if (!button || !stage || layers.length !== 2 || !title || !text || !hint) {
    return () => {};
  }

  const idleCopy = { title: title.textContent, text: text.textContent };
  const originalLive = text.getAttribute("aria-live");
  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const coarseQuery = window.matchMedia("(pointer: coarse)");
  const canAnimate = typeof window.requestAnimationFrame === "function";
  let disposed = false;
  let frame = null;
  let timer = null;
  let generation = 0;
  let activeLayer = 0;
  let pose = HERO_POSES.idle;
  let motion = { ...MOTION[pose] };
  let lastZone = null;
  let greeting = false;
  let transitioning = false;
  let pendingAction = null;
  let pendingActivation = null;
  let activatedByButton = false;

  function intersectsViewport() {
    const bounds = hero.getBoundingClientRect();
    return bounds.width > 0 && bounds.height > 0 && bounds.bottom > 0 &&
      bounds.top < window.innerHeight && bounds.right > 0 &&
      bounds.left < window.innerWidth;
  }

  let inViewport = intersectsViewport();
  const reducedMotion = () => reducedQuery.matches || !canAnimate;
  const available = () => !disposed && inViewport && !document.hidden;

  function setMotion(next) {
    motion = next;
    stage.style.setProperty("--hero-drift-x", `${next.x.toFixed(3)}px`);
    stage.style.setProperty("--hero-drift-y", `${next.y.toFixed(3)}px`);
    stage.style.setProperty("--hero-tilt", `${next.tilt.toFixed(3)}deg`);
  }

  function setCopy(state, announce = false) {
    const copy = state === "idle" ? idleCopy : COPY[state] || COPY.greeting;
    // Hover never announces; native keyboard/AT button activation announces once.
    text.setAttribute("aria-live", announce ? "polite" : "off");
    if (title.textContent !== copy.title) title.textContent = copy.title;
    if (text.textContent !== copy.text) text.textContent = copy.text;
    hint.textContent = state === "point"
      ? "Explore os projetos logo abaixo."
      : reducedMotion()
        ? "Clique para conhecer meu trabalho."
        : coarseQuery.matches
          ? "Toque para dizer oi."
          : "Passe pelas laterais ou clique para dizer oi.";
  }

  function cancelWork() {
    generation += 1;
    if (frame !== null) window.cancelAnimationFrame(frame);
    if (timer !== null) window.clearTimeout(timer);
    frame = null;
    timer = null;
    greeting = false;
    transitioning = false;
    pendingAction = null;
  }

  function renderStatic(state, announce = false) {
    pose = HERO_POSES[state];
    activeLayer = 0;
    layers[0].style.backgroundPosition = heroSpritePosition(pose);
    layers[0].style.opacity = "1";
    layers[1].style.backgroundPosition = heroSpritePosition(pose);
    layers[1].style.opacity = "0";
    hero.dataset.heroState = state;
    stage.dataset.activePose = String(pose);
    setMotion({ ...MOTION[HERO_POSES.idle] });
    setCopy(state, announce);
  }

  function reset({ preserveActivation = false } = {}) {
    cancelWork();
    if (!preserveActivation) pendingActivation = null;
    lastZone = null;
    renderStatic("idle");
  }

  function transitionTo(next, version, done, announce) {
    const outgoing = layers[activeLayer];
    const nextLayer = 1 - activeLayer;
    const incoming = layers[nextLayer];
    const from = { ...motion };
    const to = MOTION[next.pose];
    let startedAt = null;
    transitioning = true;
    incoming.style.backgroundPosition = heroSpritePosition(next.pose);
    incoming.style.opacity = "0";
    outgoing.style.opacity = "1";
    hero.dataset.heroState = next.state;
    stage.dataset.activePose = String(next.pose);
    setCopy(next.state, announce);

    function animate(now) {
      frame = null;
      if (version !== generation || !available()) return;
      startedAt ??= now;
      const progress = Math.min(1, (now - startedAt) / TRANSITION_MS);
      const eased = progress * progress * (3 - 2 * progress);
      incoming.style.opacity = String(eased);
      outgoing.style.opacity = String(1 - eased);
      setMotion({
        x: from.x + (to.x - from.x) * eased,
        y: from.y + (to.y - from.y) * eased,
        tilt: from.tilt + (to.tilt - from.tilt) * eased,
      });
      if (progress < 1) {
        frame = window.requestAnimationFrame(animate);
      } else {
        transitioning = false;
        activeLayer = nextLayer;
        pose = next.pose;
        done();
      }
    }
    frame = window.requestAnimationFrame(animate);
  }

  function run(zone, { announce = false, fromButton = false } = {}) {
    if (!available() || greeting) return;
    const sequence = heroSequence(zone, { reducedMotion: reducedMotion() });
    if (!sequence.length) return;
    // Finish a crossfade before starting another, so a fast zone crossing cannot
    // replace either half-visible sprite. A requested greeting keeps priority.
    if (transitioning) {
      if (pendingAction?.zone !== "center") {
        pendingAction = { zone, options: { announce, fromButton } };
      }
      return;
    }
    cancelWork();
    activatedByButton = fromButton;
    if (reducedMotion()) {
      renderStatic(sequence[0].state, announce);
      return;
    }
    greeting = zone === "center";
    const version = generation;
    let index = 0;

    function advance() {
      if (version !== generation || !available()) return;
      const next = sequence[index];
      if (!next) {
        greeting = false;
        return;
      }
      transitionTo(next, version, () => {
        if (pendingAction) {
          const pending = pendingAction;
          pendingAction = null;
          run(pending.zone, pending.options);
          return;
        }
        index += 1;
        if (next.holdMs > 0) {
          timer = window.setTimeout(() => {
            timer = null;
            advance();
          }, next.holdMs);
        } else {
          advance();
        }
      }, announce && index === 0);
    }
    advance();
  }

  function onPointerMove(event) {
    if (coarseQuery.matches || reducedMotion() || event.pointerType === "touch" ||
      !available()) return;
    const bounds = hero.getBoundingClientRect();
    const zone = heroZoneFromPosition(event.clientX, bounds.left, bounds.width);
    if (zone === lastZone) return;
    lastZone = zone;
    if (zone) run(zone);
  }

  function onPointerLeave() {
    lastZone = null;
  }

  function onActivate(event) {
    // Native keyboard focus can start smooth scrolling before the click arrives.
    // Keep that explicit request until it is visible, without running offscreen.
    inViewport = intersectsViewport();
    const options = { announce: event.detail === 0, fromButton: true };
    if (!inViewport && !document.hidden && event.detail === 0 &&
      document.activeElement === button) {
      pendingActivation = options;
      return;
    }
    pendingActivation = null;
    run("center", options);
  }

  function resumeActivation() {
    if (!pendingActivation || !available()) return;
    const options = pendingActivation;
    pendingActivation = null;
    if (document.activeElement === button) run("center", options);
  }

  function onButtonBlur() {
    pendingActivation = null;
  }

  function onVisibilityChange() {
    if (document.hidden) reset();
  }

  function onMotionChange() {
    cancelWork();
    lastZone = null;
    renderStatic(reducedMotion() && activatedByButton ? "point" : "idle");
  }

  function onPointerPreferenceChange() {
    reset();
  }

  function onViewportChange() {
    inViewport = intersectsViewport();
    if (!inViewport) reset({ preserveActivation: true });
    else resumeActivation();
  }

  hero.addEventListener("pointermove", onPointerMove, { passive: true });
  hero.addEventListener("pointerleave", onPointerLeave);
  button.addEventListener("click", onActivate);
  button.addEventListener("blur", onButtonBlur);
  document.addEventListener("visibilitychange", onVisibilityChange);
  reducedQuery.addEventListener("change", onMotionChange);
  coarseQuery.addEventListener("change", onPointerPreferenceChange);
  const observer = typeof window.IntersectionObserver === "function"
    ? new window.IntersectionObserver(([entry]) => {
      if (!entry) return;
      inViewport = entry.isIntersecting && entry.intersectionRatio > 0;
      if (!inViewport) reset({ preserveActivation: true });
      else resumeActivation();
    }, { threshold: [0, 0.1] })
    : null;
  observer?.observe(hero);
  if (!observer) {
    window.addEventListener("scroll", onViewportChange, { passive: true });
    window.addEventListener("resize", onViewportChange);
  }
  renderStatic("idle");

  return () => {
    if (disposed) return;
    reset();
    disposed = true;
    observer?.disconnect();
    hero.removeEventListener("pointermove", onPointerMove);
    hero.removeEventListener("pointerleave", onPointerLeave);
    button.removeEventListener("click", onActivate);
    button.removeEventListener("blur", onButtonBlur);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    reducedQuery.removeEventListener("change", onMotionChange);
    coarseQuery.removeEventListener("change", onPointerPreferenceChange);
    if (!observer) {
      window.removeEventListener("scroll", onViewportChange);
      window.removeEventListener("resize", onViewportChange);
    }
    if (originalLive === null) text.removeAttribute("aria-live");
    else text.setAttribute("aria-live", originalLive);
  };
}
