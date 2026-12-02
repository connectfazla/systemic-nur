"use client";
import type { WebGLRenderer, BoxGeometry, MeshStandardMaterial } from "three";
import { useEffect, useRef } from "react";
import { Rosette } from "./brand";

// Paint the folded-paper rosette only on entry or input.
export default function Folio() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const container = host;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let removed = false,
      visible = false,
      loading = false,
      dispose: (() => void) | null = null,
      paint: (() => void) | null = null;
    async function mount() {
      if (removed || !visible || preference.matches || loading || dispose)
        return;
      loading = true;
      let partialRenderer: WebGLRenderer | undefined;
      let partialGeometry: BoxGeometry | undefined;
      let partialMaterial: MeshStandardMaterial | undefined;
      let frame = 0;
      try {
        const THREE = await import("three");
        if (removed || !visible || preference.matches) return;
        const renderer = (partialRenderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: true,
          powerPreference: "low-power",
        }));
        renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
        camera.position.set(0, 0, 5.9);
        const group = new THREE.Group();
        scene.add(group);
        const geometry = (partialGeometry = new THREE.BoxGeometry(
          0.062,
          0.83,
          0.34,
        ));
        const material = (partialMaterial = new THREE.MeshStandardMaterial({
          color: 0xff6b35,
          roughness: 0.67,
        }));
        for (let i = 0; i < 28; i++) {
          const a = (i * 2 * Math.PI) / 28;
          const blade = new THREE.Mesh(geometry, material);
          blade.position.set(
            -Math.sin(a) * 0.82,
            Math.cos(a) * 0.82,
            0.07 * Math.sin(a * 2),
          );
          blade.rotation.set(0, 0.32, a);
          group.add(blade);
        }
        scene.add(new THREE.AmbientLight(0xffffff, 1.7));
        const key = new THREE.DirectionalLight(0xffece4, 3.3);
        key.position.set(-2, 3, 4);
        scene.add(key);
        let angle = -0.48,
          goal = -0.2;
        const render = () => {
          cancelAnimationFrame(frame);
          if (!visible || document.hidden || removed) return;
          angle += (goal - angle) * 0.1;
          group.rotation.set(0.38, angle, -0.18);
          renderer.render(scene, camera);
          if (Math.abs(goal - angle) > 0.002)
            frame = requestAnimationFrame(render);
        };
        const size = () => {
          const w = container.clientWidth,
            h = container.clientHeight;
          if (!w || !h) return;
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          render();
        };
        const hover = (e: PointerEvent) => {
          const box = container.getBoundingClientRect();
          goal = -0.25 + (0.48 * (e.clientX - box.left)) / box.width;
          render();
        };
        const leave = () => {
          goal = -0.2;
          render();
        };
        container.append(renderer.domElement);
        container.dataset.ready = "true";
        paint = render;
        container.addEventListener("pointermove", hover);
        container.addEventListener("pointerleave", leave);
        const resize = new ResizeObserver(size);
        resize.observe(container);
        size();
        dispose = () => {
          cancelAnimationFrame(frame);
          resize.disconnect();
          container.removeEventListener("pointermove", hover);
          container.removeEventListener("pointerleave", leave);
          geometry.dispose();
          material.dispose();
          renderer.dispose();
          renderer.forceContextLoss();
          renderer.domElement.remove();
          delete container.dataset.ready;
          paint = null;
          dispose = null;
        };
      } catch {
        partialRenderer?.dispose();
        partialRenderer?.domElement.remove();
        partialGeometry?.dispose();
        partialMaterial?.dispose();
        delete container.dataset.ready;
      } finally {
        loading = false;
      }
    }
    const preferenceChange = () => {
      if (preference.matches) dispose?.();
      else mount();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) {
        mount();
        paint?.();
      }
    });
    observer.observe(container);
    preference.addEventListener("change", preferenceChange);
    return () => {
      removed = true;
      observer.disconnect();
      preference.removeEventListener("change", preferenceChange);
      dispose?.();
    };
  }, []);
  return (
    <div ref={ref} className="folio" aria-hidden="true">
      <Rosette />
    </div>
  );
}
