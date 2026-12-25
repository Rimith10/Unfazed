// The release branch uses one public API origin. Keep all Vercel metadata static.
export const config = {
  framework: 'vite',
  buildCommand: 'VITE_SOCKET_ORIGIN=https://unfazed-serenity-api.onrender.com npm run build',
  outputDirectory: 'dist',
  rewrites: [
    { source: '/api/:path*', destination: 'https://unfazed-serenity-api.onrender.com/api/:path*' },
    { source: '/:slug([a-zA-Z0-9-]+)', destination: '/index.html' },
  ],
  headers: [
    {
      source: '/assets/:path*',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
    },
    {
      source: '/(.*)',
      headers: [
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        {
          key: 'Content-Security-Policy',
          value: "default-src 'self'; script-src 'self' https://checkout.razorpay.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://*.razorpay.com https://*.razorpay.in; frame-src 'self' https://*.razorpay.com https://*.razorpay.in; connect-src 'self' wss://unfazed-serenity-api.onrender.com https://*.razorpay.com https://*.razorpay.in; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
        },
      ],
    },
    {
      source: '/api/:path*',
      headers: [{ key: 'Cache-Control', value: 'private, no-store' }],
    },
  ],
}
