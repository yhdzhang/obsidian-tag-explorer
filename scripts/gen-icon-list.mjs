/**
 * Generates src/lucide-icon-list.ts from the installed lucide package.
 * Run with: node scripts/gen-icon-list.mjs
 */
import * as icons from 'lucide';
import { writeFileSync } from 'fs';

const skip = new Set(['default', 'icons', 'version', 'createIcons']);

/** PascalCase → kebab-case, e.g. ArrowRight → arrow-right */
const toKebab = (s) =>
	s.replace(/([A-Z])/g, '-$1').toLowerCase().replace(/^-/, '');

const names = Object.keys(icons)
	.filter((k) => !skip.has(k) && k[0] === k[0].toUpperCase())
	.map(toKebab)
	.sort();

const content =
	`// Auto-generated — run \`node scripts/gen-icon-list.mjs\` to update\n` +
	`export const LUCIDE_ICON_LIST: string[] = ${JSON.stringify(names, null, '\t')};\n`;

writeFileSync('src/lucide-icon-list.ts', content);
console.log(`Generated ${names.length} icon names → src/lucide-icon-list.ts`);
