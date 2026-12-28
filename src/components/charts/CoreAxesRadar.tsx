'use client'

import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ResponsiveContainer,
  Tooltip
} from 'recharts'
import type { AxisScore } from '@/lib/supabase'

type Props = {
  axes: AxisScore[]
  /** Fixed pixel height for compact placements; omit for the full-size default. */
  height?: number
  margin?: { top: number; right: number; bottom: number; left: number }
}

export function CoreAxesRadar({ axes, height, margin }: Props) {
  const data = axes.map(axis => ({
    axis: axis.name.replace(/([A-Z])/g, ' $1').trim(),
    shortName: getShortName(axis.name),
    score: axis.score,
    fullMark: 1,
    // For display, shift to 0-100 scale
    displayScore: ((axis.score + 1) / 2) * 100,
    poleLabel: axis.pole_label,
    negative: axis.pole_negative,
    positive: axis.pole_positive
  }))

  return (
    <div
      className={height === undefined ? 'w-full h-[400px] md:h-[500px]' : 'w-full'}
      style={height === undefined ? undefined : { height }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart outerRadius="72%" data={data} margin={margin ?? { top: 20, right: 30, bottom: 20, left: 30 }}>
          <PolarGrid gridType="polygon" stroke="#c8c2de" />
          <PolarAngleAxis 
            dataKey="shortName" 
            tick={{ fill: '#42375b', fontSize: 11 }}
            tickLine={false}
          />
          <PolarRadiusAxis 
            angle={90} 
            domain={[0, 100]} 
            tick={{ fill: '#695e79', fontSize: 10 }}
            tickCount={5} tickFormatter={value => String(2*value-100)}
            axisLine={false}
          />
          <Radar
            name="Your Position"
            dataKey="displayScore"
            stroke="#6941d9"
            fill="#6941d9"
            fillOpacity={0.3}
            strokeWidth={2}
          />
          <Tooltip content={<CustomTooltip />} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  )
}

function CustomTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null
  
  const data = payload[0].payload
  const score = data.score
  
  return (
    <div className="bg-white shadow-lg rounded-lg p-3 border border-gray-200 max-w-xs">
      <p className="font-bold text-gray-800">{data.axis}</p>
      <p className="text-sm text-gray-600 mt-1">
        <span className={score < 0 ? 'text-violet-700' : 'text-teal-700'}>
          {data.poleLabel}
        </span>
      </p>
      <div className="flex justify-between text-xs text-gray-500 mt-2">
        <span>{data.negative}</span>
        <span className="font-mono font-bold">
          {score > 0 ? '+' : ''}{(score * 100).toFixed(0)}
        </span>
        <span>{data.positive}</span>
      </div>
    </div>
  )
}

function getShortName(name: string): string {
  const map: Record<string, string> = {
    'Economic Coordination': 'Economy',
    'Distribution & Property': 'Property',
    'Liberty & Public Order': 'Liberty',
    'Territorial Authority': 'Territory',
    'Cultural Continuity': 'Culture',
    'Scope of Obligation': 'Obligation',
    'Sovereignty Scope': 'Sovereignty',
    'Technology Orientation': 'Technology',
    'Ecological Moral Standing': 'Ecology',
    'Moral Objectivity': 'Objectivity',
    'Value Structure': 'Pluralism',
    // v1 bank names, kept for historical results
    'Economic Control': 'Economy',
    'Economic Equality': 'Equality',
    'Coercive Power': 'Liberty',
    'Where Power Sits': 'Power',
    'Cultural Orientation': 'Culture',
    'Group Boundaries': 'Boundaries',
    'Technology Stance': 'Technology',
    "Nature's Moral Weight": 'Nature',
    'Moral Epistemology': 'Morality',
    'Force & Peace': 'Force'
  }
  return map[name] || name
}
