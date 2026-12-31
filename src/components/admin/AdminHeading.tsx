import Link from 'next/link'
import styles from './dashboard.module.css'
const pages = [
  ['Analytics', '/admin', 'Survey analytics'],
  ['Users', '/admin/users', 'User management'],
  ['Inbox', '/admin/inbox', 'Support inbox'],
  ['Questions', '/admin/questions', 'Question management'],
] as const
export function AdminHeading({ active }: { active: (typeof pages)[number][0] }) {
  return (
    <div className={styles.header}>
      <h1>{pages.find((p) => p[0] === active)?.[2]}</h1>
      <div className={styles.switcher}>
        {pages.map(([name, path]) => (
          <Link key={name} href={path} aria-current={active === name ? 'page' : undefined}>
            {name}
          </Link>
        ))}
      </div>
    </div>
  )
}
