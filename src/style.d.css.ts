/*
 * Declaration for `style.css`, imported in main.ts for its side effect only.
 * TypeScript resolves a stylesheet that exists on disk as a file rather than
 * through vite/client's `declare module '*.css'`, and then requires this
 * companion. A module with no exports is exactly right: the stylesheet has
 * nothing to import, it only has to be there.
 */
export {}
