import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // '@' is only for the shadcn/ui components, so `npx shadcn add` works. Our own code uses relative imports.
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
});
