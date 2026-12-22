// The Cloudflare Worker's address, without a slash at the end. Safe to commit; it checks every caller.
export const workerUrl: string = import.meta.env.VITE_WORKER_URL ?? 'https://travel-planner.alexander-l-armstead.workers.dev'
