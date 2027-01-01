import { logo, logoColors } from './logo-paths'

/** The finished wordmark, still. `height` runs from the i's dot to the tail of the y.
    Also called as a plain function by the generated images, which can't see inside nested components. */
export default function Logo({ height, on = 'light' }: { height: number; on?: keyof typeof logoColors }) {
  const color = logoColors[on]
  const [, , w, h] = logo.viewBox.split(' ').map(Number)
  return <svg role="img" aria-label="Polyaxis" viewBox={logo.viewBox} width={Math.round(height * w / h)} height={height}>
    <path fill={color.text} d={logo.before + logo.after}/>
    <g transform={`${logo.place} ${logo.centre}`}>
      <path fill={color.back} d={logo.back}/>
      <path fill={color.front} d={logo.front}/>
    </g>
  </svg>
}
