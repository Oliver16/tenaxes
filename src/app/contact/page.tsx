import InfoPage from '@/components/InfoPage'
export const metadata = {title:'Contact | Polyaxis'}
const notices = new Map([
  ['sent','Your message reached the Polyaxis inbox.'],
  ['wait','A message was recently sent from this network. Please wait a minute and try again.'],
  ['invalid','Check your email address and enter a message between 5 and 3,000 characters.'],
  ['error','We couldn’t save your message. Please try again later.'],
])
export default function Contact({searchParams}:{searchParams:{status?:string}}){
  const message = notices.get(searchParams.status || '')
  return <InfoPage title="Contact us">
    <p>Report a problem, ask about your data or request account deletion. For a technical issue, include your device, browser and what you were doing when it happened.</p>
    <p>Leave out passwords, answers and private links. Your email and message go to the Polyaxis administrators.</p>
    {message && <p role="status" className="rounded-xl bg-violet-100 p-4 font-medium">{message}</p>}
    <form action="/api/contact" method="post" className="space-y-5">
      <label className="block">Reply email<input className="mt-2 block w-full rounded-lg border border-slate-400 p-3" required type="email" autoComplete="email" name="email" maxLength={254}/></label>
      <label hidden>Website<input name="website" autoComplete="off" tabIndex={-1}/></label>
      <label className="block">Message<textarea className="mt-2 block w-full rounded-lg border border-slate-400 p-3" required minLength={5} maxLength={3000} name="message" rows={6}/></label>
      <button type="submit" className="rounded-full bg-violet-800 px-6 py-3 font-bold text-white">Send message</button>
    </form>
  </InfoPage>
}
