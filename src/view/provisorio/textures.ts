import * as THREE from "three";
import { seeded, type Ground, type Village } from "../../content/vila";

import { canvasTexture, MARGIN, sizeOf } from "../canvas";

export { canvasTexture, MARGIN };
const PX = 16;


const PALETTE: Record<Ground, { base: string; specks: string[] }> = {
  grass: { base: "#6cbb3c", specks: ["#7fcc45", "#5aa832", "#8fd650"] },
  road: { base: "#e3bd7a", specks: ["#d2a864", "#efd094", "#c99d5c"] },
  plaza: { base: "#d9bf8c", specks: ["#c8ab76", "#e9d3a4"] },
  water: { base: "#2f8fdb", specks: ["#2a82cc", "#3a9be4"] },
  bridge: { base: "#2f8fdb", specks: ["#2a82cc"] },
  clearing: { base: "#b9a05e", specks: ["#a78d4e", "#cdb674", "#8fae45"] },
  field: { base: "#8a6236", specks: ["#7a5530", "#9c7442"] },
  sand: { base: "#e8d08c", specks: ["#d8bc74", "#f4e0a8"] },
  stone: { base: "#a8a4b0", specks: ["#94909c", "#bcb8c4"] },
  snow: { base: "#eef4fc", specks: ["#d4e2f4"] },
  ice: { base: "#a8dcf4", specks: ["#d0f0fc"] },
  mud: { base: "#7a6a44", specks: ["#665838"] },
  rock: { base: "#9a8a7c", specks: ["#84766a"] },
  dune: { base: "#f0cc80", specks: ["#e0b868"] },
  carpet: { base: "#b83848", specks: ["#a02c3c"] },
};

export function groundTexture(village: Village): THREE.CanvasTexture {
  const MAP_SIZE = sizeOf(village);
  const cells = MAP_SIZE + MARGIN * 2;
  const random = seeded(11);

  const kindAt = (i: number, j: number): Ground => {
    if (i >= 0 && j >= 0 && i < MAP_SIZE && j < MAP_SIZE) return village.ground[j * MAP_SIZE + i]!;
    return "grass";
  };

  return canvasTexture(cells * PX, cells * PX, (ctx) => {
    for (let row = 0; row < cells; row++) {
      for (let col = 0; col < cells; col++) {
        const kind = kindAt(col - MARGIN, row - MARGIN);
        const { base, specks } = PALETTE[kind];
        const x = col * PX;
        const y = row * PX;
        ctx.fillStyle = base;
        ctx.fillRect(x, y, PX, PX);
        for (let n = 0; n < 14; n++) {
          ctx.fillStyle = specks[Math.floor(random() * specks.length)]!;
          ctx.fillRect(x + Math.floor(random() * 15), y + Math.floor(random() * 15), 2, 2);
        }
        if (kind === "road" || kind === "plaza") {
          ctx.strokeStyle = kind === "plaza" ? "#a98f66" : "#c6995a";
          ctx.lineWidth = 1;
          const shift = row % 2 ? 4 : 0;
          for (let a = 0; a < 2; a++) {
            for (let b = 0; b < 2; b++) {
              ctx.strokeRect(x + ((a * 8 + shift) % 16) + 0.5, y + b * 8 + 0.5, 7, 7);
            }
          }
        }
        if (kind === "field") {
          // Fileiras de trigo.
          for (let a = 2; a < PX; a += 5) {
            ctx.fillStyle = "#d9b23c";
            ctx.fillRect(x + a, y, 2, PX);
            ctx.fillStyle = "#f5da6b";
            for (let b = 1; b < PX; b += 4) ctx.fillRect(x + a - 1, y + b, 4, 2);
          }
        }
        if (kind === "grass" && random() < 0.16) {
          const fx = x + 2 + Math.floor(random() * 10);
          const fy = y + 2 + Math.floor(random() * 10);
          ctx.fillStyle = random() < 0.7 ? "#ffffff" : "#ffb3d1";
          ctx.fillRect(fx + 1, fy, 1, 3);
          ctx.fillRect(fx, fy + 1, 3, 1);
          ctx.fillStyle = "#ffd23f";
          ctx.fillRect(fx + 1, fy + 1, 1, 1);
        }
      }
    }
  });
}

export function waterTexture(): THREE.CanvasTexture {
  const random = seeded(3);
  const texture = canvasTexture(32, 32, (ctx) => {
    ctx.fillStyle = "#2f8fdb";
    ctx.fillRect(0, 0, 32, 32);
    for (let n = 0; n < 16; n++) {
      ctx.fillStyle = n % 3 ? "#57b4ee" : "#c4ecff";
      ctx.fillRect(Math.floor(random() * 26), Math.floor(random() * 31), 2 + Math.floor(random() * 5), 1);
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Textura de telhas, branca para ser tingida pela cor do material. */
export function roofTexture(): THREE.CanvasTexture {
  const texture = canvasTexture(16, 16, (ctx) => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = "#8d8d8d";
    for (let row = 0; row < 4; row++) {
      ctx.fillRect(0, row * 4 + 3, 16, 1);
      for (let col = 0; col < 3; col++) ctx.fillRect((col * 6 + (row % 2) * 3) % 16, row * 4, 1, 3);
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}
