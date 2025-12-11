/**
 * Quick verification script to check test count
 */

import { EXAMPLE_PROGRAMS } from './src/examples/programs.js';

console.log('Verifying test count...');
console.log(`Found ${EXAMPLE_PROGRAMS.length} example programs in EXAMPLE_PROGRAMS array`);

if (EXAMPLE_PROGRAMS.length === 27) {
  console.log('✓ Correct number of tests (27)');
  console.log('\nTest IDs:');
  EXAMPLE_PROGRAMS.forEach((p, i) => {
    console.log(`  ${i + 1}. ${p.id}`);
  });
} else {
  console.log(`✗ Expected 27 tests, found ${EXAMPLE_PROGRAMS.length}`);
  process.exit(1);
}

