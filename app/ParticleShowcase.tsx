"use client";

import { ChangeEvent, PointerEvent, useEffect, useRef, useState } from "react";

const scenes = [
  { name: "Your Life", description: "Every chapter, connected by the moments in between.", colors: ["#ffd08a", "#ff806e"] },
  { name: "Ask Your Memories", description: "Imagine finding a moment with just a few words.", colors: ["#a6f8ff", "#42a9ff"] },
  { name: "Memory Cinema", description: "A little glimpse of your stories in motion.", colors: ["#ff806e", "#ffcf70"] },
  { name: "Time Machine", description: "A way back to the moments you want to revisit.", colors: ["#d9a5ff", "#6dbfff"] },
  { name: "Memory Circles", description: "The people and moments that bring us together.", colors: ["#ff99d1", "#ffc9a9"] },
  { name: "Life Stories", description: "All the little pieces, becoming something bigger.", colors: ["#ffe195", "#91eee3"] },
] as const;

const width = 600;
const height = 360;
const sceneParticleCount = 3000;
const imageParticleCount = 8000;

type Target = { x: number; y: number; color: string };
type Particle = Target & { homeX: number; homeY: number; vx: number; vy: number; size: number };
type Picture = { kind: "scene"; index: number } | { kind: "sample" } | { kind: "photo"; image: HTMLImageElement };

function drawScene(ctx: CanvasRenderingContext2D, index: number) {
  const [first, second] = scenes[index].colors;
  const gradient = ctx.createLinearGradient(90, 40, 510, 320);
  gradient.addColorStop(0, first);
  gradient.addColorStop(1, second);
  ctx.strokeStyle = gradient;
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();

  if (index === 0) {
    ctx.arc(300, 82, 37, 0, Math.PI * 2);
    ctx.moveTo(165, 286);
    ctx.bezierCurveTo(175, 226, 290, 234, 278, 181);
    ctx.bezierCurveTo(271, 147, 332, 146, 350, 127);
    ctx.moveTo(437, 286);
    ctx.bezierCurveTo(423, 230, 339, 218, 350, 181);
    ctx.moveTo(94, 290);
    ctx.lineTo(506, 290);
  } else if (index === 1) {
    ctx.roundRect(138, 72, 324, 196, 48);
    ctx.moveTo(237, 268);
    ctx.lineTo(208, 313);
    ctx.lineTo(285, 268);
    ctx.moveTo(233, 170);
    ctx.arc(228, 170, 5, 0, Math.PI * 2);
    ctx.moveTo(305, 170);
    ctx.arc(300, 170, 5, 0, Math.PI * 2);
    ctx.moveTo(377, 170);
    ctx.arc(372, 170, 5, 0, Math.PI * 2);
  } else if (index === 2) {
    ctx.roundRect(125, 64, 350, 232, 15);
    ctx.moveTo(125, 111); ctx.lineTo(475, 111);
    ctx.moveTo(125, 249); ctx.lineTo(475, 249);
    for (let x = 160; x <= 440; x += 56) {
      ctx.moveTo(x, 65); ctx.lineTo(x, 110);
      ctx.moveTo(x, 250); ctx.lineTo(x, 295);
    }
    ctx.moveTo(275, 138); ctx.lineTo(345, 180); ctx.lineTo(275, 222); ctx.closePath();
  } else if (index === 3) {
    ctx.arc(300, 180, 118, 0, Math.PI * 2);
    ctx.moveTo(300, 98); ctx.lineTo(300, 181); ctx.lineTo(365, 215);
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      ctx.moveTo(300 + Math.cos(angle) * 96, 180 + Math.sin(angle) * 96);
      ctx.lineTo(300 + Math.cos(angle) * 108, 180 + Math.sin(angle) * 108);
    }
  } else if (index === 4) {
    ctx.arc(250, 180, 105, 0, Math.PI * 2);
    ctx.moveTo(455, 180);
    ctx.arc(350, 180, 105, 0, Math.PI * 2);
  } else {
    ctx.moveTo(300, 109);
    ctx.bezierCurveTo(247, 70, 190, 75, 135, 95);
    ctx.lineTo(135, 260);
    ctx.bezierCurveTo(200, 237, 253, 240, 300, 279);
    ctx.bezierCurveTo(347, 240, 400, 237, 465, 260);
    ctx.lineTo(465, 95);
    ctx.bezierCurveTo(410, 75, 353, 70, 300, 109);
    ctx.lineTo(300, 279);
    ctx.moveTo(163, 135); ctx.bezierCurveTo(205, 124, 245, 128, 274, 145);
    ctx.moveTo(326, 145); ctx.bezierCurveTo(355, 128, 395, 124, 437, 135);
  }
  ctx.stroke();
}

