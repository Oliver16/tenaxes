import { ImageResponse } from 'next/og'
import { logo, logoColors } from '@/components/logo-paths'

export const size = { width: 180, height: 180 }
export const contentType = 'image/png'
/** For phone home screens and search results, which cannot use the drawn tab icon. */
export default function AppleIcon() {
  return new ImageResponse(<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', background: '#f6f5f2' }}>
    <svg viewBox="2.93 2.93 42.14 42.14" width="124" height="124">
      <path fill={logoColors.light.back} d={logo.back}/>
      <path fill={logoColors.light.front} d={logo.front}/>
    </svg>
  </div>, size)
}
