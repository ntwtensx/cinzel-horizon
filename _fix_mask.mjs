import fs from 'node:fs';

const files = [
  'client/src/styles/theme.css',
  'client/src/components/inventory/inventory.css',
];

for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  const next = src.replace(
    /([ \t]*-webkit-mask:\r?\n[ \t]*linear-gradient\(#fff 0 0\) content-box,\r?\n[ \t]*linear-gradient\(#fff 0 0\);)(\r?\n[ \t]*-webkit-mask-composite:)/g,
    '$1\n  mask:\n    linear-gradient(#fff 0 0) content-box,\n    linear-gradient(#fff 0 0);$2'
  );
  fs.writeFileSync(file, next, 'utf8');
  console.log(`Fixed: ${file}`);
}
