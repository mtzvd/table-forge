// /view/[code] is a dynamic route that can't be prerendered at build time.
// adapter-static serves the fallback index.html, and the SPA handles
// routing on the client.
export const prerender = false;
