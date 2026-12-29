export type WavePoint={x:number;y:number|null}

/** A visual interpolation only. Every segment passes through both measured
 * endpoints, stays between their ordinates and never bridges a missing point. */
export function smoothWavePath(points:readonly WavePoint[]):string {
  let previous:WavePoint|undefined
  return points.map(point=>{
    if(point.y===null){previous=undefined;return ''}
    const prior=previous
    previous=point
    if(!prior||prior.y===null)return 'M'+point.x+' '+point.y
    const mid=(prior.x+point.x)/2
    return ['C',mid,prior.y,mid,point.y,point.x,point.y].join(' ')
  }).filter(Boolean).join(' ')
}
