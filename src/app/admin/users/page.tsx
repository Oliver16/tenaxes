'use client'

import { AdminHeading } from '@/components/admin/AdminHeading'
import styles from '@/components/admin/dashboard.module.css'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import { getAllRoles, assignRole, removeRole } from '@/lib/roles'
import type { Profile, Role } from '@/lib/supabase'

type UserWithRoles = Profile & { roles: Role[] }

export default function UsersPage() {
  const router = useRouter()
  const { user, isAdmin, loading: authLoading } = useAuth()
  const [users, setUsers] = useState<UserWithRoles[]>([])
  const [allRoles, setAllRoles] = useState<Role[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!authLoading && (!user || !isAdmin)) {
      router.push('/')
    }
  }, [user, isAdmin, authLoading, router])

  useEffect(() => {
    if (user && isAdmin) {
      loadData()
    }
  }, [user, isAdmin])

  const loadData = async () => {
    setLoading(true)
    setError(null)
    try {
      const [usersData, rolesData] = await Promise.all([
        fetch('/api/admin/users', { cache: 'no-store' }).then(async (res) => {
          if (!res.ok) throw Error('Unable to load accounts')
          return res.json() as Promise<UserWithRoles[]>
        }),
        getAllRoles(),
      ])
      setUsers(usersData)
      setAllRoles(rolesData)
    } catch (err) {
      setError('Failed to load users and roles')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const [term, search] = useState('')
  const [role, filter] = useState('')
  const [sort, order] = useState('Newest')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  if (authLoading || !user || !isAdmin) return null
  const admin = (u: UserWithRoles) => u.is_admin || u.roles.some((r) => r.id === 'admin')
  const visible = users
    .filter(
      (u) =>
        (!role ||
          (role === 'none'
            ? !u.roles.length && !admin(u)
            : role === 'admin'
              ? admin(u)
              : u.roles.some((r) => r.id === role))) &&
        [u.email, u.id].join(' ').toLowerCase().includes(term.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === 'Email'
        ? (a.email ?? '').localeCompare(b.email ?? '')
        : (sort === 'Newest' ? -1 : 1) * (Date.parse(a.created_at) - Date.parse(b.created_at)),
    )
  async function change(u: UserWithRoles, r: Role, remove = false) {
    const identity = u.email || u.id
    if (!confirm((remove ? 'Remove ' + r.name + ' from ' : 'Assign ' + r.name + ' to ') + identity + '?'))
      return
    setSaving(true)
    setError(null)
    setNotice('')
    try {
      const result = await (remove ? removeRole : assignRole)(u.id, r.id)
      if (!result.success) throw Error(result.error || 'Role change failed')
      setNotice('Roles updated for ' + identity)
      await loadData()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to update role')
    } finally {
      setSaving(false)
    }
  }
  return (
    <main className={'paper ' + styles.root}>
      <div className={styles.wrap}>
        <AdminHeading active="Users" />
        <div className={styles.stats}>
          {(
            [
              ['All accounts', '', users.length],
              ['Administrators', 'admin', users.filter(admin).length],
              [
                'Moderators',
                'moderator',
                users.filter((u) => u.roles.some((r) => r.id === 'moderator')).length,
              ],
              ['No role', 'none', users.filter((u) => !u.roles.length && !admin(u)).length],
            ] as const
          ).map(([title, id, count]) => (
            <button key={title} aria-pressed={role === id} onClick={() => filter(id)}>
              {title}
              <strong>{loading ? '…' : count}</strong>
            </button>
          ))}
        </div>
        {error && (
          <p role="alert" className={styles.notice}>
            {error}
          </p>
        )}
        {notice && !error && (
          <p role="status" className={styles.notice}>
            {notice}
          </p>
        )}
        <section className={styles.card}>
          <div className={styles.header}>
            <h2>Accounts · {visible.length}</h2>
            <div className={styles.controls}>
              <input
                type="search"
                placeholder="Search email or user ID"
                aria-label="Search accounts"
                value={term}
                onChange={(e) => search(e.target.value)}
              />
              <select aria-label="Filter roles" value={role} onChange={(e) => filter(e.target.value)}>
                <option value="">All roles</option>
                {[...new Set(['admin', 'moderator', ...allRoles.map((r) => r.id)])].map((id) => (
                  <option value={id} key={id}>
                    {allRoles.find((r) => r.id === id)?.name ?? id}
                  </option>
                ))}
                <option value="none">No role</option>
              </select>
              <select aria-label="Account order" value={sort} onChange={(e) => order(e.target.value)}>
                {['Newest', 'Oldest', 'Email'].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <button disabled={saving || loading} onClick={loadData}>
                Refresh
              </button>
            </div>
          </div>
          {loading ? (
            <p role="status">Loading accounts…</p>
          ) : !visible.length ? (
            <p>No matching accounts.</p>
          ) : (
            visible.map((u) => {
              const available = allRoles.filter((r) => !u.roles.some((ur) => ur.id === r.id))
              return (
                <div key={u.id} className={styles.account}>
                  <div>
                    <b>{u.email || u.id}</b>
                    {user.id === u.id && ' (you)'}
                    <small>
                      Joined {new Date(u.created_at).toLocaleDateString()} · {u.id.slice(0, 8)}
                    </small>
                  </div>
                  <div className={styles.badges}>
                    {u.is_admin && !u.roles.some((r) => r.id === 'admin') && <span>Profile admin</span>}
                    {!u.roles.length && !u.is_admin && 'No role'}
                    {u.roles.map((r) => (
                      <button
                        key={r.id}
                        disabled={saving || (u.id === user.id && r.id === 'admin')}
                        aria-label={'Remove ' + r.name + ' from ' + (u.email || u.id)}
                        onClick={() => change(u, r, true)}
                      >
                        {r.name} ×
                      </button>
                    ))}
                  </div>
                  <select
                    disabled={saving || !available.length}
                    aria-label={'Add role to ' + (u.email || u.id)}
                    value=""
                    onChange={(e) => {
                      const r = available.find((r) => r.id === e.target.value)
                      if (r) void change(u, r)
                    }}
                  >
                    <option value="" disabled>
                      {available.length ? 'Add role…' : 'All roles assigned'}
                    </option>
                    {available.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              )
            })
          )}
        </section>
        <details className={styles.card}>
          <summary>Role descriptions</summary>
          {allRoles.map((r) => (
            <div key={r.id}>
              <h3>{r.name}</h3>
              <p>{r.description}</p>
            </div>
          ))}
        </details>
      </div>
    </main>
  )
}
