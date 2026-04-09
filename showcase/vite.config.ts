import { defineConfig } from 'vite';
import path from 'path';

export default defineConfig({
  resolve: {
    alias: {
      'simple-modeling': path.resolve(__dirname, '../src'),
    },
  },
});
