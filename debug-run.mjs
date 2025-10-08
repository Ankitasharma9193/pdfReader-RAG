import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

try {
  // Initialize ts-node’s ESM loader
  register('ts-node/esm', pathToFileURL('./'));
  // Now import your entry file
  await import('./src/query.ts');
} catch (err) {
  console.error('💥 Full error caught during execution:\n', err);
}
