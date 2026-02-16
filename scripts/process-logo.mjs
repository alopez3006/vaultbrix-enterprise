#!/usr/bin/env node
/**
 * VaultBrix Logo Processing Script
 * Uses Sharp to crop, extract icon, and generate all web/app icon sizes
 */

import sharp from 'sharp';
import { mkdir, writeFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const INPUT = join(ROOT, 'Logo.png');
const OUTPUT_DIR = join(ROOT, 'frontend/public/brand');

// Icon sizes needed for web/app
const FAVICON_SIZES = [16, 32, 48];
const APPLE_SIZES = [57, 60, 72, 76, 114, 120, 144, 152, 180];
const ANDROID_SIZES = [36, 48, 72, 96, 144, 192, 512];
const MS_SIZES = [70, 150, 310];

async function ensureDir(dir) {
  await mkdir(dir, { recursive: true });
}

async function processLogo() {
  console.log('🔧 Processing VaultBrix logo...\n');

  // Get original image metadata
  const image = sharp(INPUT);
  const metadata = await image.metadata();
  console.log(`📐 Original size: ${metadata.width}x${metadata.height}`);

  // Step 1: Trim whitespace (crop to content)
  console.log('\n📦 Step 1: Cropping logo...');
  const trimmed = await sharp(INPUT)
    .trim({ threshold: 10 })
    .toBuffer();

  const trimmedMeta = await sharp(trimmed).metadata();
  console.log(`   Trimmed to: ${trimmedMeta.width}x${trimmedMeta.height}`);

  // Save cropped full logo
  await ensureDir(join(OUTPUT_DIR, 'logo'));

  // Full logo - cropped PNG
  await sharp(trimmed)
    .png()
    .toFile(join(OUTPUT_DIR, 'logo/vaultbrix-logo-full.png'));
  console.log('   ✅ Saved: logo/vaultbrix-logo-full.png');

  // Full logo - with padding for dark backgrounds
  await sharp(trimmed)
    .extend({
      top: 20,
      bottom: 20,
      left: 20,
      right: 20,
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    })
    .png()
    .toFile(join(OUTPUT_DIR, 'logo/vaultbrix-logo-padded.png'));
  console.log('   ✅ Saved: logo/vaultbrix-logo-padded.png');

  // Step 2: Extract icon (shield only - left portion of the logo)
  console.log('\n🛡️  Step 2: Extracting icon...');

  // The shield is approximately the left 20% of the trimmed image
  const iconWidth = Math.round(trimmedMeta.height * 0.85); // Shield is roughly square with some width
  const iconExtract = await sharp(trimmed)
    .extract({
      left: 0,
      top: 0,
      width: iconWidth,
      height: trimmedMeta.height
    })
    .trim({ threshold: 10 })
    .toBuffer();

  const iconMeta = await sharp(iconExtract).metadata();
  console.log(`   Icon extracted: ${iconMeta.width}x${iconMeta.height}`);

  // Save icon master
  await ensureDir(join(OUTPUT_DIR, 'icons'));
  await sharp(iconExtract)
    .png()
    .toFile(join(OUTPUT_DIR, 'icons/icon-master.png'));
  console.log('   ✅ Saved: icons/icon-master.png');

  // Step 3: Generate favicon sizes
  console.log('\n🌐 Step 3: Generating favicons...');
  await ensureDir(join(OUTPUT_DIR, 'favicon'));

  for (const size of FAVICON_SIZES) {
    await sharp(iconExtract)
      .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile(join(OUTPUT_DIR, `favicon/favicon-${size}x${size}.png`));
    console.log(`   ✅ favicon-${size}x${size}.png`);
  }

  // Generate ICO file (using 16, 32, 48 sizes bundled)
  // Note: Sharp doesn't support ICO directly, so we'll create PNGs and provide instructions
  console.log('   ℹ️  ICO file: Use favicon-*.png files with a converter');

  // Step 4: Apple Touch Icons
  console.log('\n🍎 Step 4: Generating Apple icons...');
  for (const size of APPLE_SIZES) {
    await sharp(iconExtract)
      .resize(size, size, { fit: 'contain', background: { r: 26, g: 26, b: 30, alpha: 1 } }) // Dark background
      .png()
      .toFile(join(OUTPUT_DIR, `icons/apple-touch-icon-${size}x${size}.png`));
    console.log(`   ✅ apple-touch-icon-${size}x${size}.png`);
  }

  // Main apple-touch-icon (180x180)
  await sharp(iconExtract)
    .resize(180, 180, { fit: 'contain', background: { r: 26, g: 26, b: 30, alpha: 1 } })
    .png()
    .toFile(join(OUTPUT_DIR, 'icons/apple-touch-icon.png'));
  console.log('   ✅ apple-touch-icon.png (180x180)');

  // Step 5: Android Icons
  console.log('\n🤖 Step 5: Generating Android icons...');
  for (const size of ANDROID_SIZES) {
    await sharp(iconExtract)
      .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile(join(OUTPUT_DIR, `icons/android-chrome-${size}x${size}.png`));
    console.log(`   ✅ android-chrome-${size}x${size}.png`);
  }

  // Step 6: MS Tile Icons
  console.log('\n🪟 Step 6: Generating MS tile icons...');
  for (const size of MS_SIZES) {
    await sharp(iconExtract)
      .resize(size, size, { fit: 'contain', background: { r: 26, g: 26, b: 30, alpha: 1 } })
      .png()
      .toFile(join(OUTPUT_DIR, `icons/mstile-${size}x${size}.png`));
    console.log(`   ✅ mstile-${size}x${size}.png`);
  }

  // Step 7: Create maskable icon (with padding for safe zone)
  console.log('\n📱 Step 7: Generating maskable icon...');
  const maskableSize = 512;
  const iconPadding = Math.round(maskableSize * 0.1); // 10% padding
  await sharp(iconExtract)
    .resize(maskableSize - (iconPadding * 2), maskableSize - (iconPadding * 2), { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .extend({
      top: iconPadding,
      bottom: iconPadding,
      left: iconPadding,
      right: iconPadding,
      background: { r: 26, g: 26, b: 30, alpha: 1 }
    })
    .png()
    .toFile(join(OUTPUT_DIR, 'icons/maskable-icon-512x512.png'));
  console.log('   ✅ maskable-icon-512x512.png');

  // Step 8: Create OG image (social sharing)
  console.log('\n📢 Step 8: Generating OG image...');
  await sharp(trimmed)
    .resize(1200, 630, { fit: 'contain', background: { r: 26, g: 26, b: 30, alpha: 1 } })
    .png()
    .toFile(join(OUTPUT_DIR, 'logo/og-image.png'));
  console.log('   ✅ og-image.png (1200x630)');

  // Generate web manifest
  console.log('\n📋 Step 9: Generating manifest files...');

  const manifest = {
    name: 'VaultBrix',
    short_name: 'VaultBrix',
    description: 'Swiss AI-Native Database Platform',
    start_url: '/',
    display: 'standalone',
    background_color: '#1a1a1e',
    theme_color: '#dc2626',
    icons: [
      { src: '/brand/icons/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: '/brand/icons/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
      { src: '/brand/icons/maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ]
  };

  await writeFile(
    join(OUTPUT_DIR, 'site.webmanifest'),
    JSON.stringify(manifest, null, 2)
  );
  console.log('   ✅ site.webmanifest');

  // Browser config for MS
  const browserconfig = `<?xml version="1.0" encoding="utf-8"?>
<browserconfig>
  <msapplication>
    <tile>
      <square70x70logo src="/brand/icons/mstile-70x70.png"/>
      <square150x150logo src="/brand/icons/mstile-150x150.png"/>
      <square310x310logo src="/brand/icons/mstile-310x310.png"/>
      <TileColor>#1a1a1e</TileColor>
    </tile>
  </msapplication>
</browserconfig>`;

  await writeFile(join(OUTPUT_DIR, 'browserconfig.xml'), browserconfig);
  console.log('   ✅ browserconfig.xml');

  console.log('\n✨ Done! All assets generated in frontend/public/brand/');
  console.log('\n📝 Next steps:');
  console.log('   1. Add to <head> in your HTML/layout:');
  console.log('      <link rel="icon" href="/brand/favicon/favicon-32x32.png" sizes="32x32">');
  console.log('      <link rel="apple-touch-icon" href="/brand/icons/apple-touch-icon.png">');
  console.log('      <link rel="manifest" href="/brand/site.webmanifest">');
  console.log('   2. For ICO file, use: https://realfavicongenerator.net or png2ico');
  console.log('   3. SVG versions should be created by a designer from the original vector');
}

processLogo().catch(console.error);
