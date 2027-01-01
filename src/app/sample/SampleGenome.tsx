'use client'
import { useEffect, useRef } from 'react'
import { buildGenome } from '../d8/genome-model'
import { mount } from '../d8/genome-view'
import fixture from './example.json'
import '../d8/genome.css'
import '../d8/results-top.css'

export default function SampleGenome(){
  const host=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    if(!host.current)return
    const {D,C}=buildGenome(fixture.answers,fixture.scores)
    return mount(host.current,D,C)
  },[])
  return <div ref={host} className="d8g-view" aria-label="Fictional survey result" role="region"/>
}
