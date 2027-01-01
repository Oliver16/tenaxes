import { page } from '@/lib/seo'
import InfoPage from '@/components/InfoPage'
export const metadata = page('/terms', 'Terms of use | Polyaxis', 'The terms for using Polyaxis, the political test that maps your beliefs.')
export default function Terms(){
  return <InfoPage title="Terms of use">
    <p>Use Polyaxis to explore your own political views and compare them with people who choose to share theirs. By using the service you agree to these terms.</p>
    <h2>Understanding a result</h2>
    <p>Results depend on the answers supplied and the <a href="/methodology">scoring rules</a> used at submission. They may contain errors. They cannot establish a person’s identity, intentions or fitness for a job. Do not use them for consequential decisions about someone else.</p>
    <h2>Accounts and sharing</h2>
    <p>Keep your credentials and private links secure. Only submit answers you have permission to provide. Ask before forwarding someone else’s comparison or publishing their results. A link can reveal individual political opinions, even without a name attached.</p>
    <h2>Acceptable use</h2>
    <p>Do not try to access other people’s private information, impersonate someone, harvest responses, bypass access controls or interfere with the service. We may restrict access to address abuse.</p>
    <h2>Changes and availability</h2>
    <p>Questions, scoring rules and features can change. Service interruptions and data loss are possible. See <a href="/privacy">how we handle data</a> or <a href="/contact">contact us</a> to report a problem.</p>
  </InfoPage>
}