function drawSample(ctx: CanvasRenderingContext2D) {
  const sky = ctx.createLinearGradient(0, 40, 0, 320);
  sky.addColorStop(0, "#593e83");
  sky.addColorStop(0.52, "#f18e78");
  sky.addColorStop(1, "#403f75");
  ctx.fillStyle = sky;
  ctx.fillRect(85, 40, 430, 280);
  ctx.fillStyle = "#ffdb9a";
  ctx.beginPath(); ctx.arc(300, 160, 49, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#6b527d";
  ctx.fillRect(85, 195, 430, 125);
  ctx.strokeStyle = "#e9ab9d";
  ctx.lineWidth = 3;
  for (let y = 213; y < 300; y += 14) {
    ctx.beginPath(); ctx.moveTo(250 - (y - 200) * 0.5, y); ctx.lineTo(350 + (y - 200) * 0.5, y); ctx.stroke();
  }
  ctx.fillStyle = "#302e50";
  ctx.fillRect(85, 285, 430, 35);
  for (const x of [269, 318]) {
    ctx.beginPath(); ctx.arc(x, 241, 11, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 9, 254); ctx.lineTo(x + 9, 254); ctx.lineTo(x + 14, 293); ctx.lineTo(x - 14, 293); ctx.closePath(); ctx.fill();
  }
}

function drawPicture(ctx: CanvasRenderingContext2D, picture: Picture) {
  if (picture.kind === "scene") {
    drawScene(ctx, picture.index);
  } else if (picture.kind === "sample") {
    drawSample(ctx);
  } else {
    const scale = Math.min(430 / picture.image.naturalWidth, 280 / picture.image.naturalHeight);
    const imageWidth = picture.image.naturalWidth * scale;
    const imageHeight = picture.image.naturalHeight * scale;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(picture.image, (width - imageWidth) / 2, (height - imageHeight) / 2, imageWidth, imageHeight);
  }
}

function createTargets(picture: Picture): Target[] {
  const source = document.createElement("canvas");
  source.width = width;
  source.height = height;
  const ctx = source.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Your browser could not create the particle preview.");

  drawPicture(ctx, picture);

  const pixels = ctx.getImageData(0, 0, width, height).data;
  const candidates: Target[] = [];
  const step = 2;
  const particleCount = picture.kind === "scene" ? sceneParticleCount : imageParticleCount;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const offset = (y * width + x) * 4;
      if (pixels[offset + 3] < 80) continue;
      const r = pixels[offset];
      const g = pixels[offset + 1];
      const b = pixels[offset + 2];
      candidates.push({ x, y, color: `rgb(${r},${g},${b})` });
    }
  }
  if (!candidates.length) throw new Error("This image has no visible pixels. Try a different image.");
  return Array.from({ length: particleCount }, (_, i) => candidates[Math.floor(i * candidates.length / particleCount)]);
}

