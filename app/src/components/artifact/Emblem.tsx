"use client";

import { useEffect, useRef } from "react";
import { metal } from "./metal";

const rest = { pitch: -0.16, yaw: 0.31, roll: 0.085 };
const degrees = Math.PI / 180;

export function Emblem() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let renderer = metal(canvas);
    if (!renderer) return;
    let frame = 0;
    let turn = 0;
    let lean = 0;
    let tilt = 0;
    let drag: { x: number; turn: number; pointer: number } | undefined;
    let pitch = rest.pitch;
    let yaw = rest.yaw;

    function draw() {
      const target = rest.yaw + turn * degrees + lean;
      const speed = reduced.matches ? 1 : drag ? 0.38 : 0.12;
      pitch += (rest.pitch + tilt - pitch) * speed;
      yaw += (target - yaw) * speed;
      renderer?.draw(pitch, yaw, rest.roll);
      if (Math.abs(target - yaw) + Math.abs(rest.pitch + tilt - pitch) > 0.0006) {
        frame = requestAnimationFrame(draw);
      } else {
        frame = 0;
      }
    }

    function update() {
      if (!frame) frame = requestAnimationFrame(draw);
    }

    const resize = new ResizeObserver(() => {
      // Thin highlights need supersampling even at 1x. Cap GPU memory on large screens.
      const ratio = Math.min(2, 1800 / Math.max(1, canvas.clientWidth));
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
      drawNow();
    });
    function drawNow() {
      cancelAnimationFrame(frame);
      draw();
    }
    function setTurn(value: number) {
      if (!renderer) return;
      turn = Math.max(-180, Math.min(180, Math.round(value)));
      ref.current?.setAttribute("aria-valuenow", String(turn));
      update();
    }
    function down(event: PointerEvent) {
      if (!renderer || !event.isPrimary || event.button !== 0) return;
      drag = { x: event.clientX, turn, pointer: event.pointerId };
      canvas?.setPointerCapture(event.pointerId);
      resetTilt();
    }
    function move(event: PointerEvent) {
      if (!renderer || !event.isPrimary || !canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (drag?.pointer === event.pointerId) {
        setTurn(drag.turn + (300 * (event.clientX - drag.x)) / rect.width);
      } else if (event.pointerType === "mouse" && !reduced.matches) {
        lean = ((event.clientX - rect.left) / rect.width - 0.5) * 0.56;
        tilt = ((event.clientY - rect.top) / rect.height - 0.5) * 0.48;
        update();
      }
    }
    function resetTilt() {
      lean = tilt = 0;
      update();
    }
    function end() {
      drag = undefined;
      resetTilt();
    }
    function key(event: KeyboardEvent) {
      const angles: Record<string, number> = {
        ArrowLeft: turn - 10,
        ArrowDown: turn - 10,
        ArrowRight: turn + 10,
        ArrowUp: turn + 10,
        Home: -180,
        End: 180,
        Escape: 0,
        Enter: 0,
      };
      if (!Object.hasOwn(angles, event.key)) return;
      event.preventDefault();
      setTurn(angles[event.key]);
    }
    function showFallback() {
      if (!canvas) return;
      delete canvas.dataset.ready;
      canvas.tabIndex = -1;
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", "Automata emblem");
      for (const attr of ["aria-valuenow", "aria-valuemin", "aria-valuemax", "aria-describedby"]) {
        canvas.removeAttribute(attr);
      }
    }
    function lost(event: Event) {
      event.preventDefault();
      cancelAnimationFrame(frame);
      frame = 0;
      renderer = undefined;
      showFallback();
    }
    function activate() {
      if (!renderer || !canvas) return;
      drawNow();
      canvas.setAttribute("role", "slider");
      canvas.setAttribute("aria-label", "Rotate Automata emblem");
      canvas.setAttribute("aria-describedby", "turn-instruction");
      canvas.setAttribute("aria-valuemin", "-180");
      canvas.setAttribute("aria-valuemax", "180");
      canvas.setAttribute("aria-valuenow", String(turn));
      canvas.dataset.ready = "true";
      canvas.tabIndex = 0;
    }
    function restore() {
      if (canvas) renderer = metal(canvas);
      activate();
    }
    const events = new AbortController();
    const options = { signal: events.signal };
    resize.observe(canvas);
    canvas.addEventListener("pointerdown", down, options);
    canvas.addEventListener("pointermove", move, options);
    canvas.addEventListener("pointerleave", resetTilt, options);
    canvas.addEventListener("lostpointercapture", end, options);
    canvas.addEventListener("dblclick", () => setTurn(0), options);
    canvas.addEventListener("keydown", key, options);
    canvas.addEventListener("webglcontextlost", lost, options);
    canvas.addEventListener("webglcontextrestored", restore, options);
    activate();
    return () => {
      events.abort();
      resize.disconnect();
      cancelAnimationFrame(frame);
      renderer?.dispose();
      showFallback();
    };
  }, []);

  return (
    <figure className="artifact" aria-label="Automata emblem, a chrome eye and a hand with a second eye in its palm">
      <canvas ref={ref} role="img" tabIndex={-1} aria-label="Automata emblem" />
      <figcaption id="turn-instruction" className="telemetry">
        Drag to rotate<span className="sr-only"> or use the arrow keys. Press Enter to reset.</span>
      </figcaption>
    </figure>
  );
}
