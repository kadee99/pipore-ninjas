"use client";
// The Showroom TV. A glossy TV floats in a dark showroom, slowly turning. Its screen plays the
// story: the customer's cheaper listing, the agent's scan reading model and price, then the
// verdict. Scrolling dives the camera into the screen, which turns into the page itself.
// three.js is loaded on demand so the rest of the desk stays light.
import { useEffect, useRef, useState } from "react";
import { Logo } from "./logo";

type Props = {
  onExample: () => void;
  onCheck: () => void;
  busy: boolean;
  /** A reviewed recording of a real Olostep run, if this build has one. */
  recorded?: { when: string; onRun: () => void } | null;
};

const SCREEN = { w: 3.1, h: 1.744 };
const LOOP = 11; // seconds for one listing → scan → verdict cycle

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (v: number) => (v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2);
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));

export function TvHero({ onExample, onCheck, busy, recorded = null }: Props) {
  const section = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const [flat, setFlat] = useState(false);
  const [failed, setFailed] = useState(false);
  const still = useRef<HTMLCanvasElement>(null);

  // Without WebGL, the same screen art is drawn once as a still TV, on the verdict frame.
  useEffect(() => {
    if ((!failed && !flat) || !still.current) return;
    const c = still.current;
    c.width = 1280;
    c.height = 720;
    const family = getComputedStyle(section.current ?? c).getPropertyValue("--font-sans").trim() || "system-ui, sans-serif";
    const draw = makeScreen(c.getContext("2d")!, c.width, c.height, family);
    const el = section.current!;
    const overlay = copy.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, active = true, previous = -1000;
    const start = performance.now();
    function frame(now: number) {
      if (!active) return;
      const sticky = host.current?.parentElement;
      const rect = el.getBoundingClientRect();
      const visible = rect.bottom > 0 && rect.top < innerHeight && !document.hidden;
      const animate = flat && !reduced;
      if (animate) raf = requestAnimationFrame(frame);
      if (animate && !visible && el.dataset.ready) return;
      if (animate && sticky) {
        const p = clamp(((parseFloat(getComputedStyle(sticky).top) || 0) - rect.top) /
          Math.max(1,rect.height - sticky.offsetHeight));
        overlay.style.opacity = String(clamp(1-p*2.8));
        overlay.style.visibility = p > 0.35 ? "hidden" : "visible";
        // The still TV glides to the centre and fills the view as the page rises, like the 3D dive.
        el.style.setProperty("--fp", ease(clamp(p / 0.92)).toFixed(4));
      }
      if (now-previous < 1000/24) return;
      const t=(now-start)/1000;
      draw(animate ? t % LOOP : 8.4, animate ? ease(clamp(t/0.65)) : 1);
      previous=now;
      el.dataset.ready="1";
    }
    document.fonts.ready.then(()=>frame(performance.now()));
    return () => {
      active=false;
      cancelAnimationFrame(raf);
      overlay.style.opacity="";
      overlay.style.visibility="";
    };
  }, [failed,flat]);

  useEffect(() => {
    let stop = () => {};
    let cancelled = false;
    (async () => {
      try {
        // A software-only WebGL context can stall the entire UI. Animate the
        // same screen artwork directly, without rasterizing the 3D room.
        const gl = document.createElement("canvas").getContext("webgl2");
        if (!gl) { setFailed(true); return; }
        const info=gl.getExtension("WEBGL_debug_renderer_info");
        const software=info && /swiftshader|llvmpipe|software rasterizer/i.test(
          String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)));
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        if (software) { setFlat(true); return; }
        const THREE = await import("three");
        const { RoundedBoxGeometry } = await import("three/examples/jsm/geometries/RoundedBoxGeometry.js");
        const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
        await document.fonts?.ready;
        if (cancelled || !host.current || !section.current) return;
        stop = mount(THREE, RoundedBoxGeometry, RoomEnvironment, section.current, host.current, copy.current);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      stop();
    };
  }, []);

  return (
    <section className="tv" ref={section} aria-labelledby="hero-title" data-failed={failed || undefined}>
      <div className="tv-sticky">
        <div className="tv-canvas" ref={host} aria-hidden="true" />
        {(failed || flat) && (
          <div className="tv-still" aria-hidden="true">
            <canvas ref={still} />
          </div>
        )}
        <div className="tv-standby" aria-hidden="true">
          <span />
        </div>
        <div className="tv-overlay" ref={copy}>
        <header className="tv-top">
          <a className="wordmark" href="/" aria-label="MatchKaro home">
            <Logo className="mark" />
            MatchKaro
          </a>
          {!busy && (
            <nav className="tv-nav" aria-label="Sections">
              <a href="/market">Market intelligence</a>
            </nav>
          )}
        </header>
        <div className="tv-copy">
          <h1 id="hero-title" className="hero-title" data-kinetic="">
            <span>Would you match</span> <span>a Rs 37,000 difference?</span>
          </h1>
          <p className="hero-lede">
            The customer&apos;s listing looks cheaper. MatchKaro reads both pages with Olostep, checks the exact model and
            lays out honest ways to keep the sale while they wait.
          </p>
          <div className="hero-actions">
            <button type="button" className="primary primary-light" onClick={onExample} disabled={busy} data-magnet="">
              Run the example
            </button>
            <button type="button" className="secondary secondary-light" onClick={onCheck} data-magnet="">
              Check a claim
            </button>
          </div>
          <ul className="hero-quick" aria-label="Also on the desk">
            {recorded && (
              <li>
                <button type="button" onClick={recorded.onRun} disabled={busy}>
                  <span className="hq-k">Replay a real Olostep check</span>
                  <span className="hq-v">Recorded {recorded.when} · no new credits</span>
                </button>
              </li>
            )}
            <li>
              <a href="/market">
                <span className="hq-k">Market intelligence</span>
                <span className="hq-v">Saved TCL prices from Lahore retailers</span>
              </a>
            </li>
          </ul>
          <p className="tv-scroll" aria-hidden="true">
            Scroll to step inside the screen
          </p>
        </div>
        </div>
      </div>
      <p className="sr-only">
        Illustration: a TV in a showroom shows the customer&apos;s listing for a TCL 55P6L at Rs 124,500. A scan reads the
        model and price, then the screen shows that our showroom TV is the 55P7L: a different model.
      </p>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------

type Three = typeof import("three");

function mount(
  THREE: Three,
  RoundedBoxGeometry: typeof import("three/examples/jsm/geometries/RoundedBoxGeometry.js").RoundedBoxGeometry,
  RoomEnvironment: typeof import("three/examples/jsm/environments/RoomEnvironment.js").RoomEnvironment,
  sectionEl: HTMLElement,
  hostEl: HTMLDivElement,
  copyEl: HTMLDivElement | null,
) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = window.innerWidth < 720;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  hostEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0b1210, 9, 22);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 60);

  // --- The TV -----------------------------------------------------------------------------
  const tv = new THREE.Group();
  scene.add(tv);

  const body = new THREE.Mesh(
    new RoundedBoxGeometry(SCREEN.w + 0.1, SCREEN.h + 0.1, 0.08, 6, 0.035),
    new THREE.MeshPhysicalMaterial({ color: 0x0c0e0f, metalness: 0.75, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.1 }),
  );
  tv.add(body);
  const back = new THREE.Mesh(
    new RoundedBoxGeometry(SCREEN.w * 0.62, SCREEN.h * 0.62, 0.16, 6, 0.05),
    new THREE.MeshPhysicalMaterial({ color: 0x111416, metalness: 0.6, roughness: 0.45, envMapIntensity: 0.8 }),
  );
  back.position.z = -0.08;
  tv.add(back);

  // Slim stand: a neck and a low oval-ish base, same finish as the body.
  const standMat = new THREE.MeshPhysicalMaterial({ color: 0x15191b, metalness: 0.85, roughness: 0.28, clearcoat: 0.6, envMapIntensity: 1 });
  const neck = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.66, 0.07, 4, 0.03), standMat);
  neck.position.set(0, -SCREEN.h / 2 - 0.33, -0.05);
  tv.add(neck);
  const base = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.045, 0.5, 4, 0.02), standMat);
  base.position.set(0, -SCREEN.h / 2 - 0.66, -0.05);
  tv.add(base);

  // Power LED on the bottom bezel: blinks on standby, steady once on.
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.012, 16), new THREE.MeshBasicMaterial({ color: 0xffb020, toneMapped: false }));
  led.position.set(SCREEN.w / 2 - 0.12, -SCREEN.h / 2 - 0.026, 0.0425);
  tv.add(led);

  // Screen content is a live canvas.
  const canvas = document.createElement("canvas");
  // Sharper on big screens, where the dive fills the viewport with this texture.
  const cw = small ? 1024 : window.innerWidth >= 1200 ? 1600 : 1280;
  canvas.width = cw;
  canvas.height = Math.round((cw * 9) / 16);
  const ctx = canvas.getContext("2d")!;
  const screenTex = new THREE.CanvasTexture(canvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = 4;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  screen.position.z = 0.0415;
  tv.add(screen);
  // A thin glass layer on top catches the studio reflections.
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(SCREEN.w, SCREEN.h),
    new THREE.MeshPhysicalMaterial({ color: 0x000000, transparent: true, opacity: 0.09, roughness: 0.04, metalness: 0, clearcoat: 1, envMapIntensity: 2.4 }),
  );
  glass.position.z = 0.0425;
  tv.add(glass);

  // Bias light behind the TV, warm by default and pink when the verdict lands.
  const glowTex = radial(THREE, [
    [0, "rgba(255,255,255,0.95)"],
    [0.35, "rgba(255,255,255,0.35)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color("#ffb020"), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.6), glowMat);
  glow.position.z = -0.4;
  tv.add(glow);

  // --- Showroom floor ---------------------------------------------------------------------
  const floorFade = radial(THREE, [
    [0, "rgba(255,255,255,1)"],
    [0.45, "rgba(255,255,255,0.5)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    new THREE.MeshBasicMaterial({ color: 0x0a120f, transparent: true, alphaMap: floorFade }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.55;
  scene.add(floor);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 1.2),
    new THREE.MeshBasicMaterial({
      map: radial(THREE, [
        [0, "rgba(0,0,0,0.75)"],
        [1, "rgba(0,0,0,0)"],
      ]),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -1.54;
  scene.add(shadow);
  // The screen's light pooling on the floor.
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 2.2),
    new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color("#ffb020"), transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, -1.53, 0.7);
  scene.add(pool);

  // --- Lights -------------------------------------------------------------------------------
  scene.add(new THREE.AmbientLight(0xffffff, 0.15));
  const key = new THREE.SpotLight(0xffe2b0, 40, 20, Math.PI / 6, 0.6, 1.4);
  key.position.set(-4, 5, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fd8ff, 1.4);
  rim.position.set(5, 2, -4);
  scene.add(rim);

  // --- Screen story -------------------------------------------------------------------------
  const family = getComputedStyle(sectionEl).getPropertyValue("--font-sans").trim() || "system-ui, sans-serif";
  const draw = makeScreen(ctx, canvas.width, canvas.height, family);

  // --- Layout, scroll and pointer ------------------------------------------------------------
  let width = 1,
    height = 1,
    portrait = false,
    diveDistance = 3;
  const resize = () => {
    width = hostEl.clientWidth || 1;
    height = hostEl.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    portrait = camera.aspect < 1;
    camera.updateProjectionMatrix();
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // Close enough that the screen covers the whole viewport.
    diveDistance = Math.min(SCREEN.h / (2 * tan), SCREEN.w / (2 * tan * camera.aspect)) * 0.9;
  };
  const ro = new ResizeObserver(resize);
  ro.observe(hostEl);
  resize();

  let pointer = { x: 0, y: 0 };
  const onPointer = (e: PointerEvent) => {
    pointer = { x: (e.clientX / window.innerWidth) * 2 - 1, y: (e.clientY / window.innerHeight) * 2 - 1 };
  };
  window.addEventListener("pointermove", onPointer, { passive: true });

  // 0 while the hero sits at rest, 1 when the pin releases and the sheet covers the TV.
  const stickyEl = hostEl.parentElement as HTMLElement;
  const progress = () => {
    const r = sectionEl.getBoundingClientRect();
    const pinTop = parseFloat(getComputedStyle(stickyEl).top) || 0;
    const total = r.height - stickyEl.offsetHeight;
    return total > 0 ? clamp((pinTop - r.top) / total) : 0;
  };

  let visible = true;
  const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
  io.observe(sectionEl);

  const start = performance.now();
  const smooth = { p: 0, x: 0, y: 0 };
  // Adaptive quality: if the first second runs slowly, drop to a 1x pixel ratio once.
  let sampled = 0,
    sampledTime = 0,
    degraded = false;
  const pink = new THREE.Color("#ff3d6e");
  const amber = new THREE.Color("#ffb020");

  let raf = 0;
  let last = performance.now();
  let held: string | null = null; // which still segment of the story is already on the texture
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (!visible || document.hidden) {
      last = now;
      return;
    }
    // Frame-rate independent easing, so slow devices still follow the scroll.
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    const k = (rate: number) => 1 - Math.exp(-dt * rate);
    const since = (now - start) / 1000;
    // Switch-on: a CRT-style line opens into the picture, then the story loop starts.
    const on = reduce ? 1 : ease(clamp((since - 0.35) / 0.9));
    const t = reduce ? 7.5 : Math.max(0, since - 1.2);
    if (!degraded && !reduce) {
      sampled++;
      sampledTime += dt;
      if (sampled === 45 && sampledTime / sampled > 0.034 && renderer.getPixelRatio() > 1) {
        renderer.setPixelRatio(1);
        resize();
        degraded = true;
      } else if (sampled > 45) degraded = true;
    }
    smooth.p += (progress() - smooth.p) * (reduce ? 1 : k(7));
    smooth.x += (pointer.x - smooth.x) * k(3);
    smooth.y += (pointer.y - smooth.y) * k(3);
    // The page sheet starts rising over the TV about a third of the way in, and covers it at p = 1.
    // The dive finishes just before that, so every frame shows either the TV or the page.
    const dive = ease(clamp(smooth.p / 0.92));
    const settle = 1 - dive;

    // Screen content keeps playing during the dive; the page sheet covers it, never a blank fade.
    // Repaint and re-upload the screen only while its picture is actually changing.
    const lt = t % LOOP;
    const still = on < 1 ? null : lt < 2.6 ? "listing" : lt >= 5.8 && lt < 6.4 ? "found" : lt >= 7.3 && lt < 10.2 ? "verdict" : null;
    if (!still || still !== held) {
      draw(lt, on);
      screenTex.needsUpdate = true;
    }
    held = still;
    const verdict = ease(span(lt, 6.4, 7.2)) * (1 - ease(span(lt, 10.2, 10.9)));
    glowMat.color.copy(amber).lerp(pink, verdict * 0.85);
    glowMat.opacity = 0.55 * on;
    (pool.material as import("three").MeshBasicMaterial).opacity = 0.32 * on;
    (led.material as import("three").MeshBasicMaterial).color.setHex(on < 1 && Math.floor(since * 2.4) % 2 ? 0x3a2a08 : 0xffb020);
    (pool.material as import("three").MeshBasicMaterial).color.copy(glowMat.color);

    // TV idles: slow turn, gentle bob, leaning towards the pointer. All of it settles during the dive.
    const motion = reduce ? 0 : 1;
    tv.rotation.y = (Math.sin(t * 0.32) * 0.34 * motion + smooth.x * 0.16 - (portrait ? 0 : 0.22)) * settle;
    tv.rotation.x = (Math.sin(t * 0.23) * 0.05 * motion + smooth.y * 0.07 + 0.03) * settle;
    tv.position.y = Math.sin(t * 0.7) * 0.035 * motion * settle;
    shadow.scale.setScalar(1 - tv.position.y * 0.8);

    // Camera: TV sits right of the headline on wide screens, above it on phones, then dives in.
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const far = portrait ? Math.max(8.5, (SCREEN.w * 1.25) / (2 * tan * camera.aspect)) : 8.3;
    const offsetX = portrait ? 0 : -1.5;
    const offsetY = portrait ? -0.95 : 0.12;
    camera.position.set(offsetX * settle, (offsetY + 0.3) * settle, THREE.MathUtils.lerp(far + 1.1 * (1 - on), 0.0415 + diveDistance, dive));
    camera.lookAt(offsetX * settle, offsetY * settle, 0);

    if (copyEl) {
      const o = clamp(1 - smooth.p * 2.8);
      copyEl.style.opacity = String(o);
      copyEl.style.transform = `translateY(${(-smooth.p * 80).toFixed(1)}px)`;
      copyEl.style.visibility = o < 0.02 ? "hidden" : "visible";
    }
    // Fully under the sheet: nothing to draw until the reader scrolls back up.
    if (smooth.p > 0.998 && progress() >= 1 && sectionEl.dataset.ready) return;
    renderer.render(scene, camera);
    if (!sectionEl.dataset.ready) sectionEl.dataset.ready = "1";
  };
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    window.removeEventListener("pointermove", onPointer);
    renderer.dispose();
    pmrem.dispose();
    scene.traverse((o) => {
      const m = o as import("three").Mesh;
      m.geometry?.dispose();
      const mat = m.material as import("three").Material | undefined;
      mat?.dispose();
    });
    renderer.domElement.remove();
  };
}

function radial(THREE: Three, stops: [number, string][]) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------------------------
// What plays on the TV. Drawn in 1280×720 units, scaled for smaller canvases.

function makeScreen(ctx: CanvasRenderingContext2D, w: number, h: number, family: string) {
  const s = w / 1280;
  const font = (weight: number, size: number) => `${weight} ${size * s}px ${family}`;
  const X = (n: number) => n * s;

  function roundRect(x: number, y: number, rw: number, rh: number, r: number) {
    ctx.beginPath();
    ctx.roundRect(X(x), X(y), X(rw), X(rh), X(r));
  }

  return (t: number, on = 1) => {
    // Timeline: listing (0–2.6), scan (2.6–5.6), boxes hold, verdict (6.4–10.2), reset.
    const scan = span(t, 2.6, 5.6);
    const boxes = span(t, 3.4, 3.8) * (1 - span(t, 10.2, 10.8));
    const priceBox = span(t, 4.4, 4.8) * (1 - span(t, 10.2, 10.8));
    const verdict = ease(span(t, 6.4, 7.2)) * (1 - ease(span(t, 10.2, 10.9)));

    // Page chrome
    ctx.fillStyle = "#f7f8f5";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#eceee9";
    ctx.fillRect(0, 0, w, X(70));
    for (const [i, c] of ["#ff5f57", "#febc2e", "#28c840"].entries()) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(X(34 + i * 24), X(35), X(7), 0, Math.PI * 2);
      ctx.fill();
    }
    roundRect(130, 16, 760, 38, 19);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.fillStyle = "#59636a";
    ctx.font = font(500, 21);
    ctx.fillText("urbanelectronics.pk/product/tcl-55p6l-price-in-pakistan", X(152), X(42));

    // Product image
    roundRect(56, 108, 480, 330, 18);
    ctx.fillStyle = "#e4e7e2";
    ctx.fill();
    roundRect(96, 150, 400, 228, 8);
    ctx.fillStyle = "#1a1f22";
    ctx.fill();
    const g = ctx.createLinearGradient(X(96), X(150), X(496), X(378));
    g.addColorStop(0, "#3b6ea8");
    g.addColorStop(1, "#16243a");
    roundRect(104, 158, 384, 212, 5);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.fillStyle = "#1a1f22";
    ctx.fillRect(X(270), X(378), X(52), X(22));
    ctx.fillRect(X(226), X(398), X(140), X(8));

    // Product details
    ctx.fillStyle = "#59636a";
    ctx.font = font(600, 24);
    ctx.fillText("TCL", X(590), X(132));
    ctx.fillStyle = "#1c2124";
    ctx.font = font(700, 46);
    const lead = "TCL ";
    ctx.fillText(lead + "55P6L 55-Inch", X(590), X(190));
    ctx.fillText("4K UHD Google TV", X(590), X(244));
    const modelX = 590 + ctx.measureText(lead).width / s;
    const modelW = ctx.measureText("55P6L").width / s;

    ctx.fillStyle = "#8a9296";
    ctx.font = font(500, 28);
    ctx.fillText("Rs 133,900", X(590), X(318));
    const strikeW = ctx.measureText("Rs 133,900").width / s;
    ctx.fillRect(X(590), X(308), X(strikeW), X(2));
    ctx.fillStyle = "#d81e4d";
    ctx.font = font(800, 78);
    ctx.fillText("Rs 124,500", X(590), X(398));
    const priceW = ctx.measureText("Rs 124,500").width / s;
    ctx.fillStyle = "#3b7a57";
    ctx.font = font(600, 24);
    ctx.fillText("In stock. Call or WhatsApp to confirm.", X(590), X(450));
    roundRect(590, 482, 250, 64, 14);
    ctx.fillStyle = "#1c2124";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = font(700, 24);
    ctx.fillText("Add to cart", X(648), X(522));
    ctx.fillStyle = "#c7ccc6";
    for (let i = 0; i < 3; i++) {
      roundRect(56, 476 + i * 34, 480 - i * 90, 16, 8);
      ctx.fill();
    }

    // The agent reading the page
    if (scan > 0 && scan < 1) {
      const y = 70 + scan * (720 - 70);
      const band = ctx.createLinearGradient(0, X(y - 120), 0, X(y));
      band.addColorStop(0, "rgba(255,176,32,0)");
      band.addColorStop(1, "rgba(255,176,32,0.28)");
      ctx.fillStyle = band;
      ctx.fillRect(0, X(y - 120), w, X(120));
      ctx.fillStyle = "#ffb020";
      ctx.fillRect(0, X(y - 2), w, X(4));
    }
    if (scan > 0 && verdict < 1) {
      roundRect(944, 14, 312, 42, 21);
      ctx.fillStyle = "#0e1714";
      ctx.fill();
      ctx.fillStyle = scan < 1 ? "#ffb020" : "#34c487";
      ctx.beginPath();
      ctx.arc(X(968), X(35), X(7), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#dfe7e2";
      ctx.font = font(600, 20);
      ctx.fillText(scan < 1 ? "Olostep is reading the page" : "Model and price verified", X(984), X(42));
    }
    const box = (x: number, y: number, bw: number, bh: number, a: number, label: string) => {
      if (a <= 0) return;
      ctx.globalAlpha = a;
      ctx.strokeStyle = "#ffb020";
      ctx.lineWidth = X(4);
      roundRect(x, y, bw, bh, 10);
      ctx.stroke();
      ctx.font = font(700, 20);
      const lw = ctx.measureText(label).width / s + 24;
      roundRect(x, y - 36, lw, 30, 8);
      ctx.fillStyle = "#ffb020";
      ctx.fill();
      ctx.fillStyle = "#0e1714";
      ctx.fillText(label, X(x + 12), X(y - 15));
      ctx.globalAlpha = 1;
    };
    box(modelX - 10, 146, modelW + 20, 60, boxes, "Model 55P6L");
    box(580, 336, priceW + 22, 80, priceBox, "Cash price Rs 124,500");

    // The verdict slides up over the listing
    if (verdict > 0) {
      const top = 720 - verdict * 430;
      ctx.fillStyle = "#0e1714";
      roundRect(0, top, 1280, 460, 0);
      ctx.fill();
      ctx.fillStyle = "#8fa39a";
      ctx.font = font(600, 24);
      ctx.fillText("Our showroom", X(70), X(top + 62));
      ctx.fillText("The customer's link", X(700), X(top + 62));
      ctx.font = font(800, 120);
      ctx.fillStyle = "#ffb020";
      ctx.fillText("55P7L", X(64), X(top + 186));
      ctx.fillStyle = "#ff3d6e";
      ctx.fillText("55P6L", X(694), X(top + 186));
      ctx.strokeStyle = "#ff3d6e";
      ctx.lineWidth = X(10);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(X(560), X(top + 118));
      ctx.lineTo(X(640), X(top + 118));
      ctx.moveTo(X(560), X(top + 148));
      ctx.lineTo(X(640), X(top + 148));
      ctx.moveTo(X(620), X(top + 90));
      ctx.lineTo(X(580), X(top + 176));
      ctx.stroke();
      ctx.fillStyle = "#dfe7e2";
      ctx.font = font(700, 38);
      ctx.fillText("Different TV. Rs 37,000 is not a price match.", X(70), X(top + 278));
      ctx.fillStyle = "#8fa39a";
      ctx.font = font(500, 26);
      ctx.fillText("Two honest ways to keep the sale are ready.", X(70), X(top + 328));
    }

    // Switching on: black glass with a bright line that opens into the picture.
    if (on < 1) {
      const band = Math.max(2, h * Math.pow(on, 1.6));
      const top = (h - band) / 2;
      ctx.fillStyle = "#050807";
      ctx.fillRect(0, 0, w, top);
      ctx.fillRect(0, top + band, w, h - top - band);
      if (on < 0.35) {
        const line = ctx.createLinearGradient(0, 0, w, 0);
        line.addColorStop(0, "rgba(255,255,255,0)");
        line.addColorStop(0.5, `rgba(255,255,255,${0.9 - on * 2})`);
        line.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = line;
        ctx.fillRect(0, h / 2 - X(3), w, X(6));
      }
    }

    return verdict;
  };
}
