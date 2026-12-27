import {defineConfig} from 'vitest/config';
export default defineConfig({test:{environment:'jsdom',setupFiles:['./test/setup.ts'],coverage:{provider:'v8',include:['src/**/*.ts','src/**/*.tsx'],exclude:['src/main.tsx'],thresholds:{lines:85,statements:85,functions:85,branches:85}}}});
