/**
 * Dynamically generate Cinnamon, GTK 3/4, and Metacity thumbnail.png images
 * from a variant's effective Sass color & geometry tokens using @resvg/resvg-js.
 */

import { Resvg } from "@resvg/resvg-js";

function parseSvgColor(cssColor, fallback = "#000000") {
  const raw = (cssColor || fallback).trim();
  const rgbaMatch = raw.match(
    /^rgba\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)\s*\)$/i
  );
  if (rgbaMatch) {
    return {
      color: `rgb(${rgbaMatch[1]}, ${rgbaMatch[2]}, ${rgbaMatch[3]})`,
      opacity: Number(rgbaMatch[4]),
    };
  }
  return { color: raw, opacity: 1 };
}

function fillAttr(cssColor, fallback) {
  const { color, opacity } = parseSvgColor(cssColor, fallback);
  return opacity < 1 ? `fill="${color}" fill-opacity="${opacity}"` : `fill="${color}"`;
}

function strokeAttr(cssColor, fallback) {
  const { color, opacity } = parseSvgColor(cssColor, fallback);
  return opacity < 1 ? `stroke="${color}" stroke-opacity="${opacity}"` : `stroke="${color}"`;
}

function parsePx(val, fallback) {
  const n = parseFloat(val);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function renderSvgToPng(svg) {
  const resvg = new Resvg(svg, {
    font: {
      loadSystemFonts: true,
      defaultFontFamily: "DejaVu Sans",
    },
  });
  return resvg.render().asPng();
}

/**
 * Cinnamon Desktop thumbnail (240x90 RGBA):
 * Bottom panel + floating calendar popup matching the variant's tokens.
 */
export function renderCinnamonThumbnail(tokens) {
  const radiusLg = clamp(Math.round(parsePx(tokens["border-radius-lg"], 12) * 0.55), 4, 9);
  const radiusSm = clamp(Math.round(parsePx(tokens["border-radius"], 6) * 0.45), 1, 4);

  const gridRects = [];
  const startX = 180;
  const startY = 26;
  const colStep = 7.5;
  const rowStep = 6.8;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 7; col++) {
      const cx = startX + col * colStep;
      const cy = startY + row * rowStep;
      if (row === 2 && col === 2) {
        gridRects.push(
          `<circle cx="${cx}" cy="${cy}" r="4.2" ${fillAttr(tokens["accent"])}/>`,
          `<rect x="${cx - 2}" y="${cy - 1}" width="4" height="2" rx="1" ${fillAttr(tokens["on-accent"])}/>`
        );
      } else {
        const muted = row === 0 && col < 3 ? tokens["fg-disabled"] : tokens["fg-secondary"];
        gridRects.push(
          `<rect x="${cx - 1.7}" y="${cy - 1.1}" width="3.4" height="2.2" rx="0.9" ${fillAttr(muted)}/>`
        );
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="90" viewBox="0 0 240 90">
  <!-- Subtle shadow under calendar popup -->
  <rect x="172" y="6" width="64" height="68" rx="${radiusLg}" fill="#000000" fill-opacity="0.22"/>

  <!-- Calendar popup card -->
  <rect x="171" y="4" width="64" height="68" rx="${radiusLg}" ${fillAttr(tokens["bg"])} ${strokeAttr(tokens["border-color"])} stroke-width="1"/>

  <!-- Calendar header -->
  <rect x="181" y="10" width="44" height="3.2" rx="1.6" ${fillAttr(tokens["fg"])}/>
  <rect x="187" y="16.5" width="32" height="2.2" rx="1.1" ${fillAttr(tokens["fg-secondary"])}/>

  <!-- Calendar day grid -->
  ${gridRects.join("\n  ")}

  <!-- Calendar footer divider & label -->
  <line x1="177" y1="61.5" x2="229" y2="61.5" ${strokeAttr(tokens["border-color"])} stroke-width="0.8"/>
  <rect x="179" y="65" width="38" height="2.4" rx="1.2" ${fillAttr(tokens["fg-secondary"])}/>

  <!-- Bottom panel -->
  <rect x="0" y="76" width="240" height="14" ${fillAttr(tokens["panel-bg"], tokens["bg-dark"])}/>
  <line x1="0" y1="76.5" x2="240" y2="76.5" ${strokeAttr(tokens["border-color"])} stroke-width="0.8"/>

  <!-- Panel left: Menu + launcher icons + active window indicator -->
  <rect x="5" y="80.5" width="5" height="5" rx="1" ${fillAttr(tokens["fg"])}/>
  <text x="13" y="83.3" font-family="DejaVu Sans, Ubuntu, Liberation Sans, Noto Sans, sans-serif" font-style="normal" font-size="6.5" font-weight="600" dominant-baseline="central" ${fillAttr(tokens["fg"])}>Menu</text>
  <rect x="35" y="79.5" width="7" height="7" rx="${radiusSm}" ${fillAttr(tokens["fg-disabled"])}/>
  <rect x="45" y="79.5" width="7" height="7" rx="${radiusSm}" ${fillAttr(tokens["fg-secondary"])}/>
  <rect x="55" y="79.5" width="7" height="7" rx="${radiusSm}" ${fillAttr(tokens["fg-secondary"])}/>
  <rect x="44" y="88.5" width="9" height="1.5" rx="0.75" ${fillAttr(tokens["accent"])}/>

  <!-- Panel right: workspaces, tray icons, active clock pill -->
  <rect x="142" y="81.5" width="3" height="3" rx="0.8" ${fillAttr(tokens["fg-disabled"])}/>
  <rect x="148" y="81.5" width="3" height="3" rx="0.8" ${fillAttr(tokens["fg-secondary"])}/>
  <rect x="154" y="81.5" width="3" height="3" rx="0.8" ${fillAttr(tokens["fg-disabled"])}/>
  <circle cx="167" cy="83" r="2.2" ${fillAttr(tokens["fg-secondary"])}/>
  <circle cx="174.5" cy="83" r="2.2" ${fillAttr(tokens["fg-secondary"])}/>
  <circle cx="182" cy="83" r="2.2" ${fillAttr(tokens["fg-secondary"])}/>

  <!-- Active clock pill -->
  <rect x="189" y="76.5" width="43" height="13.5" ${fillAttr(tokens["accent"])}/>
  <rect x="195" y="81.6" width="31" height="2.8" rx="1.4" ${fillAttr(tokens["on-accent"])}/>

  <!-- Far right icon -->
  <circle cx="236" cy="83" r="1.8" ${fillAttr(tokens["fg-secondary"])}/>
</svg>`;

  return renderSvgToPng(svg);
}

/**
 * GTK 3 & GTK 4 thumbnail (120x36 RGBA):
 * Rounded button + checked checkbox + selected radio button.
 */
export function renderGtkThumbnail(tokens) {
  const radius = clamp(Math.round(parsePx(tokens["border-radius"], 6)), 2, 10);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="36" viewBox="0 0 120 36">
  <!-- Background -->
  <rect x="0" y="0" width="120" height="36" ${fillAttr(tokens["bg"])}/>

  <!-- Button -->
  <rect x="6" y="6" width="60" height="24" rx="${radius}" ${fillAttr(tokens["bg-elevated"])} ${strokeAttr(tokens["border-color"])} stroke-width="1"/>
  <text x="36" y="18.5" font-family="DejaVu Sans, Ubuntu, Liberation Sans, Noto Sans, sans-serif" font-style="normal" font-size="11" font-weight="400" text-anchor="middle" dominant-baseline="central" ${fillAttr(tokens["fg"])}>Button</text>

  <!-- Checked checkbox -->
  <circle cx="82" cy="18" r="10" ${fillAttr(tokens["accent"])}/>
  <path d="M 77.2 18.2 L 80.5 21.5 L 87 14.8" fill="none" ${strokeAttr(tokens["on-accent"])} stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>

  <!-- Selected radio button -->
  <circle cx="106" cy="18" r="10" ${fillAttr(tokens["accent"])}/>
  <circle cx="106" cy="18" r="3.6" ${fillAttr(tokens["on-accent"])}/>
</svg>`;

  return renderSvgToPng(svg);
}

/**
 * Metacity window border thumbnail (100x32 RGBA):
 * Rounded top-right window titlebar corner with minimize, maximize, and close buttons.
 */
export function renderMetacityThumbnail(tokens) {
  const radiusLg = clamp(Math.round(parsePx(tokens["border-radius-lg"], 12)), 4, 12);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="32" viewBox="0 0 100 32">
  <!-- Outer shadow behind window corner -->
  <rect x="-12" y="2" width="110" height="42" rx="${radiusLg}" fill="#000000" fill-opacity="0.25"/>

  <!-- Window titlebar frame -->
  <rect x="-12" y="3" width="108" height="40" rx="${radiusLg}" ${fillAttr(tokens["bg-dark"])} ${strokeAttr(tokens["border-outer"])} stroke-width="1.2"/>

  <!-- Subtle top highlight -->
  <rect x="-11" y="4.2" width="105.8" height="38" rx="${Math.max(2, radiusLg - 1)}" fill="none" ${strokeAttr(tokens["border-color"])} stroke-width="0.8"/>

  <!-- Window control buttons (minimize, maximize, close) -->
  <circle cx="25" cy="18" r="6.8" ${fillAttr(tokens["wm-minimize"])}/>
  <circle cx="50" cy="18" r="6.8" ${fillAttr(tokens["wm-maximize"])}/>
  <circle cx="75" cy="18" r="6.8" ${fillAttr(tokens["wm-close"])}/>
</svg>`;

  return renderSvgToPng(svg);
}
