import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `base: './'` keeps every asset path relative, so the same build works at
// https://<user>.github.io/<repo>/ and at a custom domain.
export default defineConfig({
  plugins: [react()],
  base: './',
});
