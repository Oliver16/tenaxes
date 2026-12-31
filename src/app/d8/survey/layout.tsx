import type {ReactNode} from 'react'
import PendingInviteReminder from './PendingInviteReminder'

export default function D8SurveyLayout({children}:{children:ReactNode}){
  return <><PendingInviteReminder/>{children}</>
}
