// [TEST · helper]
// Vitest stand-in for the "server-only" package. That package exists to stop server code from being
// bundled for the browser; tests run in plain Node, where there is no browser bundle to protect.
export {};
