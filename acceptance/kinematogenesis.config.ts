import { defineConfig } from 'vitest/config';
import {resolve} from 'node:path';
export default defineConfig({
  resolve:{alias:{'#v2w-stream':resolve('vendor/v2w-stream-morph/runtime/index.js')}},
  test:{include:['acceptance/kinematogenesis/*.test.ts']}
});
