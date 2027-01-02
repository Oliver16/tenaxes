import type { ReactNode } from 'react'
import styles from './d8-dashboard.module.css'

export const count = (n: number) => n.toLocaleString('en-US')

export function Card({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className={styles.card}>
      <h2>{title}</h2>
      {note && <p className={styles.note}>{note}</p>}
      {children}
    </section>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className={styles.empty}>{children}</p>
}

export function Table({ headers, label, children }: { headers: string[]; label: string; children: ReactNode }) {
  return (
    <div className={styles.table} tabIndex={0} role="region" aria-label={label}>
      <table aria-label={label}>
        <thead><tr>{headers.map(header => <th scope="col" key={header}>{header}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

export const pageSize = 30
export function PageFooter({ page, size = pageSize, total, onPage }: { page: number; size?: number; total: number; onPage: (page: number) => void }) {
  return (
    <div className={styles.tableFooter}>
      <span>{count(Math.min(page * size + 1, total))}–{count(Math.min((page + 1) * size, total))} of {count(total)}</span>
      {total > size && <div className={styles.pages}>
        <button className={styles.secondary} type="button" disabled={page === 0} onClick={() => onPage(page - 1)}>Previous</button>
        <button className={styles.secondary} type="button" disabled={(page + 1) * size >= total} onClick={() => onPage(page + 1)}>Next</button>
      </div>}
    </div>
  )
}
