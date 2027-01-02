import { page } from '@/lib/seo'
import InfoPage from '@/components/InfoPage'
export const metadata = page('/contact', 'Contact Polyaxis', 'Get help with your political test results or account, report a problem, or ask about your data.')
export default function Contact(){
  return <InfoPage title="Contact us">
    <p>For support, feedback or a question about your data, email us at</p>
    <p className="text-2xl font-semibold"><a href="mailto:help@polyaxis.org">help@polyaxis.org</a></p>
    <h2>Report a problem</h2>
    <p>Include your device, browser and what happened. If you attach a screenshot, crop out your answers, private links and the address bar.</p>
    <h2>Privacy and deletion</h2>
    <p>You can discard drafts and delete results in <a href="/d8/history">your history</a>. For help with your account, write from the email address you used to register. Never send passwords, sign-in codes, links to your results or comparison codes.</p>
  </InfoPage>
}
