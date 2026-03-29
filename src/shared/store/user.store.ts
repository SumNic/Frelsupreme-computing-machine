import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'
import { TUser, TUserDetails } from '../types/user.types'
import { tryCatch } from '../utils'
import ApiService from '../api/ibronevik.service'
import classesJson from '@/classes.json'

type ClassEntry = {
  name: string[]
  rule: {
    type: 'regex' | 'none' | null
    regex?: string
    ignore_case?: boolean
  }
  data?: {
    color?: string
    score?: number
    sourceType?: 'site' | 'program'
  }
}

const DETAILS = (classesJson as ClassEntry[]).map((entry): TUserDetails => {
  const ruleType = entry.rule?.type ?? 'none'
  const operator = ruleType === 'regex' ? 'regex' : 'none'
  return {
    name: entry.name,
    operator,
    rule: {
      type: ruleType,
      operator,
      ...(entry.rule?.regex ? { regex: entry.rule.regex } : {}),
      ...(entry.rule?.ignore_case ? { ignore_case: true } : {}),
    },
    data: {
      color: entry.data?.color ?? '#CCC',
      ...(entry.data?.score !== undefined ? { score: entry.data.score } : {}),
      ...(entry.data?.sourceType !== undefined ? { sourceType: entry.data.sourceType } : {}),
    },
    eff_typ: 'neutral',
  }
}) satisfies TUserDetails[]

interface TState {
  user: TUser | null
}

interface TStore extends TState {
  saveUserData: (user: TUser) => void
  getUser: () => Promise<void>
  editUser: (sendData: Partial<TUser> & { u_details?: TUser['u_details'] | any[][] }, u_id?: string) => Promise<void>
  saveCategories: (categories: TUserDetails[]) => Promise<void>
  deleteCategory: (payload: number | { ruleId?: string; name?: string }) => Promise<void>
  clearCategories: () => Promise<void>
}

const initialState: TState = {
  user: {
    u_id: '',
    u_email: '',
    u_name: '',
    u_middle: null,
    u_family: '',
    u_role: '',
    u_phone: '',
    u_photo: '',
    u_city: '',
    u_details: null,
  },
}

