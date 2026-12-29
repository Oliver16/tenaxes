'use client'
import { createContext, useContext } from 'react'
import { original } from '@/lib/v3/bank'
export const SurveyBank = createContext(original)
export const useSurveyBank = () => useContext(SurveyBank)
