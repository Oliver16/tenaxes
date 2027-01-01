import Dashboard from '@/components/admin/Dashboard'
export default function Admin() {
  return (
    <>
      <nav className="p-4 flex flex-wrap gap-4">
        <strong>Legacy surveys</strong>
        <a href="/admin">Current analytics</a>
        <a href="/admin/reports/engagement">Legacy engagement</a>
        <a href="/admin/reports/validation">Legacy validation</a>
      </nav>
      <Dashboard />
    </>
  )
}
