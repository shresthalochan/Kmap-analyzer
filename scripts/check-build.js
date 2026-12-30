import { access } from 'node:fs/promises';
for (const path of ['index.html', 'src/app.js', 'src/solver.js', 'src/verify.js']) await access(path);
console.log('K-Map Analyzer source files are present.');
