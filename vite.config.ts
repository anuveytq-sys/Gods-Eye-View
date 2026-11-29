import { defineConfig } from 'vite';
export default defineConfig({ base: process.env.GITHUB_ACTIONS ? '/Gods-Eye-View/' : '/', build: { target: 'es2022', sourcemap: true } });
