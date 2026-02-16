#!/usr/bin/env node
/**
 * Generate favicon.ico and SVG versions
 */

import pngToIco from 'png-to-ico';
import { readFile, writeFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const BRAND_DIR = join(ROOT, 'frontend/public/brand');

async function generateIco() {
  console.log('🔧 Generating favicon.ico...');

  // Read the favicon PNGs
  const pngs = await Promise.all([
    readFile(join(BRAND_DIR, 'favicon/favicon-16x16.png')),
    readFile(join(BRAND_DIR, 'favicon/favicon-32x32.png')),
    readFile(join(BRAND_DIR, 'favicon/favicon-48x48.png')),
  ]);

  // Convert to ICO
  const ico = await pngToIco(pngs);
  await writeFile(join(BRAND_DIR, 'favicon/favicon.ico'), ico);
  console.log('   ✅ favicon/favicon.ico');

  // Also copy to root of public for standard favicon location
  await writeFile(join(ROOT, 'frontend/public/favicon.ico'), ico);
  console.log('   ✅ public/favicon.ico');
}

async function generateSVGs() {
  console.log('\n🎨 Creating SVG versions...');

  // SVG for the shield icon
  // Colors extracted from the logo:
  // - White outline/keyhole: #ffffff
  // - Red fill/cross: #dc2626 (Swiss red)
  // - Dark background: #1a1a1e

  const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120" fill="none">
  <defs>
    <linearGradient id="shieldGradient" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#1a1a1e"/>
      <stop offset="50%" stop-color="#1a1a1e"/>
      <stop offset="50%" stop-color="#dc2626"/>
      <stop offset="100%" stop-color="#dc2626"/>
    </linearGradient>
  </defs>

  <!-- Shield with RED outline per brand reference -->
  <path d="M50 5 L95 20 L95 60 Q95 95 50 115 Q5 95 5 60 L5 20 Z"
        fill="url(#shieldGradient)"
        stroke="#dc2626"
        stroke-width="3"/>

  <!-- Keyhole on left side -->
  <circle cx="35" cy="50" r="12" fill="#ffffff"/>
  <path d="M30 55 L30 80 L40 80 L40 55 Z" fill="#ffffff"/>

  <!-- Swiss cross on right side -->
  <rect x="60" y="40" width="20" height="8" fill="#ffffff"/>
  <rect x="66" y="34" width="8" height="20" fill="#ffffff"/>
</svg>`;

  await writeFile(join(BRAND_DIR, 'icons/vaultbrix-icon.svg'), iconSvg);
  console.log('   ✅ icons/vaultbrix-icon.svg');

  // SVG for full logo with text
  const fullLogoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 80" fill="none">
  <defs>
    <linearGradient id="shieldGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#1a1a1e"/>
      <stop offset="50%" stop-color="#1a1a1e"/>
      <stop offset="50%" stop-color="#dc2626"/>
      <stop offset="100%" stop-color="#dc2626"/>
    </linearGradient>
  </defs>

  <!-- Shield icon (scaled down) - RED outline per brand reference -->
  <g transform="translate(5, 5) scale(0.58)">
    <path d="M50 5 L95 20 L95 60 Q95 95 50 115 Q5 95 5 60 L5 20 Z"
          fill="url(#shieldGrad)"
          stroke="#dc2626"
          stroke-width="3"/>
    <circle cx="35" cy="50" r="12" fill="#ffffff"/>
    <path d="M30 55 L30 80 L40 80 L40 55 Z" fill="#ffffff"/>
    <rect x="60" y="40" width="20" height="8" fill="#ffffff"/>
    <rect x="66" y="34" width="8" height="20" fill="#ffffff"/>
  </g>

  <!-- VaultBrix text -->
  <text x="80" y="45" font-family="system-ui, -apple-system, sans-serif" font-size="32" font-weight="600">
    <tspan fill="#ffffff">Vault</tspan><tspan fill="#dc2626">Brix</tspan>
  </text>

  <!-- Tagline -->
  <text x="80" y="65" font-family="system-ui, -apple-system, sans-serif" font-size="10" font-weight="500" letter-spacing="2" fill="#9ca3af">
    SWISS DATA SOVEREIGNTY
  </text>
</svg>`;

  await writeFile(join(BRAND_DIR, 'logo/vaultbrix-logo.svg'), fullLogoSvg);
  console.log('   ✅ logo/vaultbrix-logo.svg');

  // Dark variant (for light backgrounds) - same icon design, dark text for "Vault"
  const fullLogoDarkSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 80" fill="none">
  <defs>
    <linearGradient id="shieldGradDark" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#1a1a1e"/>
      <stop offset="50%" stop-color="#1a1a1e"/>
      <stop offset="50%" stop-color="#dc2626"/>
      <stop offset="100%" stop-color="#dc2626"/>
    </linearGradient>
  </defs>

  <!-- Shield icon (scaled down) - RED outline per brand reference -->
  <g transform="translate(5, 5) scale(0.58)">
    <path d="M50 5 L95 20 L95 60 Q95 95 50 115 Q5 95 5 60 L5 20 Z"
          fill="url(#shieldGradDark)"
          stroke="#dc2626"
          stroke-width="3"/>
    <circle cx="35" cy="50" r="12" fill="#ffffff"/>
    <path d="M30 55 L30 80 L40 80 L40 55 Z" fill="#ffffff"/>
    <rect x="60" y="40" width="20" height="8" fill="#ffffff"/>
    <rect x="66" y="34" width="8" height="20" fill="#ffffff"/>
  </g>

  <!-- VaultBrix text - dark "Vault" for light backgrounds -->
  <text x="80" y="45" font-family="system-ui, -apple-system, sans-serif" font-size="32" font-weight="600">
    <tspan fill="#1f2937">Vault</tspan><tspan fill="#dc2626">Brix</tspan>
  </text>

  <!-- Tagline -->
  <text x="80" y="65" font-family="system-ui, -apple-system, sans-serif" font-size="10" font-weight="500" letter-spacing="2" fill="#6b7280">
    SWISS DATA SOVEREIGNTY
  </text>
</svg>`;

  await writeFile(join(BRAND_DIR, 'logo/vaultbrix-logo-dark.svg'), fullLogoDarkSvg);
  console.log('   ✅ logo/vaultbrix-logo-dark.svg (for light backgrounds)');
}

async function main() {
  await generateIco();
  await generateSVGs();
  console.log('\n✨ All done!');
}

main().catch(console.error);
