import { page } from '@/lib/seo'
import { BANDS } from '@/lib/d8/bands'
import InfoPage from '@/components/InfoPage'
export const metadata = page('/privacy', 'Privacy policy | Polyaxis', 'How Polyaxis stores your political test answers and results, who can see them, and how to delete them.')
export default function Privacy(){
  return <InfoPage title="Privacy">
    <p>Your survey answers can reveal your political, religious and other personal beliefs. You can take the survey without an account, skip questions and keep your result private.</p>
    <h2>What we save</h2>
    <p>As you answer, Polyaxis sends your draft to the server so you can resume it. Until the server confirms a save, this browser may hold a local copy of unsent answers. These copies are readable by anyone with access to this browser profile. The survey ignores copies older than 30 days and clears expired copies when you reopen it. Submitting saves your answers, scores, a result identifier and timestamps. We use them to display your results, compare positions and evaluate how the assessment works.</p>
    <p>You can opt in to a full draft copy on this device. Anyone using this browser profile could see it. Use the survey’s delete-copy control to remove it. Signing out clears the account’s local survey copy. Deleting a local copy does not delete the server draft.</p>
    <p>We keep your edition, question order and which answers carried over. For grouped questions we can also record when you reuse an answer, apply one choice to several rows or revise the first case. These details are private. Links you make to your results can show some of this, as described under sharing.</p>
    <p>For guests, this browser stores a private access cookie for each result and one for your draft. They last up to a year. Clearing cookies can permanently cut off your access without deleting the server records. Anyone with access to the same browser profile may be able to open them.</p>
    <p>If you register, Supabase manages your email, password credentials and login sessions. Account results and drafts are associated with your account. You can choose to move guest records to your account.</p>
    <h2>Survey analytics</h2>
    <p>Administrators review aggregate patterns in saved answers, scores and drafts to improve the survey. We also count sharing activity and track survey starts, edits, pauses and completions using a random session identifier. We estimate active time from saves. These activity summaries omit answer text, account identifiers and sharing links. Reports cover up to 90 days of activity summaries. Older summaries are cleared during routine cleanup.</p>
    <h2>Optional Deep Dive</h2>
    <p>If you choose Deep Dive, we send selected survey questions and answers, profile evidence, coverage summaries and any clarification replies to OpenAI. These can reveal your political, religious and other personal beliefs. Leave identifying details out of your replies. We request that OpenAI not store the response. Provider processing and safety retention may still apply.</p>
    <p>We keep each reading, its supporting excerpts and replies with your private result until you delete Deep Dive or the result. Editing a reply creates a new version. Earlier versions retain earlier replies. Links to your results exclude this material. Deleting Deep Dive clears its readings and replies. Usage counts for enforcing limits remain.</p>
    <h2>Who has access</h2>
    <p>Vercel hosts the site and scoring service. Supabase provides authentication and database storage. These providers process requests and may log technical information such as IP addresses, request paths and times. Authorized administrators can access stored data for operations and support.</p>
    <h2>What a comparison reveals</h2>
    <p>You can make two kinds of link. A read-only results link shows your genome, matches, tensions and the answers behind them, including answers about religion and personal beliefs, along with any name you add. A comparison link shows your positions alone. Anyone with a link can open it and forward it. Each of the {BANDS} bands comes from one question. Someone reading your positions may be able to reconstruct nearly every answer shown. A preview or downloaded image may also reveal positions. Story cards can name matches and show answers from the survey. When you post to Facebook or X, the link also names the matches you chose, and those sites fetch and may keep its preview.</p>
    <p>A link works until you revoke it or it reaches an end date you set. Comparison links made before January 2, 2027 still end after 30 days. Revoking a link stops future access through it. Copies, screenshots and cached previews may remain. Pending invites are stored in this browser for up to seven days so you can finish in another tab. Guest friend labels and links are stored in this browser. Signed-in friend labels and references are saved to your account.</p>
    <h2>Managing your information</h2>
    <p>Use <a href="/d8/history">your history</a> to discard a draft or delete a result. Completing the survey normally clears its draft. Saved results remain until deleted. Expiry of a link or cookie does not itself erase stored records. Backups and operational logs may outlast deletion.</p>
    <p>For account deletion, older records or privacy questions, email <a href="mailto:help@polyaxis.org">help@polyaxis.org</a>. We may need to verify ownership. Do not include answers, passwords or comparison links.</p>
  </InfoPage>
}
