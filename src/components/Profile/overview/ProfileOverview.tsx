'use client'

import { useTranslations, useLocale } from 'next-intl'
import { useEffect, useState, useRef, useMemo } from 'react'
import { useUserStore } from '@/shared/store/user.store'
import { useStaticStore } from '@/shared/store/static.store'
import { getFormData, showAlert } from '@/shared/utils'
import { TUser } from '@/shared/types/user.types'

import Image from 'next/image'
import styles from './ProfileOverview.module.css'

const FORM_FILEDS = {
  fullName: 'fullName',
  email: 'email',
  phone: 'phone',
  position: 'position',
  department: 'department',
  location: 'location',
  registeredAt: 'registeredAt',
}

type TFormFields = keyof typeof FORM_FILEDS

export default function ProfileOverview() {
  const userStore = useUserStore(state => state.user)
  const cities = useStaticStore(state => state.cities)
  const locale = useLocale()

  const [isEditing, setIsEditing] = useState(false)
  const [citySearchQuery, setCitySearchQuery] = useState('')
  const [citySuggestions, setCitySuggestions] = useState<Array<{ id: string; name: string }>>([])
  const [showCitySuggestions, setShowCitySuggestions] = useState(false)
  const [isMounted, setIsMounted] = useState(false)
  const cityInputRef = useRef<HTMLInputElement>(null)
  const citySuggestionsRef = useRef<HTMLDivElement>(null)

  // Отслеживаем монтирование компонента на клиенте
  useEffect(() => {
    setIsMounted(true)
  }, [])

  // Функция для получения названия города по ID
  const getCityName = (cityId: string | null | undefined): string => {
    if (!cityId || !cities) {
      return cityId || ''
    }

    const city = cities[cityId]
    if (city) {
      // Используем ru или en в зависимости от локали
      return locale === 'en' ? city.en || city.ru || cityId : city.ru || city.en || cityId
    }

    return cityId
  }

  // Функция для поиска городов по запросу
  const searchCities = (query: string) => {
    if (!cities || !query.trim()) {
      setCitySuggestions([])
      return
    }

    const queryLower = query.toLowerCase().trim()
    const suggestions: Array<{ id: string; name: string }> = []

    Object.entries(cities).forEach(([cityId, city]: [string, any]) => {
      const cityNameRu = (city.ru || '').toLowerCase()
      const cityNameEn = (city.en || '').toLowerCase()

      if (cityNameRu.includes(queryLower) || cityNameEn.includes(queryLower)) {
        const displayName = locale === 'en' ? city.en || city.ru : city.ru || city.en
        suggestions.push({ id: cityId, name: displayName })
      }
    })

    // Сортируем по релевантности (начинающиеся с запроса - выше)
    suggestions.sort((a, b) => {
      const aStarts = a.name.toLowerCase().startsWith(queryLower)
      const bStarts = b.name.toLowerCase().startsWith(queryLower)
      if (aStarts && !bStarts) return -1
      if (!aStarts && bStarts) return 1
      return a.name.localeCompare(b.name)
    })

    setCitySuggestions(suggestions.slice(0, 10)) // Показываем максимум 10 результатов
  }

  // Обработчик изменения текста в поле города
  const handleCityInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setCitySearchQuery(value)

    if (value.trim()) {
      searchCities(value)
      setShowCitySuggestions(true)
    } else {
      // Если поле очищено, также очищаем ID города
      setUser(prev => ({ ...prev, location: '' }))
      setCitySuggestions([])
      setShowCitySuggestions(false)
    }
  }

  // Обработчик выбора города из подсказок
  const handleCitySelect = (cityId: string, cityName: string) => {
    setCitySearchQuery(cityName)
    setUser(prev => ({ ...prev, location: cityId }))
    setCitySuggestions([])
    setShowCitySuggestions(false)
  }

  // Закрытие подсказок при клике вне компонента
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        cityInputRef.current &&
        citySuggestionsRef.current &&
        !cityInputRef.current.contains(event.target as Node) &&
        !citySuggestionsRef.current.contains(event.target as Node)
      ) {
        setShowCitySuggestions(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  // Инициализация поля города при загрузке
  useEffect(() => {
    if (userStore?.u_city && cities) {
      const cityName = getCityName(userStore.u_city)
      if (cityName && cityName !== userStore.u_city) {
        // Если получили название города (а не просто ID), устанавливаем его
        setCitySearchQuery(cityName)
      } else if (!citySearchQuery) {
        // Если название не найдено, оставляем пустым
        setCitySearchQuery('')
      }
    } else if (!userStore?.u_city && !citySearchQuery) {
      // Если города нет, очищаем поле
      setCitySearchQuery('')
    }
  }, [userStore?.u_city, cities])

  // Функция для получения position и department из u_details
  const getProfileDetails = () => {
    // Извлекаем position и department из u_details
    if (userStore?.u_details && typeof userStore.u_details === 'object' && !Array.isArray(userStore.u_details)) {
      const details = userStore.u_details as any
      return {
        position: details.position || '',
        department: details.department || '',
      }
    }
    return { position: '', department: '' }
  }

  // Формируем начальное состояние (без чтения localStorage для SSR)
  const getInitialUser = () => {
    const fullNameParts = [userStore?.u_name, userStore?.u_middle, userStore?.u_family].filter(Boolean)
    const fullName = fullNameParts.join(' ')

    // На сервере не читаем localStorage, чтобы избежать ошибок гидратации
    // Всегда возвращаем пустые строки для position и department при инициализации
    return {
      fullName: fullName || '',
      email: userStore?.u_email || '',
      phone: userStore?.u_phone || '',
      position: '', // Будет загружено из localStorage после монтирования
      department: '', // Будет загружено из localStorage после монтирования
      location: userStore?.u_city || '', // Это ID города, не название
      registeredAt: '',
    }
  }

  const [user, setUser] = useState<Record<TFormFields, string | null>>(getInitialUser())

  useEffect(() => {
    // Обновляем данные только после монтирования на клиенте
    if (!isMounted) return

    // Формируем полное имя из u_name, u_middle, u_family
    const fullNameParts = [userStore?.u_name, userStore?.u_middle, userStore?.u_family].filter(Boolean)
    const fullName = fullNameParts.join(' ')

    // Получаем должность и отдел (теперь безопасно, так как мы на клиенте)
    const profileDetails = getProfileDetails()

    setUser({
      fullName: fullName || '',
      email: userStore?.u_email || '',
      phone: userStore?.u_phone || '',
      position: profileDetails.position,
      department: profileDetails.department,
      location: userStore?.u_city || '', // Это ID города, не название
      registeredAt: '',
    })
  }, [userStore, isMounted])

  const t = useTranslations('profileOverview')

  const PROFILE_FIELDS: { label: string; field: TFormFields }[] = [
    { label: t('fullName'), field: 'fullName' },
    { label: 'Email', field: 'email' },
    { label: t('phone'), field: 'phone' },
    { label: t('position'), field: 'position' },
    { label: t('department'), field: 'department' },
    { label: t('location'), field: 'location' },
  ]

  const handleChange = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setUser(prev => ({ ...prev, [field]: e.target.value }))
  }

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    if (!isEditing) {
      setIsEditing(prev => !prev)
      return
    }

    if (!userStore?.u_id) {
      showAlert({ text: ['Пользователь не найден'] }, 2000)
      return
    }

    const f = getFormData<Record<TFormFields, string>>(e.currentTarget)

    try {
      const data: Partial<TUser> = {}

      // Обработка email
      if (f.email !== userStore?.u_email) {
        data.u_email = f.email
        console.log('[ProfileOverview] Изменен email:', f.email)
      }

      // Обработка полного имени (может быть: имя, имя отчество, имя отчество фамилия)
      const nameParts = f.fullName.trim().split(/\s+/)
      if (nameParts.length > 0 && nameParts[0] !== userStore?.u_name) {
        data.u_name = nameParts[0]
        console.log('[ProfileOverview] Изменено имя:', nameParts[0])
      }
      if (nameParts.length > 1 && nameParts[1] !== userStore?.u_middle) {
        data.u_middle = nameParts[1]
        console.log('[ProfileOverview] Изменено отчество:', nameParts[1])
      }
      if (nameParts.length > 2 && nameParts[2] !== userStore?.u_family) {
        data.u_family = nameParts[2]
        console.log('[ProfileOverview] Изменена фамилия:', nameParts[2])
      } else if (nameParts.length === 2 && nameParts[1] !== userStore?.u_family) {
        // Если только 2 части, вторая - фамилия
        data.u_family = nameParts[1]
        data.u_middle = ''
        console.log('[ProfileOverview] Изменена фамилия (2 части):', nameParts[1])
      }

      // Обработка телефона
      // API требует валидный телефон, поэтому проверяем формат
      if (f.phone !== (userStore?.u_phone || '')) {
        const phone = f.phone.trim()
        // Проверяем, что телефон не пустой и имеет минимальную длину
        if (phone.length === 0) {
          // Если телефон пустой, НЕ отправляем его (API может не принимать пустые значения)
          // Оставляем старое значение или не трогаем поле
          console.log('[ProfileOverview] Телефон пустой, не отправляем на сервер')
          // Не добавляем u_phone в data, чтобы не отправлять пустое значение
        } else {
          // Проверяем, что телефон содержит только цифры и допустимые символы
          const phoneRegex = /^[\d\s\-\+\(\)]+$/
          if (!phoneRegex.test(phone)) {
            showAlert(
              {
                text: ['Телефон может содержать только цифры и символы: +, -, (, ), пробелы'],
                textBtn: t('close') || 'Закрыть',
              },
              3000
            )
            return
          }

          // Удаляем все нецифровые символы для проверки минимальной длины
          const digitsOnly = phone.replace(/\D/g, '')
          if (digitsOnly.length < 10) {
            showAlert(
              {
                text: [t('phoneInvalid') || 'Телефон должен содержать минимум 10 цифр'],
                textBtn: t('close') || 'Закрыть',
              },
              3000
            )
            return
          }

          data.u_phone = phone
          console.log('[ProfileOverview] Изменен телефон:', phone)
        }
      }

      // Обработка местоположения
      // u_city должен быть ID города из справочника cities, а не произвольная строка
      // user.location содержит ID города (установлен при выборе из подсказок)
      const locationId = user.location?.trim() || ''
      if (locationId !== (userStore?.u_city || '')) {
        if (locationId.length === 0) {
          // Если местоположение пустое, отправляем null
          data.u_city = null
          console.log('[ProfileOverview] Местоположение очищено, отправляем null')
        } else {
          // Проверяем, что выбранный ID существует в справочнике городов
          if (cities && cities[locationId]) {
            // Отправляем как строку, так как API ожидает строку
            data.u_city = locationId
            console.log(
              '[ProfileOverview] Изменено местоположение на ID:',
              locationId,
              'Название:',
              getCityName(locationId)
            )
          } else {
            console.warn('[ProfileOverview] Выбранный ID города не найден в справочнике:', locationId)
            showAlert(
              {
                text: [t('cityNotFound') || 'Выбранный город не найден в справочнике'],
                textBtn: t('close') || 'Закрыть',
              },
              3000
            )
            return
          }
        }
      }

      // Обработка должности и отдела
      // Сохраняем position и department в u_details на бэкенде
      const currentProfileDetails = getProfileDetails()

      // Проверяем, изменились ли position или department
      const positionChanged = f.position !== currentProfileDetails.position
      const departmentChanged = f.department !== currentProfileDetails.department

      // Если изменились position или department, отправляем их в u_details
      if (positionChanged || departmentChanged) {
        console.log(
          '[ProfileOverview] Изменены должность или отдел. Position:',
          f.position,
          'Department:',
          f.department
        )

        // Получаем текущие категории из u_details
        const currentCategories =
          userStore?.u_details &&
          typeof userStore.u_details === 'object' &&
          !Array.isArray(userStore.u_details) &&
          'categories' in userStore.u_details
            ? (userStore.u_details as any).categories || []
            : Array.isArray(userStore?.u_details)
              ? userStore.u_details
              : []

        // Формируем операции для обновления u_details
        const u_detailsOperations: any[] = []

        // Если есть категории, сохраняем их
        if (currentCategories.length > 0) {
          u_detailsOperations.push(['=', ['categories'], currentCategories])
        }

        // Сохраняем position и department в u_details
        if (positionChanged) {
          u_detailsOperations.push(['=', ['position'], f.position || null])
        }
        if (departmentChanged) {
          u_detailsOperations.push(['=', ['department'], f.department || null])
        }

        // Если есть операции, отправляем их
        if (u_detailsOperations.length > 0) {
          data.u_details = u_detailsOperations
          console.log('[ProfileOverview] Отправляем position и department в u_details:', u_detailsOperations)
        }
      }

      // Если есть изменения, отправляем запрос
      // ВАЖНО: даже если изменились только position/department, они уже добавлены в data.u_details
      if (Object.keys(data).length > 0) {
        console.log('[ProfileOverview] Отправка данных для сохранения:', data)
        await useUserStore.getState().editUser(data, userStore.u_id)

        // Данные автоматически перезагружаются в editUser, но на всякий случай обновим локальное состояние
        // useEffect автоматически обновит форму при изменении userStore

        showAlert({ text: [t('saveSuccess') || 'Данные успешно сохранены'] }, 2000)
        setIsEditing(false)
      } else {
        // Если нет изменений, просто выходим из режима редактирования
        setIsEditing(false)
      }
    } catch (error: any) {
      console.error('Ошибка при сохранении профиля:', error)
      const errorMessage = error?.message || error?.data?.message || 'Ошибка при сохранении данных'
      showAlert(
        {
          text: Array.isArray(errorMessage) ? errorMessage : [errorMessage],
          textBtn: t('close') || 'Закрыть',
        },
        3000
      )
    }
  }

  return (
    <div className={styles.overviewContainer}>
      <form onSubmit={onSubmit} className={styles.card}>
        <div className={styles.cardHeader}>
          <div className={styles.cardTitle}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            <span>{t('title')}</span>
          </div>
          <div>
            <button type="submit" className={styles.editButton}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z" />
              </svg>
              {isEditing ? t('save') : t('edit')}
            </button>
          </div>
        </div>

        <div className={styles.cardBody}>
          <div className={styles.profileContent}>
            <div className={styles.avatarSection}>
              <div className={styles.avatar}>
                {userStore?.u_photo ? (
                  <Image src={userStore.u_photo} alt="avatar" />
                ) : (
                  (userStore?.u_name?.trim()?.[0] || '').toUpperCase()
                )}
              </div>
            </div>

            <div className={styles.infoGrid}>
              {PROFILE_FIELDS.map(({ label, field }) => (
                <div className={styles.infoItem} key={field}>
                  <label>{label}</label>
                  {isEditing ? (
                    field === 'location' ? (
                      // Для местоположения показываем input с автокомплитом
                      <div className={styles.cityInputWrapper}>
                        <input
                          ref={cityInputRef}
                          type="text"
                          name={FORM_FILEDS[field]}
                          value={citySearchQuery}
                          onChange={handleCityInputChange}
                          onFocus={() => {
                            if (citySearchQuery.trim()) {
                              searchCities(citySearchQuery)
                              setShowCitySuggestions(true)
                            }
                          }}
                          placeholder={t('selectCity') || 'Введите название города...'}
                          className={styles.input}
                          autoComplete="off"
                        />
                        {showCitySuggestions && citySuggestions.length > 0 && (
                          <div ref={citySuggestionsRef} className={styles.citySuggestions}>
                            {citySuggestions.map(suggestion => (
                              <div
                                key={suggestion.id}
                                className={styles.citySuggestionItem}
                                onClick={() => handleCitySelect(suggestion.id, suggestion.name)}
                              >
                                {suggestion.name}
                              </div>
                            ))}
                          </div>
                        )}
                        {showCitySuggestions && citySearchQuery.trim() && citySuggestions.length === 0 && (
                          <div ref={citySuggestionsRef} className={styles.citySuggestions}>
                            <div className={styles.citySuggestionItem + ' ' + styles.noResults}>
                              {t('noCitiesFound') || 'Города не найдены'}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <input
                        type="text"
                        name={FORM_FILEDS[field]}
                        value={user[field] || ''}
                        onChange={handleChange(field)}
                        className={styles.input}
                      />
                    )
                  ) : (
                    <p suppressHydrationWarning>
                      {field === 'location'
                        ? user[field]
                          ? getCityName(user[field] as string)
                          : isMounted
                            ? '_'
                            : ''
                        : user[field] || (isMounted ? '_' : '')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Дата регистрации - скрываем, если данных нет в API */}
          {user.registeredAt && user.registeredAt !== '_' && (
            <div className={styles.footer}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M8 2v4" />
                <path d="M16 2v4" />
                <rect width="16" height="16" x="3" y="4" rx="2" />
                <path d="M3 10h18" />
              </svg>
              <span>{t('registeredAt', { date: user.registeredAt })}</span>
            </div>
          )}
        </div>
      </form>
    </div>
  )
}
