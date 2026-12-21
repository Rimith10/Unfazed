// Config compilation precedes Vite. Validate the public beta default and overrides alike.
const upstream =
  process.env.VITE_SOCKET_ORIGIN?.trim() ?? 'https://unfazed-beta-api.onrender.com'
if (!upstream || !/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(upstream))
  throw Error('Set the canonical HTTPS Render origin without a trailing slash')
export const config = {
  framework: 'vite',
  buildCommand: 'npm run build',
  outputDirectory: 'dist',
}

// Keep import-time metadata static. Add complete origin-dependent rules at build time.
Object.assign(config, {
  // Use the same validated origin for the browser bundle, API proxy and CSP.
  buildCommand: `VITE_SOCKET_ORIGIN=${upstream} npm run build`,
  rewrites: [
    { source: '/api/:path*', destination: upstream + '/api/:path*' },
    { source: '/:slug([a-zA-Z0-9-]+)', destination: '/index.html' },
  ],
  headers: [
    {
      source: '/(.*)',
      headers: [
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        {
          key: 'Content-Security-Policy',
          value:
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' " +
            upstream.replace('https:', 'wss:') +
            "; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
        },
      ],
    },
    {
      source: '/api/:path*',
      headers: [{ key: 'Cache-Control', value: 'private, no-store' }],
    },
  ],
})
