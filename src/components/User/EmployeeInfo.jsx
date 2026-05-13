import styles from './EmployeeInfo.module.css'

const placeholderAvatar =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="%239ca3af" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 4-6 8-6s8 2 8 6"/></svg>'
  )

export default function EmployeeInfo({ employee, roleName }) {
  const name = employee?.name ?? '—'
  const role = roleName ?? employee?.role ?? '—'
  const avatar = employee?.avatar || placeholderAvatar
  return (
    <div className={styles.wrapper}>
      <img src={avatar} alt="avatar" className={styles.avatar} />
      <div className={styles.textBlock}>
        <div className={styles.name}>{name}</div>
        <div className={styles.role}>{role}</div>
      </div>
    </div>
  )
}
