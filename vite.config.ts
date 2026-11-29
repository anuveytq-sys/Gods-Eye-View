import { defineConfig } from 'vite';

const runtime = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
const repositoryName = runtime?.GITHUB_REPOSITORY?.split('/')[1] ?? 'Gods-Eye-View';

export default defineConfig({
  base: runtime?.GITHUB_ACTIONS ? `/${repositoryName}/` : '/',
  build: { target: 'es2022', sourcemap: true }
});
