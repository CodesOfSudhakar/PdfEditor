// Render assets/icon.svg into a multi-resolution Windows .ico (and a 512px png).
import { Resvg } from '@resvg/resvg-js';
import pngToIco from 'png-to-ico';
import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(join(root, 'assets', 'icon.svg'), 'utf8');

const renderPng = (size) =>
  new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();

// sizes embedded in the .ico (Windows picks the best per context)
const sizes = [16, 24, 32, 48, 64, 128, 256];
const pngs = sizes.map(renderPng);

writeFileSync(join(root, 'assets', 'icon.png'), renderPng(512));
const ico = await pngToIco(pngs);
writeFileSync(join(root, 'assets', 'icon.ico'), ico);

console.log(`Wrote assets/icon.ico (${sizes.join(', ')} px) and assets/icon.png`);