export const useUserStore = create(
  devtools(
    persist<TStore>(
      (set, get) => ({
        ...initialState,

        saveUserData: user => {
          set({ user: { ...user } })
        },

        getUser: () =>
          tryCatch({
            callback: async () => {
              // Сначала получаем auth_user для получения u_id
              const authResponse = await ApiService.getUser()
              const authUser = authResponse.data.auth_user

              if (!authUser?.u_id) {
                console.error('[getUser] u_id не найден в auth_user')
                throw new Error('User ID not found')
              }

              // Затем получаем полный профиль через /user/{u_id}, где есть u_city
              const { data } = await ApiService.getUser(authUser.u_id)

              // В ответе /user/{u_id} данные могут быть в:
              // - data.data.user[u_id] (полный профиль)
              // - data.user[u_id]
              // - data.auth_user
              let fullUser: any = null
              const dataAny = data as any

              if (dataAny.data && dataAny.data.user && dataAny.data.user[authUser.u_id]) {
                // Если данные в data.data.user[u_id] - это полный профиль с u_city
                fullUser = dataAny.data.user[authUser.u_id]
              } else if (data.user && data.user[authUser.u_id]) {
                // Если данные в data.user[u_id]
                fullUser = data.user[authUser.u_id]
              } else if (data.auth_user) {
                // Если данные в data.auth_user
                fullUser = data.auth_user
              } else {
                // Fallback на auth_user из первого запроса
                fullUser = authUser
              }

              // API возвращает u_details как объект с полем categories: { categories: [...] }
              // или как массив операций: [["=", ["categories"], [категории]]]
              // или как массив категорий напрямую (старый формат)
              // Инициализируем как null, чтобы различать "нет данных" и "пустой массив"
              let userDetails: TUserDetails[] | null = null

              if (fullUser.u_details) {
                // Если это объект с полем categories (API распарсил операции и вернул объект)
                if (
                  typeof fullUser.u_details === 'object' &&
                  !Array.isArray(fullUser.u_details) &&
                  'categories' in fullUser.u_details
                ) {
                  // API может вернуть categories как объект с числовыми ключами { "0": {...}, "1": {...} }
                  // или как массив [...]
                  if (Array.isArray(fullUser.u_details.categories)) {
                    // Это массив - используем как есть, даже если пустой
                    userDetails = fullUser.u_details.categories as TUserDetails[]
                  } else if (typeof fullUser.u_details.categories === 'object') {
                    // Это объект с числовыми ключами - конвертируем в массив
                    const categoriesObj = fullUser.u_details.categories as Record<string, TUserDetails>
                    const categoriesArray = Object.keys(categoriesObj)
                      .sort((a, b) => parseInt(a) - parseInt(b)) // Сортируем по числовым ключам
                      .map(key => categoriesObj[key])
                      .filter(cat => cat && typeof cat === 'object' && 'name' in cat && 'rule' in cat) // Фильтруем валидные

                    // Используем массив как есть, даже если пустой
                    userDetails = categoriesArray as TUserDetails[]
                  } else {
                    userDetails = DETAILS
                  }
                }
                // Если это массив операций: [["=", ["categories"], [категории]]]
                else if (Array.isArray(fullUser.u_details) && fullUser.u_details.length > 0) {
                  const firstElement = fullUser.u_details[0]

                  // Если это массив операций вида [["=", ["categories"], [категории]]]
                  if (
                    Array.isArray(firstElement) &&
                    firstElement.length >= 3 &&
                    (firstElement[0] === '=' || firstElement[0] === '+' || firstElement[0] === '-')
                  ) {
                    // Ищем операцию "=" с путем ["categories"]
                    const categoriesOp = fullUser.u_details.find(
                      (op: any) =>
                        Array.isArray(op) &&
                        op[0] === '=' &&
                        Array.isArray(op[1]) &&
                        op[1].length === 1 &&
                        op[1][0] === 'categories'
                    )

                    if (categoriesOp && Array.isArray(categoriesOp[2])) {
                      userDetails = categoriesOp[2] as TUserDetails[]
                    } else {
                      userDetails = DETAILS
                    }
                  }
                  // Если это массив категорий напрямую (старый формат для обратной совместимости)
                  else if (typeof firstElement === 'object' && 'name' in firstElement && 'rule' in firstElement) {
                    userDetails = fullUser.u_details as TUserDetails[]
                  } else {
                    userDetails = DETAILS
                  }
                } else {
                  userDetails = DETAILS
                }
              } else {
                userDetails = DETAILS
              }

              // Если userDetails все еще null (не было установлено), используем дефолтные
              if (userDetails === null) {
                userDetails = DETAILS
              }

              if (!userDetails || userDetails.length === 0) {
                userDetails = DETAILS
              }

              // Сохраняем текущий u_city из стора, если API его не вернул
              const currentUser = get().user
              const savedCity = currentUser?.u_city

              // Извлекаем position и department из u_details, если они есть
              let position: string | null = null
              let department: string | null = null

              if (fullUser.u_details && typeof fullUser.u_details === 'object' && !Array.isArray(fullUser.u_details)) {
                const details = fullUser.u_details as any
                // Извлекаем position и department, если они есть в объекте
                if ('position' in details) {
                  position = details.position || null
                }
                if ('department' in details) {
                  department = details.department || null
                }
              }

              // Формируем u_details как объект с categories, position и department
              const u_detailsObject: any = {
                categories: userDetails,
              }

              if (position !== null || position !== undefined) {
                u_detailsObject.position = position
              }
              if (department !== null || department !== undefined) {
                u_detailsObject.department = department
              }

              const user: TUser = {
                ...fullUser,
                u_details: u_detailsObject,
              }

              // ВАЖНО: Если API не вернул u_city, но он был сохранен локально, сохраняем его
              if (!user.u_city && savedCity) {
                user.u_city = savedCity
              }

              set({ user })
            },
            onError: async () => {
              set({ user: null })
            },
          }),

        editUser: (sendData, u_id) =>
          tryCatch({
            callback: async () => {
              // Отправляем данные на сервер
              // Обрабатываем u_details: если это массив операций, оставляем как есть
              // Если это объект, преобразуем в операции
              const dataToSend = { ...sendData }
              if (dataToSend.u_details) {
                // Если u_details - это массив операций, оставляем как есть
                if (Array.isArray(dataToSend.u_details)) {
                }
                // Если это объект, преобразуем в операции
                else if (typeof dataToSend.u_details === 'object') {
                  const detailsObj = dataToSend.u_details as any
                  const operations: any[] = []

                  // Если есть categories, добавляем операцию для них
                  if (detailsObj.categories && Array.isArray(detailsObj.categories)) {
                    operations.push(['=', ['categories'], detailsObj.categories])
                  }

                  // Если есть position, добавляем операцию для него
                  if ('position' in detailsObj) {
                    operations.push(['=', ['position'], detailsObj.position || null])
                  }

                  // Если есть department, добавляем операцию для него
                  if ('department' in detailsObj) {
                    operations.push(['=', ['department'], detailsObj.department || null])
                  }

                  if (operations.length > 0) {
                    dataToSend.u_details = operations
                  } else {
                    delete dataToSend.u_details
                  }
                }
              }

              const editResponse = await ApiService.editUser(dataToSend, u_id)

              // Проверяем, успешно ли сохранение
              // Парсим ответ, если это строка с JSON
              let responseData: any = editResponse?.data || editResponse
              if (typeof responseData === 'string') {
                try {
                  // Пытаемся найти JSON в строке (может быть с предупреждениями PHP)
                  const jsonMatch = responseData.match(/\{.*\}/s)
                  if (jsonMatch) {
                    responseData = JSON.parse(jsonMatch[0])
                  }
                } catch (e) {
                  console.warn('[editUser] Не удалось распарсить ответ как JSON:', e)
                }
              }

              if (responseData?.status === 'error') {
                console.error('[editUser] Ошибка при сохранении:', responseData)
                const errorMsg = Array.isArray(responseData.message)
                  ? responseData.message.join(', ')
                  : responseData.message || 'Ошибка при сохранении данных'
                throw new Error(errorMsg)
              }

              // Ждем немного, чтобы сервер успел обработать изменения
              await new Promise(resolve => setTimeout(resolve, 1000))

              // Перезагружаем полный профиль через /user/{u_id}, чтобы получить u_city
              if (!u_id) {
                throw new Error('User ID is required')
              }

              const { data } = await ApiService.getUser(u_id)
              const dataAny = data as any

              // В ответе /user/{u_id} данные могут быть в:
              // - data.data.user[u_id] (полный профиль)
              // - data.user[u_id]
              // - data.auth_user
              let fullUser: any = null

              if (dataAny.data && dataAny.data.user && dataAny.data.user[u_id]) {
                // Если данные в data.data.user[u_id] - это полный профиль с u_city
                fullUser = dataAny.data.user[u_id]
              } else if (data.user && data.user[u_id]) {
                // Если данные в data.user[u_id] - это полный профиль с u_city
                fullUser = data.user[u_id]
              } else if (data.auth_user) {
                // Если данные в data.auth_user
                fullUser = data.auth_user
              } else {
                // Fallback - используем текущего пользователя из стора и обновляем только отправленные поля
                const currentUser = get().user
                fullUser = currentUser ? { ...currentUser } : null
              }

              if (!fullUser) {
                console.error('[editUser] Не удалось получить данные пользователя')
                throw new Error('Failed to get user data')
              }

              // Получаем текущие категории из стора для fallback
              const currentUser = get().user
              const currentCategories =
                currentUser?.u_details &&
                typeof currentUser.u_details === 'object' &&
                !Array.isArray(currentUser.u_details) &&
                'categories' in currentUser.u_details
                  ? (currentUser.u_details as any).categories || []
                  : Array.isArray(currentUser?.u_details)
                    ? currentUser.u_details
                    : []

              // API возвращает u_details как объект с полем categories: { categories: [...] }
              // или как массив операций: [["=", ["categories"], [категории]]]
              // или как массив категорий напрямую (старый формат)
              let userDetails: TUserDetails[] = currentCategories // По умолчанию используем сохраненные

              if (fullUser.u_details) {
                // Если это объект с полем categories (API распарсил операции и вернул объект)
                if (
                  typeof fullUser.u_details === 'object' &&
                  !Array.isArray(fullUser.u_details) &&
                  fullUser.u_details.categories
                ) {
                  // API может вернуть categories как объект с числовыми ключами { "0": {...}, "1": {...} }
                  // или как массив [...]
                  if (Array.isArray(fullUser.u_details.categories)) {
                    // Это массив
                    if (fullUser.u_details.categories.length > 0) {
                      userDetails = fullUser.u_details.categories as TUserDetails[]
                    }
                  } else if (typeof fullUser.u_details.categories === 'object') {
                    // Это объект с числовыми ключами - конвертируем в массив
                    const categoriesObj = fullUser.u_details.categories as Record<string, TUserDetails>
                    const categoriesArray = Object.keys(categoriesObj)
                      .sort((a, b) => parseInt(a) - parseInt(b)) // Сортируем по числовым ключам
                      .map(key => categoriesObj[key])
                      .filter(cat => cat && typeof cat === 'object' && 'name' in cat && 'rule' in cat) // Фильтруем валидные

                    if (categoriesArray.length > 0) {
                      userDetails = categoriesArray as TUserDetails[]
                    }
                  }
                }
                // Если это массив операций: [["=", ["categories"], [категории]]]
                else if (Array.isArray(fullUser.u_details) && fullUser.u_details.length > 0) {
                  const firstElement = fullUser.u_details[0]

                  // Если это массив операций вида [["=", ["categories"], [категории]]]
                  if (
                    Array.isArray(firstElement) &&
                    firstElement.length >= 3 &&
                    (firstElement[0] === '=' || firstElement[0] === '+' || firstElement[0] === '-')
                  ) {
                    // Ищем операцию "=" с путем ["categories"]
                    const categoriesOp = fullUser.u_details.find(
                      (op: any) =>
                        Array.isArray(op) &&
                        op[0] === '=' &&
                        Array.isArray(op[1]) &&
                        op[1].length === 1 &&
                        op[1][0] === 'categories'
                    )

                    if (categoriesOp && Array.isArray(categoriesOp[2])) {
                      userDetails = categoriesOp[2] as TUserDetails[]
                    }
                  }
                  // Если это массив категорий напрямую (старый формат)
                  else if (typeof firstElement === 'object' && 'name' in firstElement && 'rule' in firstElement) {
                    userDetails = fullUser.u_details as TUserDetails[]
                  }
                }
              }

              // Извлекаем position и department из u_details, если они есть
              let position: string | null = null
              let department: string | null = null

              if (fullUser.u_details && typeof fullUser.u_details === 'object' && !Array.isArray(fullUser.u_details)) {
                const details = fullUser.u_details as any
                if ('position' in details) {
                  position = details.position || null
                }
                if ('department' in details) {
                  department = details.department || null
                }
              }

              // Формируем u_details как объект с categories, position и department
              const u_detailsObject: any = {
                categories: userDetails,
              }

              if (position !== null && position !== undefined) {
                u_detailsObject.position = position
              }
              if (department !== null && department !== undefined) {
                u_detailsObject.department = department
              }

              const updatedUser: TUser = {
                ...fullUser,
                u_details: u_detailsObject,
              }

              // ВАЖНО: Если API не вернул u_city, но мы его отправляли, сохраняем локально
              if (sendData.u_city !== undefined && !updatedUser.u_city) {
                updatedUser.u_city = sendData.u_city as string | null
              } else if (sendData.u_city !== undefined && updatedUser.u_city !== sendData.u_city) {
                // Если API вернул другое значение, используем отправленное (так как мы только что его сохранили)
                updatedUser.u_city = sendData.u_city as string | null
              }

              // Проверяем, сохранились ли данные
              if (sendData.u_phone && updatedUser.u_phone !== sendData.u_phone) {
                console.warn(
                  '[editUser] ВНИМАНИЕ: u_phone не сохранился! Отправлено:',
                  sendData.u_phone,
                  'Получено:',
                  updatedUser.u_phone
                )
              }
              if (sendData.u_city && updatedUser.u_city !== sendData.u_city) {
                console.warn(
                  '[editUser] ВНИМАНИЕ: u_city не сохранился! Отправлено:',
                  sendData.u_city,
                  'Получено:',
                  updatedUser.u_city
                )
              }

              set({ user: updatedUser })
            },
            onError: error => {
              console.error('[editUser] Ошибка при редактировании пользователя:', error)
              throw error
            },
          }),

        saveCategories: categories =>
          tryCatch({
            callback: async () => {
              const user = get().user as TUser

              if (!user?.u_id) {
                throw new Error('User ID not found')
              }

              // Проверяем, что categories - это массив
              if (!Array.isArray(categories)) {
                console.error('[saveCategories] categories не является массивом:', categories)
                throw new Error('Categories must be an array')
              }

              // Валидируем и нормализуем каждую категорию
              const validCategories = categories
                .map((cat, index) => {
                  if (!cat || typeof cat !== 'object') {
                    console.warn(`[saveCategories] Категория ${index} не является объектом:`, cat)
                    return null
                  }

                  // Проверяем обязательные поля
                  if (!Array.isArray(cat.name) || cat.name.length === 0) {
                    console.warn(`[saveCategories] Категория ${index} без name:`, cat)
                    return null
                  }

                  if (!cat.rule || typeof cat.rule !== 'object') {
                    console.warn(`[saveCategories] Категория ${index} без rule:`, cat)
                    return null
                  }

                  if (!cat.eff_typ || !['productive', 'neutral', 'distracting'].includes(cat.eff_typ)) {
                    console.warn(`[saveCategories] Категория ${index} с невалидным eff_typ:`, cat)
                    return null
                  }

                  // Нормализуем rule - убеждаемся, что type правильный
                  // Определяем type: если есть regex, то 'regex', иначе 'none'
                  const ruleType =
                    cat.rule.regex && cat.rule.regex.trim()
                      ? 'regex'
                      : cat.rule.type === 'regex' && !cat.rule.regex
                        ? 'none'
                        : cat.rule.type || 'none'

                  const normalizedCat: any = {
                    name: cat.name,
                    operator: ruleType, // API требует operator на верхнем уровне элемента
                    rule: {
                      type: ruleType,
                      operator: ruleType, // API требует поле operator в rule (должно совпадать с type)
                    },
                    eff_typ: cat.eff_typ,
                  }

                  // Добавляем regex только если type = 'regex' и regex не пустой
                  if (normalizedCat.rule.type === 'regex' && cat.rule.regex && cat.rule.regex.trim()) {
                    normalizedCat.rule.regex = cat.rule.regex.trim()
                  }

                  // НЕ добавляем regex если type = 'none' (важно для API)
                  // Если type = 'none', rule должен содержать только type

                  // Добавляем ignore_case только если есть и type = 'regex'
                  if (normalizedCat.rule.type === 'regex' && cat.rule.ignore_case !== undefined) {
                    normalizedCat.rule.ignore_case = Boolean(cat.rule.ignore_case)
                  }

                  // Добавляем data если есть
                  if (cat.data) {
                    normalizedCat.data = cat.data
                  } else {
                    // Добавляем дефолтный data с цветом
                    normalizedCat.data = {
                      color: cat.eff_typ === 'productive' ? '#0F0' : cat.eff_typ === 'distracting' ? '#F33' : '#CCC',
                    }
                  }

                  return normalizedCat
                })
                .filter(cat => cat !== null)

              // Проверяем, что есть хотя бы одна валидная категория
              if (validCategories.length === 0) {
                console.warn('[saveCategories] Нет валидных категорий для сохранения')
                throw new Error('Нет валидных категорий для сохранения. Проверьте формат данных.')
              }

              // Сохраняем категории в u_details пользователя
              // API ожидает u_details как массив операций: [["=", ["ключи"], значение]]
              // Используем путь ["categories"] для хранения категорий
              const u_detailsOperations = [['=', ['categories'], validCategories]]

              try {
                await ApiService.editUser({ u_details: u_detailsOperations as any }, user.u_id)
                await get().getUser()
              } catch (error: any) {
                console.error('[saveCategories] Ошибка при сохранении категорий:', error)
                // Парсим ошибку для более понятного сообщения
                const errorMessage = error?.message || error?.data?.message || 'Ошибка при сохранении настроек'
                throw new Error(Array.isArray(errorMessage) ? errorMessage.join(', ') : errorMessage)
              }
            },
          }),

        deleteCategory: payload =>
          tryCatch({
            callback: async () => {
              const user = get().user as TUser

              if (!user?.u_id) {
                throw new Error('User ID not found')
              }
              // Извлекаем категории из u_details (может быть объектом с полем categories или массивом)
              let currentCategories: TUserDetails[] = []

              if (user.u_details) {
                // Если u_details - это объект с полем categories
                if (
                  typeof user.u_details === 'object' &&
                  !Array.isArray(user.u_details) &&
                  'categories' in user.u_details
                ) {
                  const categories = (user.u_details as any).categories
                  if (Array.isArray(categories)) {
                    currentCategories = categories
                  } else if (typeof categories === 'object' && categories !== null) {
                    // Если categories - это объект с числовыми ключами, преобразуем в массив
                    currentCategories = Object.values(categories)
                  }
                }
                // Если u_details - это массив категорий (старый формат)
                else if (Array.isArray(user.u_details)) {
                  currentCategories = user.u_details
                }
              }

              let index = -1

              if (typeof payload === 'number') {
                index = payload
              } else {
                const { ruleId, name } = payload || {}
                if (ruleId) {
                  index = currentCategories.findIndex((cat: any) => cat?.data?.ruleId === ruleId)
                }
                if (index === -1 && name) {
                  index = currentCategories.findIndex((cat: any) => {
                    if (!cat?.name) return false
                    const lastName = Array.isArray(cat.name) ? cat.name[cat.name.length - 1] : cat.name
                    return lastName === name
                  })
                }
              }

              // Проверяем, что индекс валиден
              if (index < 0 || index >= currentCategories.length) {
                console.error('[deleteCategory] Невалидный индекс:', index, 'Длина массива:', currentCategories.length)
                throw new Error(`Invalid category index: ${index}`)
              }

              // API не разрешает удаление по пути ["categories", index] - возвращает "allowed data not found"
              // Используем операцию "=" для перезаписи всего массива категорий без удаленного элемента
              const updatedCategories = currentCategories.filter((_, i) => i !== index)

              // Отправляем операцию перезаписи: ["=", ["categories"], updatedCategories]
              const u_detailsOperations = [['=', ['categories'], updatedCategories]]

              await ApiService.editUser({ u_details: u_detailsOperations }, user.u_id)
              await get().getUser()
            },
            onError: error => {
              console.error('[deleteCategory] Ошибка при удалении категории:', error)
              throw error
            },
          }),

        clearCategories: () =>
          tryCatch({
            callback: async () => {
              const user = get().user as TUser

              if (!user?.u_id) {
                throw new Error('User ID not found')
              }

              // Получаем текущие категории
              const currentCategories =
                user.u_details && 'categories' in user.u_details && Array.isArray(user.u_details.categories)
                  ? (user.u_details.categories as TUserDetails[])
                  : Array.isArray(user.u_details)
                    ? user.u_details
                    : []

              // Если категорий нет, просто обновляем локальное состояние
              if (currentCategories.length === 0) {
                set({ user: { ...user, u_details: { categories: [] } } })
                return
              }

              // Удаляем категории по одной, начиная с конца (чтобы индексы не сбивались)
              // Каждая категория удаляется через API - deleteCategory вызывает ApiService.editUser
              for (let i = currentCategories.length - 1; i >= 0; i--) {
                try {
                  // Получаем актуальные категории перед удалением (после предыдущих удалений)
                  const currentUser = get().user as TUser
                  const currentCats =
                    currentUser.u_details &&
                    'categories' in currentUser.u_details &&
                    Array.isArray(currentUser.u_details.categories)
                      ? (currentUser.u_details.categories as TUserDetails[])
                      : Array.isArray(currentUser.u_details)
                        ? currentUser.u_details
                        : []

                  // Всегда удаляем последнюю категорию (индекс = длина - 1)
                  const indexToDelete = currentCats.length - 1

                  if (indexToDelete >= 0 && indexToDelete < currentCats.length) {
                    // Отправляем операцию перезаписи без последней категории
                    const updatedCategories = currentCats.filter((_, idx) => idx !== indexToDelete)
                    const u_detailsOperations = [['=', ['categories'], updatedCategories]]

                    // ОТПРАВЛЯЕМ НА БЭКЕНД - категория удаляется на сервере
                    await ApiService.editUser({ u_details: u_detailsOperations as any }, user.u_id)

                    // Обновляем локальное состояние
                    set({ user: { ...currentUser, u_details: { categories: updatedCategories } } })

                    // Небольшая задержка между удалениями
                    if (i > 0) {
                      await new Promise(resolve => setTimeout(resolve, 200))
                    }
                  }
                } catch (error) {
                  console.warn(`[clearCategories] Ошибка при удалении категории ${i}:`, error)
                  // Продолжаем удаление остальных категорий
                }
              }

              // Обновляем данные из API после очистки, чтобы убедиться что все удалено на бэкенде
              await get().getUser()
            },
            onError: error => {
              console.error('[clearCategories] Ошибка при очистке категорий:', error)
              throw error
            },
          }),
      }),
      {
        name: 'user-storage',
        // @ts-expect-error - Zustand persist partialize type inference issue
        partialize: (state: TStore) => ({
          user: state.user, // Сохраняем данные пользователя, включая u_city
          // subscription не сохраняем — всегда используем свежие данные с бэкенда
        }),
      }
    )
  )
)