export default function ParticleShowcase() {
  const [picture, setPicture] = useState<Picture>({ kind: "scene", index: 0 });
  const [chosen, setChosen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [error, setError] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const uploadVersion = useRef(0);

  useEffect(() => () => { uploadVersion.current++; }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (chosen || reducedMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      setPicture((current) => current.kind === "scene" ? { kind: "scene", index: (current.index + 1) % scenes.length } : current);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [chosen, reducedMotion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) {
      setError("Your browser could not display the particle preview.");
      return;
    }
    const imageLayer = document.createElement("canvas");
    const imageContext = imageLayer.getContext("2d");
    if (!imageContext) {
      setError("Your browser could not display the particle preview.");
      return;
    }
    let targets: Target[];
    try {
      targets = createTargets(picture);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create the particle preview.");
      return;
    }
    const still = reducedMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const particles: Particle[] = targets.map((target) => ({
      ...target,
      homeX: target.x,
      homeY: target.y,
      x: still ? target.x : target.x + (Math.random() - 0.5) * 190,
      y: still ? target.y : target.y + (Math.random() - 0.5) * 150,
      vx: 0,
      vy: 0,
      size: picture.kind === "scene" ? 0.9 + Math.random() * 1.25 : 1.8 + Math.random() * 1.2,
    }));
    const stars = Array.from({ length: 300 }, () => ({
      x: Math.random() * width, y: Math.random() * height, size: Math.random() * 1.2 + 0.25, alpha: Math.random() * 0.55 + 0.12,
    }));
    let frame = 0;
    let imageOpacity = still ? 1 : 0;
    let interactionStrength = 0;
    let lastPointer: { x: number; y: number } | null = null;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const pixelWidth = Math.max(1, Math.round(rect.width * ratio));
      const pixelHeight = Math.max(1, Math.round(rect.height * ratio));
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight || imageLayer.width !== pixelWidth || imageLayer.height !== pixelHeight) {
        canvas.width = imageLayer.width = pixelWidth;
        canvas.height = imageLayer.height = pixelHeight;
        ctx.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
        imageContext.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
      }
      if (still) render();
    };
    const render = () => {
      ctx.clearRect(0, 0, width, height);
      for (const star of stars) {
        ctx.fillStyle = `rgba(224, 192, 255, ${star.alpha})`;
        ctx.fillRect(star.x, star.y, star.size, star.size);
      }
      if (picture.kind !== "scene") {
        imageOpacity = Math.min(1, imageOpacity + 0.012);
        if (pointer.current && !still) {
          lastPointer = pointer.current;
          interactionStrength = 1;
        } else {
          interactionStrength = interactionStrength < 0.01 ? 0 : interactionStrength * 0.94;
        }
        imageContext.clearRect(0, 0, width, height);
        imageContext.globalCompositeOperation = "source-over";
        drawPicture(imageContext, picture);
        if (lastPointer && interactionStrength > 0) {
          const { x, y } = lastPointer;
          const mask = imageContext.createRadialGradient(x, y, 20, x, y, 90);
          mask.addColorStop(0, `rgba(0,0,0,${interactionStrength})`);
          mask.addColorStop(1, "rgba(0,0,0,0)");
          imageContext.globalCompositeOperation = "destination-out";
          imageContext.fillStyle = mask;
          imageContext.fillRect(x - 90, y - 90, 180, 180);
          imageContext.globalCompositeOperation = "source-over";
        }
        ctx.save();
        ctx.globalAlpha = imageOpacity;
        ctx.drawImage(imageLayer, 0, 0, width, height);
        ctx.restore();
      }
      for (const particle of particles) {
        if (!still) {
          particle.vx += (particle.homeX - particle.x) * 0.025;
          particle.vy += (particle.homeY - particle.y) * 0.025;
          if (pointer.current) {
            const dx = particle.x - pointer.current.x;
            const dy = particle.y - pointer.current.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            if (distance < 65) {
              const force = (65 - distance) / 65 * 2.2;
              particle.vx += (dx / (distance || 1)) * force;
              particle.vy += (dy / (distance || 1)) * force;
            }
          }
          particle.vx *= 0.85;
          particle.vy *= 0.85;
          particle.x += particle.vx;
          particle.y += particle.vy;
        }
        if (picture.kind === "scene" || (!still && (imageOpacity < 1 || interactionStrength > 0))) {
          ctx.globalAlpha = picture.kind === "scene" ? 1 : Math.max(1 - imageOpacity, interactionStrength);
          ctx.fillStyle = particle.color;
          ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
        }
      }
      ctx.globalAlpha = 1;
      if (!still) frame = requestAnimationFrame(render);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    window.addEventListener("resize", resize);
    resize();
    if (!still) render();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(frame);
    };
  }, [picture, reducedMotion]);

  const selectScene = (index: number) => {
    uploadVersion.current++;
    setError("");
    setChosen(true);
    setPicture({ kind: "scene", index });
  };

  const selectSample = () => {
    uploadVersion.current++;
    setError("");
    setChosen(true);
    setPicture({ kind: "sample" });
  };

  const uploadPhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const version = ++uploadVersion.current;
    setChosen(true);
    if (!file.type.startsWith("image/") || file.size > 25 * 1024 * 1024) {
      setError("Choose an image smaller than 25 MB.");
      return;
    }
    setError("");
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (version === uploadVersion.current) setPicture({ kind: "photo", image });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      if (version === uploadVersion.current) setError("That image could not be opened. Try another image.");
    };
    image.src = url;
  };

  const movePointer = (event: PointerEvent<HTMLCanvasElement>) => {
    if (reducedMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    pointer.current = { x: (event.clientX - rect.left) / rect.width * width, y: (event.clientY - rect.top) / rect.height * height };
  };
  const label = picture.kind === "scene" ? scenes[picture.index].name : picture.kind === "sample" ? "Sample sunset memory" : "Your photo";
  const description = picture.kind === "scene" ? scenes[picture.index].description : picture.kind === "sample" ? "A little sunset, made of light." : "A moment, made of light. Your photo stays on this device.";

  return (
    <section className="showcase" aria-label="Living memory interactive preview">
      <div className="showcase-hero">
        <div className="showcase-copy">
          <p className="eyebrow"><span className="eyebrow-star">✳</span> A LITTLE UNIVERSE OF YOU</p>
          <h1>Some moments<br /><span>never leave us.</span></h1>
          <p className="showcase-description">{description}</p>
          <p className="showcase-note">An interactive glimpse of what memories could become.</p>
        </div>
        <div className="particle-stage">
          <canvas
            ref={canvasRef}
            width={width}
            height={height}
            role="img"
            aria-label={`${label}, rendered as particles`}
            onPointerMove={movePointer}
            onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); movePointer(event); }}
            onPointerUp={() => { pointer.current = null; }}
            onPointerCancel={() => { pointer.current = null; }}
            onPointerLeave={() => { pointer.current = null; }}
          />
          <span className="particle-caption">{reducedMotion ? "STILL PREVIEW · REDUCED MOTION" : "MOVE THROUGH THE MEMORY ✳"}</span>
        </div>
      </div>
      <div className="scene-controls" role="group" aria-label="Choose a particle scene">
        {scenes.map((scene, index) => (
          <button key={scene.name} type="button" className={`scene-button ${picture.kind === "scene" && picture.index === index ? "active" : ""}`} aria-pressed={picture.kind === "scene" && picture.index === index} onClick={() => selectScene(index)}>{scene.name}</button>
        ))}
      </div>
      <div className="preview-actions">
        <div><span className="preview-star">✳</span><span><strong>See your own moment in a new light.</strong><small>Photos are previewed locally, never uploaded or saved.</small></span></div>
        <div className="preview-buttons">
          <button className="preview-button" type="button" onClick={selectSample}>Try a sample memory <span>↗</span></button>
          <button className="preview-button preview-button-primary" type="button" onClick={() => fileRef.current?.click()}>Upload a photo <span>＋</span></button>
          <input ref={fileRef} type="file" accept="image/*" onChange={uploadPhoto} hidden />
        </div>
      </div>
      {error && <p className="preview-error" role="alert">{error}</p>}
    </section>
  );
}
