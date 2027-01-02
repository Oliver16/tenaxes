/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    const development = process.env.NODE_ENV === 'development'
    const policy = [
      "default-src 'self'", "base-uri 'self'", "object-src 'none'", "frame-ancestors 'none'",
      "form-action 'self'", "img-src 'self' data: blob:", "font-src 'self' data:",
      "style-src 'self' 'unsafe-inline'",
      "script-src 'self' 'unsafe-inline'" + (development ? " 'unsafe-eval'" : ''),
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co" + (development ? " ws://localhost:* http://127.0.0.1:*" : ''),
    ].join('; ')
    return [
      {source:'/:path*',headers:[
        {key:'Content-Security-Policy',value:policy},
        {key:'X-Frame-Options',value:'DENY'},
        {key:'X-Content-Type-Options',value:'nosniff'},
        {key:'Referrer-Policy',value:'strict-origin'},
        {key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'},
      ]},
      ...['admin','api','auth','reports','past-surveys','profile','results','archive','d8','archetypes'].map(prefix=>({
        source:'/'+prefix+'/:path*',headers:[{key:'X-Robots-Tag',value:'noindex, nofollow'}]
      })),
    ]
  },
  async redirects() {
    return [
      ...['/reports/sample','/results/sample/:path*','/v3/results/sample','/d8/sample','/d8/results/sample'].map(source=>({source,destination:'/sample',permanent:true})),
      ...['/past-surveys','/reports'].map(source=>({source,destination:'/d8/history',permanent:false})),
      {source:'/d8',destination:'/',permanent:false},
      {source:'/methodology/profiles',destination:'/methodology#criteria',permanent:false},
      {source:'/archetypes/:path*',destination:'/methodology',permanent:true},
      {source:'/v3/results/:path*',destination:'/reports/:path*',permanent:true},
      {source:'/admin/v3',destination:'/admin/reports',permanent:true},
    ]
  },
}

module.exports = nextConfig
