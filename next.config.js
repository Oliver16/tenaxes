/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async headers() {
    return [{
      source: '/:area(admin|api|auth|reports|results|profile|past-surveys|survey|archetypes|share|designs|v3|priority-pilot)/:path*',
      headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
    }]
  },
  async redirects() {
    return [
      {source:'/v3/results/:path*',destination:'/reports/:path*',permanent:true},
      {source:'/admin/v3',destination:'/admin/reports',permanent:true},
    ]
  },
}

module.exports = nextConfig
