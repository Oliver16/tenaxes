/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [
      {source:'/v3/results/:path*',destination:'/reports/:path*',permanent:true},
      {source:'/admin/v3',destination:'/admin/reports',permanent:true},
    ]
  },
}

module.exports = nextConfig
