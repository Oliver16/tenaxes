'use client'
import { useEffect, useRef } from 'react'
import { loadEdition } from '@/lib/d8/cases-3'
import { buildGenome } from '../d8/genome-model'
import { mount } from '../d8/genome-view'
import { sample } from './sample'
import '../d8/genome.css'
import '../d8/results-top.css'

export default function SampleGenome(){
  const host=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    let gone=false, unmount:(()=>void)|undefined
    Promise.all([sample.load(),loadEdition(sample.edition,'results')]).then(([{answers,scores}])=>{
      if(gone||!host.current)return
      const {D,C}=buildGenome(answers,scores,undefined,sample.edition)
      unmount=mount(host.current,D,C)
    })
    return ()=>{gone=true;unmount?.()}
  },[])
  return <div ref={host} className="d8g-view" aria-label="Fictional survey result" role="region"/>
}
