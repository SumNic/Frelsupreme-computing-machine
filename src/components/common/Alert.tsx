'use client'

import { useAlertStore } from '@/shared/store/alert.store'
import { classNames } from '@/shared/utils'
import c from './alert.module.css'

const Alert = () => {
  const store = useAlertStore()

  const elClass = store.active ? '_show' : store.active !== null ? '_hide' : ''

  const buttonHandler = () => {
    store.closeAlert()
    store.onClickAction()
  }

  return (
    <div className={classNames(c.alert, elClass)}>
      {store.svg}

      {store.text.map(line => (
        <p key={line}>{line}</p>
      ))}

      {store.textBtn && <button onClick={buttonHandler}>{store.textBtn}</button>}
    </div>
  )
}

export { Alert }
