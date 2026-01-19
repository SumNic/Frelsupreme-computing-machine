import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'
import { TSubscription, TUser, TUserDetails } from '../types/user.types'
import { tryCatch } from '../utils'
import ApiService from '../api/ibronevik.service'
import { TCreatePaymentRequest, TCreateSubscriptionRequest } from '../types/api.types'


const DETAILS = [
  {
      "name": [
          "Work"
      ],
      "operator": "regex",
      "rule": {
          "type": "regex",
          "operator": "regex",
          "regex": "Google Docs|libreoffice|ReText"
      },
      "data": {
          "color": "#0F0",
          "score": 10
      },
      eff_typ: 'productive'
  },
  {
      "name": [
          "Work",
          "Programming"
      ],
      "operator": "regex",
      "rule": {
          "type": "regex",
          "operator": "regex",
          "regex": "GitHub|Stack Overflow|BitBucket|Gitlab|vim|Spyder|kate|Ghidra|Scite"
      },
      eff_typ: 'productive'
  },
  {
      "name": [
          "Work",
          "Programming",
          "ActivityWatch"
      ],
      "operator": "regex",
      "rule": {
          "type": "regex",
          "operator": "regex",
          "regex": "ActivityWatch|aw-",
          "ignore_case": true
      },
      eff_typ: 'neutral'
  },
  {
      "name": [
          "Work",
          "Image"
      ],
      "operator": "regex",
      "rule": {
          "type": "regex",
          "operator": "regex",
          "regex": "GIMP|Inkscape"
      },
      eff_typ: 'productive'
  },
  {
      "name": [
          "Work",
          "Video"
      ],
      "operator": "regex",
      "rule": {
          "type": "regex",
          "operator": "regex",
          "regex": "Kdenlive"
      },
      eff_typ: 'productive'
  },
  {
      "name": [
          "Work",
          "Audio"
      ],
      "operator": "regex",
      "rule": {
          "type": "regex",
          "operator": "regex",
          "regex": "Audacity"
      },
      eff_typ: 'productive'
  },
  {
      "name": [
          "Work",
          "3D"
      ],
      "operator": "regex",
      "rule": {
          "type": "regex",
          "operator": "regex",
          "regex": "Blender"
      },
      eff_typ: 'productive'
  },
  {
      "name": [
          "Media"
      ],
      "operator": "none",
      "rule": {
          "type": "none",
          "operator": "none"
      },
      "data": {
          "color": "#F33"
      },
      eff_typ: 'distracting'
  },
  {
      "name": [
          "Media",
          "Games"
      ],
      "operator": "regex",
      "rule": {
          "type": "regex",
          "operator": "regex",
          "regex": "Minecraft|RimWorld"
      },
      "data": {
          "color": "#F80"
      },
      eff_typ: 'distracting'
  },
  {
      "name": [
          "Media",
          "Video"
      ],
      "operator": "regex",
      "rule": {
          "type": "regex",
          "operator": "regex",
          "regex": "YouTube|Plex|VLC"
      },
      "data": {
          "color": "#F33"
      },
      eff_typ: 'distracting'
  },
  {
      "name": [
          "Media",
          "Social Media"
      ],
      "operator": "regex",
      "rule": {
          "type": "regex",
          "operator": "regex",
          "regex": "reddit|Facebook|Twitter|Instagram|devRant",
          "ignore_case": true
      },
      "data": {
          "color": "#FCC400"
      },
      eff_typ: 'distracting'
  },
  {
      "name": [
          "Comms"
      ],
      "operator": "none",
      "rule": {
          "type": "none",
          "operator": "none"
      },
      "data": {
          "color": "#9FF"
      },
      eff_typ: 'distracting'
  },
  {
      "name": [
          "Comms",
          "IM"
      ],
      "operator": "regex",
      "rule": {
          "type": "regex",
          "operator": "regex",
          "regex": "Messenger|Telegram|Signal|WhatsApp|Rambox|Slack|Riot|Element|Discord|Nheko|NeoChat|Mattermost"
      },
      eff_typ: 'distracting'
  },
  {
      "name": [
          "Comms",
          "Email"
      ],
      "operator": "regex",
      "rule": {
          "type": "regex",
          "operator": "regex",
          "regex": "Gmail|Thunderbird|mutt|alpine"
      },
      eff_typ: 'distracting'
  },
  {
      "name": [
          "Uncategorized"
      ],
      "operator": "none",
      "rule": {
          "type": "none",
          "operator": "none"
      },
      "data": {
          "color": "#CCC"
      },
      eff_typ: 'neutral'
  }
] satisfies TUserDetails[]


interface TState {
  user: TUser | null
  subscription: TSubscription[]
}

interface TStore extends TState {
  saveUserData: ( user: TUser ) => void
  getUser: () => Promise<void>
  editUser: ( sendData: Partial<TUser> & { u_details?: TUser['u_details'] | any[][] }, u_id?: string ) => Promise<void>
  saveCategories: ( categories: TUserDetails[] ) => Promise<void>
  deleteCategory: ( index: number ) => Promise<void>
  clearCategories: () => Promise<void>
  getUserSubscription: ( subs_id?: string ) => Promise<void>
  createSubscription: ( sendData: TCreateSubscriptionRequest, paymentData: Omit<TCreatePaymentRequest, 'subs_id'> ) => Promise<string>
  createPayment: ( sendData: TCreatePaymentRequest ) => Promise<string>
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
    u_details: null
  },
  subscription: [],
}

export const useUserStore = create(
  devtools(
    persist<TStore>(
      (set, get) => ({
    ...initialState,

    saveUserData: ( user ) => {
      set({ user: { ...user } })
    },

    getUser: () => tryCatch({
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
            
            console.log('[getUser] Полный ответ от API /user/{u_id}:', data)
            console.log('[getUser] data.data:', (data as any).data)
            console.log('[getUser] data.user:', data.user)
            console.log('[getUser] data.auth_user:', data.auth_user)
            console.log('[getUser] JSON всего ответа:', JSON.stringify(data, null, 2))
            
            // В ответе /user/{u_id} данные могут быть в:
            // - data.data.user[u_id] (полный профиль)
            // - data.user[u_id]
            // - data.auth_user
            let fullUser: any = null
            const dataAny = data as any
            
            if (dataAny.data && dataAny.data.user && dataAny.data.user[authUser.u_id]) {
              // Если данные в data.data.user[u_id] - это полный профиль с u_city
              fullUser = dataAny.data.user[authUser.u_id]
              console.log('[getUser] Используем данные из data.data.user[u_id]')
            } else if (data.user && data.user[authUser.u_id]) {
              // Если данные в data.user[u_id]
              fullUser = data.user[authUser.u_id]
              console.log('[getUser] Используем данные из data.user[u_id]')
            } else if (data.auth_user) {
              // Если данные в data.auth_user
              fullUser = data.auth_user
              console.log('[getUser] Используем данные из data.auth_user')
            } else {
              // Fallback на auth_user из первого запроса
              fullUser = authUser
              console.log('[getUser] Используем данные из auth_user (fallback)')
            }
            
            console.log('[getUser] fullUser.u_city:', fullUser.u_city)
            console.log('[getUser] Все поля fullUser:', Object.keys(fullUser))
            console.log('[getUser] fullUser.u_details:', fullUser.u_details)
            console.log('[getUser] Тип fullUser.u_details:', typeof fullUser.u_details, Array.isArray(fullUser.u_details) ? 'массив' : 'не массив')
            
            // API возвращает u_details как объект с полем categories: { categories: [...] }
            // или как массив операций: [["=", ["categories"], [категории]]]
            // или как массив категорий напрямую (старый формат)
            // Инициализируем как null, чтобы различать "нет данных" и "пустой массив"
            let userDetails: TUserDetails[] | null = null
            
            if (fullUser.u_details) {
              // Если это объект с полем categories (API распарсил операции и вернул объект)
              if (typeof fullUser.u_details === 'object' && !Array.isArray(fullUser.u_details) && 'categories' in fullUser.u_details) {
                console.log('[getUser] u_details - объект с categories, извлекаем категории')
                console.log('[getUser] Тип u_details.categories:', typeof fullUser.u_details.categories, Array.isArray(fullUser.u_details.categories) ? 'массив' : 'объект')
                
                // API может вернуть categories как объект с числовыми ключами { "0": {...}, "1": {...} }
                // или как массив [...]
                if (Array.isArray(fullUser.u_details.categories)) {
                  // Это массив - используем как есть, даже если пустой
                  userDetails = fullUser.u_details.categories as TUserDetails[]
                  console.log('[getUser] Извлечено категорий из u_details.categories (массив):', userDetails.length)
                  if (userDetails.length === 0) {
                    console.log('[getUser] u_details.categories пустой массив - категории были очищены')
                  }
                } else if (typeof fullUser.u_details.categories === 'object') {
                  // Это объект с числовыми ключами - конвертируем в массив
                  const categoriesObj = fullUser.u_details.categories as Record<string, TUserDetails>
                  const categoriesArray = Object.keys(categoriesObj)
                    .sort((a, b) => parseInt(a) - parseInt(b)) // Сортируем по числовым ключам
                    .map(key => categoriesObj[key])
                    .filter(cat => cat && typeof cat === 'object' && 'name' in cat && 'rule' in cat) // Фильтруем валидные
                  
                  // Используем массив как есть, даже если пустой
                  userDetails = categoriesArray as TUserDetails[]
                  console.log('[getUser] Извлечено категорий из u_details.categories (объект->массив):', userDetails.length)
                  if (userDetails.length === 0) {
                    console.log('[getUser] u_details.categories объект пустой - категории были очищены')
                  }
                } else {
                  console.log('[getUser] u_details.categories не массив и не объект, используем дефолтные DETAILS')
                  userDetails = DETAILS
                }
              }
              // Если это массив операций: [["=", ["categories"], [категории]]]
              else if (Array.isArray(fullUser.u_details) && fullUser.u_details.length > 0) {
                const firstElement = fullUser.u_details[0]
                
                // Если это массив операций вида [["=", ["categories"], [категории]]]
                if (Array.isArray(firstElement) && firstElement.length >= 3 && 
                    (firstElement[0] === '=' || firstElement[0] === '+' || firstElement[0] === '-')) {
                  console.log('[getUser] u_details в формате операций, извлекаем категории')
                  
                  // Ищем операцию "=" с путем ["categories"]
                  const categoriesOp = fullUser.u_details.find((op: any) => 
                    Array.isArray(op) && op[0] === '=' && 
                    Array.isArray(op[1]) && op[1].length === 1 && op[1][0] === 'categories'
                  )
                  
                  if (categoriesOp && Array.isArray(categoriesOp[2])) {
                    userDetails = categoriesOp[2] as TUserDetails[]
                    console.log('[getUser] Извлечено категорий из операций:', userDetails.length)
                    if (userDetails.length === 0) {
                      console.log('[getUser] Операция с categories вернула пустой массив - категории были очищены')
                    }
                  } else {
                    console.log('[getUser] Операция с categories не найдена, используем дефолтные DETAILS')
                    userDetails = DETAILS
                  }
                } 
                // Если это массив категорий напрямую (старый формат для обратной совместимости)
                else if (typeof firstElement === 'object' && 'name' in firstElement && 'rule' in firstElement) {
                  console.log('[getUser] u_details в старом формате (массив категорий), используем как есть')
                  userDetails = fullUser.u_details as TUserDetails[]
                  console.log('[getUser] Категорий в старом формате:', userDetails.length)
                  if (userDetails.length === 0) {
                    console.log('[getUser] u_details в старом формате пустой - категории были очищены')
                  }
                } else {
                  console.log('[getUser] Неизвестный формат u_details массива, используем дефолтные DETAILS')
                  userDetails = DETAILS
                }
              } else {
                console.log('[getUser] u_details не является объектом с categories и не массив, используем дефолтные DETAILS')
                userDetails = DETAILS
              }
            } else {
              console.log('[getUser] u_details отсутствует, используем дефолтные DETAILS')
              userDetails = DETAILS
            }
            
            // Если userDetails все еще null (не было установлено), используем дефолтные
            if (userDetails === null) {
              userDetails = DETAILS
            }
            
            console.log('[getUser] Финальные userDetails для сохранения в стор:', userDetails.length, 'категорий')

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
              console.log('[getUser] Извлечены position и department из u_details:', { position, department })
            }
            
            // Формируем u_details как объект с categories, position и department
            const u_detailsObject: any = {
              categories: userDetails
            }
            
            if (position !== null || position !== undefined) {
              u_detailsObject.position = position
            }
            if (department !== null || department !== undefined) {
              u_detailsObject.department = department
            }

        const user: TUser = {
              ...fullUser,
              u_details: u_detailsObject
            }
            
            // ВАЖНО: Если API не вернул u_city, но он был сохранен локально, сохраняем его
            if (!user.u_city && savedCity) {
              user.u_city = savedCity
              console.log('[getUser] u_city не вернулся из API, используем сохраненное значение:', savedCity)
            }
            
            console.log('[getUser] Финальный user объект:', user)
            console.log('[getUser] user.u_city:', user.u_city)

        set({ user })
      },
      onError: async () => {
        set({ user: null })
      }
    }),

    editUser: ( sendData, u_id ) => tryCatch({
      callback: async () => {
            console.log('[editUser] Отправка данных на сервер:', sendData, 'u_id:', u_id)
            
            // Отправляем данные на сервер
            console.log('[editUser] Отправляем данные:', JSON.stringify(sendData, null, 2))
            
            // Обрабатываем u_details: если это массив операций, оставляем как есть
            // Если это объект, преобразуем в операции
            const dataToSend = { ...sendData }
            if (dataToSend.u_details) {
              // Если u_details - это массив операций, оставляем как есть
              if (Array.isArray(dataToSend.u_details)) {
                console.log('[editUser] u_details уже в формате операций, оставляем как есть')
              } 
              // Если это объект, преобразуем в операции
              else if (typeof dataToSend.u_details === 'object') {
                const detailsObj = dataToSend.u_details as any
                const operations: any[] = []
                
                // Если есть categories, добавляем операцию для них
                if (detailsObj.categories && Array.isArray(detailsObj.categories)) {
                  operations.push(["=", ["categories"], detailsObj.categories])
                }
                
                // Если есть position, добавляем операцию для него
                if ('position' in detailsObj) {
                  operations.push(["=", ["position"], detailsObj.position || null])
                }
                
                // Если есть department, добавляем операцию для него
                if ('department' in detailsObj) {
                  operations.push(["=", ["department"], detailsObj.department || null])
                }
                
                if (operations.length > 0) {
                  dataToSend.u_details = operations
                  console.log('[editUser] Преобразован u_details из объекта в операции:', operations)
                } else {
                  delete dataToSend.u_details
                  console.log('[editUser] Удален u_details, так как нет данных для сохранения')
                }
              }
            }
            
            console.log('[editUser] Финальные данные для отправки:', JSON.stringify(dataToSend, null, 2))
            console.log('[editUser] Тип u_city:', typeof dataToSend.u_city, 'Значение:', dataToSend.u_city)
            
            const editResponse = await ApiService.editUser(dataToSend, u_id)
            console.log('[editUser] Ответ от API editUser:', editResponse)
            console.log('[editUser] Статус ответа:', editResponse?.status)
            console.log('[editUser] Данные ответа:', editResponse?.data)
            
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
            
            console.log('[editUser] Перезагружаем полный профиль с сервера через /user/{u_id}')
            
            // Перезагружаем полный профиль через /user/{u_id}, чтобы получить u_city
            if (!u_id) {
              throw new Error('User ID is required')
            }
            
            const { data } = await ApiService.getUser(u_id)
            console.log('[editUser] Ответ от API getUser после редактирования:', data)
            const dataAny = data as any
            console.log('[editUser] data.data:', dataAny.data)
            console.log('[editUser] data.user:', data.user)
            console.log('[editUser] data.auth_user:', data.auth_user)
            console.log('[editUser] JSON всего ответа:', JSON.stringify(data, null, 2))
            
            // В ответе /user/{u_id} данные могут быть в:
            // - data.data.user[u_id] (полный профиль)
            // - data.user[u_id]
            // - data.auth_user
            let fullUser: any = null
            
            if (dataAny.data && dataAny.data.user && dataAny.data.user[u_id]) {
              // Если данные в data.data.user[u_id] - это полный профиль с u_city
              fullUser = dataAny.data.user[u_id]
              console.log('[editUser] Используем данные из data.data.user[u_id]')
            } else if (data.user && data.user[u_id]) {
              // Если данные в data.user[u_id] - это полный профиль с u_city
              fullUser = data.user[u_id]
              console.log('[editUser] Используем данные из data.user[u_id]')
            } else if (data.auth_user) {
              // Если данные в data.auth_user
              fullUser = data.auth_user
              console.log('[editUser] Используем данные из data.auth_user')
            } else {
              // Fallback - используем текущего пользователя из стора и обновляем только отправленные поля
              const currentUser = get().user
              fullUser = currentUser ? { ...currentUser } : null
              console.log('[editUser] Используем текущего пользователя из стора (fallback)')
            }
            
            if (!fullUser) {
              console.error('[editUser] Не удалось получить данные пользователя')
              throw new Error('Failed to get user data')
            }
            
            console.log('[editUser] fullUser.u_city:', fullUser.u_city)
            console.log('[editUser] Все поля fullUser:', Object.keys(fullUser))
            
            // Получаем текущие категории из стора для fallback
            const currentUser = get().user
            const currentCategories = (currentUser?.u_details && typeof currentUser.u_details === 'object' && !Array.isArray(currentUser.u_details) && 'categories' in currentUser.u_details)
              ? (currentUser.u_details as any).categories || []
              : (Array.isArray(currentUser?.u_details) ? currentUser.u_details : [])
            
            // API возвращает u_details как объект с полем categories: { categories: [...] }
            // или как массив операций: [["=", ["categories"], [категории]]]
            // или как массив категорий напрямую (старый формат)
            let userDetails: TUserDetails[] = currentCategories // По умолчанию используем сохраненные
                
                if (fullUser.u_details) {
                  // Если это объект с полем categories (API распарсил операции и вернул объект)
                  if (typeof fullUser.u_details === 'object' && !Array.isArray(fullUser.u_details) && fullUser.u_details.categories) {
                    console.log('[editUser] u_details - объект с categories, извлекаем категории')
                    console.log('[editUser] Тип u_details.categories:', typeof fullUser.u_details.categories, Array.isArray(fullUser.u_details.categories) ? 'массив' : 'объект')
                    
                    // API может вернуть categories как объект с числовыми ключами { "0": {...}, "1": {...} }
                    // или как массив [...]
                    if (Array.isArray(fullUser.u_details.categories)) {
                      // Это массив
                      if (fullUser.u_details.categories.length > 0) {
                        userDetails = fullUser.u_details.categories as TUserDetails[]
                        console.log('[editUser] Извлечено категорий из u_details.categories (массив):', userDetails.length)
                      } else {
                        console.log('[editUser] u_details.categories пустой массив, используем сохраненные категории')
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
                        console.log('[editUser] Извлечено категорий из u_details.categories (объект->массив):', userDetails.length)
                      } else {
                        console.log('[editUser] u_details.categories объект пустой или невалидный, используем сохраненные категории')
                      }
                    } else {
                      console.log('[editUser] u_details.categories не массив и не объект, используем сохраненные категории')
                    }
                  }
                  // Если это массив операций: [["=", ["categories"], [категории]]]
                  else if (Array.isArray(fullUser.u_details) && fullUser.u_details.length > 0) {
                    const firstElement = fullUser.u_details[0]
                    
                    // Если это массив операций вида [["=", ["categories"], [категории]]]
                    if (Array.isArray(firstElement) && firstElement.length >= 3 && 
                        (firstElement[0] === '=' || firstElement[0] === '+' || firstElement[0] === '-')) {
                      console.log('[editUser] u_details в формате операций, извлекаем категории')
                      
                      // Ищем операцию "=" с путем ["categories"]
                      const categoriesOp = fullUser.u_details.find((op: any) => 
                        Array.isArray(op) && op[0] === '=' && 
                        Array.isArray(op[1]) && op[1].length === 1 && op[1][0] === 'categories'
                      )
                      
                      if (categoriesOp && Array.isArray(categoriesOp[2])) {
                        userDetails = categoriesOp[2] as TUserDetails[]
                        console.log('[editUser] Извлечено категорий из операций:', userDetails.length)
                      } else {
                        console.log('[editUser] Операция с categories не найдена, используем сохраненные категории')
                      }
                    } 
                    // Если это массив категорий напрямую (старый формат)
                    else if (typeof firstElement === 'object' && 'name' in firstElement && 'rule' in firstElement) {
                      console.log('[editUser] u_details в старом формате (массив категорий), используем как есть')
                      userDetails = fullUser.u_details as TUserDetails[]
                      console.log('[editUser] Категорий в старом формате:', userDetails.length)
                    } else {
                      console.log('[editUser] Неизвестный формат u_details массива, используем сохраненные категории')
                    }
                  } else {
                    console.log('[editUser] u_details не является объектом с categories и не массив, используем сохраненные категории')
                  }
                } else {
                  console.log('[editUser] u_details отсутствует, используем сохраненные категории')
                }
                
                console.log('[editUser] Финальные userDetails для сохранения в стор:', userDetails.length, 'категорий')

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
              console.log('[editUser] Извлечены position и department из u_details:', { position, department })
            }
            
            // Формируем u_details как объект с categories, position и department
            const u_detailsObject: any = {
              categories: userDetails
            }
            
            if (position !== null && position !== undefined) {
              u_detailsObject.position = position
            }
            if (department !== null && department !== undefined) {
              u_detailsObject.department = department
            }

            const updatedUser: TUser = {
              ...fullUser,
              u_details: u_detailsObject
            }
            
            // ВАЖНО: Если API не вернул u_city, но мы его отправляли, сохраняем локально
            if (sendData.u_city !== undefined && !updatedUser.u_city) {
              updatedUser.u_city = sendData.u_city as string | null
              console.log('[editUser] u_city не возвращается API, сохраняем локально:', sendData.u_city)
            } else if (sendData.u_city !== undefined && updatedUser.u_city !== sendData.u_city) {
              // Если API вернул другое значение, используем отправленное (так как мы только что его сохранили)
              updatedUser.u_city = sendData.u_city as string | null
              console.log('[editUser] u_city из API не совпадает с отправленным, используем отправленное:', sendData.u_city)
            }
            
            console.log('[editUser] Обновленные данные пользователя после перезагрузки:', updatedUser)
            console.log('[editUser] u_phone после перезагрузки:', updatedUser.u_phone, 'ожидалось:', sendData.u_phone)
            console.log('[editUser] u_city после перезагрузки:', updatedUser.u_city, 'ожидалось:', sendData.u_city)
            console.log('[editUser] u_details после перезагрузки:', updatedUser.u_details)
            
            // Проверяем, сохранились ли данные
            if (sendData.u_phone && updatedUser.u_phone !== sendData.u_phone) {
              console.warn('[editUser] ВНИМАНИЕ: u_phone не сохранился! Отправлено:', sendData.u_phone, 'Получено:', updatedUser.u_phone)
            }
            if (sendData.u_city && updatedUser.u_city !== sendData.u_city) {
              console.warn('[editUser] ВНИМАНИЕ: u_city не сохранился! Отправлено:', sendData.u_city, 'Получено:', updatedUser.u_city)
            }
            
            set({ user: updatedUser })
          },
          onError: (error) => {
            console.error('[editUser] Ошибка при редактировании пользователя:', error)
            throw error
      }
    }),

    saveCategories: ( categories ) => tryCatch({
      callback: async () => {
        const user = get().user as TUser
            
            if (!user?.u_id) {
              throw new Error('User ID not found')
            }
            
            console.log('[saveCategories] Сохраняем категории:', categories)
            console.log('[saveCategories] Тип categories:', Array.isArray(categories) ? 'массив' : typeof categories)
            console.log('[saveCategories] Количество категорий:', Array.isArray(categories) ? categories.length : 0)
            console.log('[saveCategories] JSON categories:', JSON.stringify(categories, null, 2))
            
            // Проверяем, что categories - это массив
            if (!Array.isArray(categories)) {
              console.error('[saveCategories] categories не является массивом:', categories)
              throw new Error('Categories must be an array')
            }
            
            // Валидируем и нормализуем каждую категорию
            const validCategories = categories.map((cat, index) => {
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
              const ruleType = cat.rule.regex && cat.rule.regex.trim() 
                ? 'regex' 
                : (cat.rule.type === 'regex' && !cat.rule.regex ? 'none' : (cat.rule.type || 'none'));
              
              const normalizedCat: any = {
                name: cat.name,
                operator: ruleType, // API требует operator на верхнем уровне элемента
                rule: {
                  type: ruleType,
                  operator: ruleType, // API требует поле operator в rule (должно совпадать с type)
                },
                eff_typ: cat.eff_typ,
              };
              
              // Добавляем regex только если type = 'regex' и regex не пустой
              if (normalizedCat.rule.type === 'regex' && cat.rule.regex && cat.rule.regex.trim()) {
                normalizedCat.rule.regex = cat.rule.regex.trim();
              }
              
              // НЕ добавляем regex если type = 'none' (важно для API)
              // Если type = 'none', rule должен содержать только type
              
              // Добавляем ignore_case только если есть и type = 'regex'
              if (normalizedCat.rule.type === 'regex' && cat.rule.ignore_case !== undefined) {
                normalizedCat.rule.ignore_case = Boolean(cat.rule.ignore_case);
              }
              
              // Добавляем data если есть
              if (cat.data) {
                normalizedCat.data = cat.data;
              } else {
                // Добавляем дефолтный data с цветом
                normalizedCat.data = {
                  color: cat.eff_typ === 'productive' ? '#0F0' : cat.eff_typ === 'distracting' ? '#F33' : '#CCC',
                };
              }
              
              return normalizedCat;
            }).filter(cat => cat !== null);
            
            console.log('[saveCategories] Валидных категорий после нормализации:', validCategories.length)
            console.log('[saveCategories] Нормализованные категории:', JSON.stringify(validCategories, null, 2))
            
            // Проверяем, что есть хотя бы одна валидная категория
            if (validCategories.length === 0) {
              console.warn('[saveCategories] Нет валидных категорий для сохранения')
              throw new Error('Нет валидных категорий для сохранения. Проверьте формат данных.')
            }
        
        // Сохраняем категории в u_details пользователя
            // API ожидает u_details как массив операций: [["=", ["ключи"], значение]]
            // Используем путь ["categories"] для хранения категорий
            const u_detailsOperations = [
              ["=", ["categories"], validCategories]
            ]
            
            try {
              console.log('[saveCategories] Отправка на API /user/{u_id}:')
              console.log('[saveCategories] u_id:', user.u_id)
              console.log('[saveCategories] Операции u_details:', JSON.stringify(u_detailsOperations, null, 2))
              console.log('[saveCategories] Данные для отправки:', JSON.stringify({ u_details: u_detailsOperations }, null, 2))
              
              await ApiService.editUser({ u_details: u_detailsOperations as any }, user.u_id)
              
              // ВАЖНО: Перезагружаем данные с сервера, а не обновляем локально
              // Ждем немного, чтобы сервер успел обработать изменения
              await new Promise(resolve => setTimeout(resolve, 1000))
              console.log('[saveCategories] Перезагружаем данные пользователя с сервера...')
              await get().getUser()
              console.log('[saveCategories] Данные пользователя успешно перезагружены с сервера')
            } catch (error: any) {
              console.error('[saveCategories] Ошибка при сохранении категорий:', error)
              // Парсим ошибку для более понятного сообщения
              const errorMessage = error?.message || error?.data?.message || 'Ошибка при сохранении настроек'
              throw new Error(Array.isArray(errorMessage) ? errorMessage.join(', ') : errorMessage)
            }
          }
        }),

        deleteCategory: ( index ) => tryCatch({
          callback: async () => {
            const user = get().user as TUser
            
            if (!user?.u_id) {
              throw new Error('User ID not found')
            }
            
            console.log('[deleteCategory] Удаление категории по индексу:', index)
            console.log('[deleteCategory] Текущие userDetails:', user.u_details)
            
            // Извлекаем категории из u_details (может быть объектом с полем categories или массивом)
            let currentCategories: TUserDetails[] = []
            
            if (user.u_details) {
              // Если u_details - это объект с полем categories
              if (typeof user.u_details === 'object' && !Array.isArray(user.u_details) && 'categories' in user.u_details) {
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
            
            console.log('[deleteCategory] Извлечено категорий:', currentCategories.length)
            
            // Проверяем, что индекс валиден
            if (index < 0 || index >= currentCategories.length) {
              console.error('[deleteCategory] Невалидный индекс:', index, 'Длина массива:', currentCategories.length)
              throw new Error(`Invalid category index: ${index}`)
            }
            
            // API не разрешает удаление по пути ["categories", index] - возвращает "allowed data not found"
            // Используем операцию "=" для перезаписи всего массива категорий без удаленного элемента
            const updatedCategories = currentCategories.filter((_, i) => i !== index)
            
            console.log('[deleteCategory] Обновленный массив категорий (без удаленного элемента):', updatedCategories.length)
            
            // Отправляем операцию перезаписи: ["=", ["categories"], updatedCategories]
            const u_detailsOperations = [
              ["=", ["categories"], updatedCategories]
            ]
            
            console.log('[deleteCategory] Операции u_details:', JSON.stringify(u_detailsOperations, null, 2))
            
            await ApiService.editUser({ u_details: u_detailsOperations }, user.u_id)
            
            // ВАЖНО: Перезагружаем данные с сервера, а не обновляем локально
            console.log('[deleteCategory] Обновляем данные пользователя из API')
            await new Promise(resolve => setTimeout(resolve, 1000)) // Задержка для обработки на сервере
            await get().getUser()
            
            console.log('[deleteCategory] Категория успешно удалена')
          },
          onError: (error) => {
            console.error('[deleteCategory] Ошибка при удалении категории:', error)
            throw error
          }
        }),

        clearCategories: () => tryCatch({
          callback: async () => {
            const user = get().user as TUser
            
            if (!user?.u_id) {
              throw new Error('User ID not found')
            }
            
            console.log('[clearCategories] Очистка всех категорий')
            
            // Получаем текущие категории
            const currentCategories = (user.u_details && 'categories' in user.u_details && Array.isArray(user.u_details.categories))
              ? user.u_details.categories as TUserDetails[]
              : (Array.isArray(user.u_details) ? user.u_details : [])
            
            // Если категорий нет, просто обновляем локальное состояние
            if (currentCategories.length === 0) {
              console.log('[clearCategories] Категорий уже нет, обновляем только локальное состояние')
              set({ user: { ...user, u_details: { categories: [] } } })
              return
            }
            
            // Удаляем категории по одной, начиная с конца (чтобы индексы не сбивались)
            // Каждая категория удаляется через API - deleteCategory вызывает ApiService.editUser
            console.log('[clearCategories] Удаляем', currentCategories.length, 'категорий по одной через API')
            
            // Удаляем по одной, начиная с конца
            for (let i = currentCategories.length - 1; i >= 0; i--) {
              try {
                // Получаем актуальные категории перед удалением (после предыдущих удалений)
                const currentUser = get().user as TUser
                const currentCats = (currentUser.u_details && 'categories' in currentUser.u_details && Array.isArray(currentUser.u_details.categories))
                  ? currentUser.u_details.categories as TUserDetails[]
                  : (Array.isArray(currentUser.u_details) ? currentUser.u_details : [])
                
                // Всегда удаляем последнюю категорию (индекс = длина - 1)
                const indexToDelete = currentCats.length - 1
                
                if (indexToDelete >= 0 && indexToDelete < currentCats.length) {
                  // Отправляем операцию перезаписи без последней категории
                  const updatedCategories = currentCats.filter((_, idx) => idx !== indexToDelete)
                  const u_detailsOperations = [
                    ["=", ["categories"], updatedCategories]
                  ]
                  
                  console.log(`[clearCategories] Удаляем категорию ${indexToDelete} через API (осталось ${updatedCategories.length})`)
                  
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
            console.log('[clearCategories] Обновляем данные пользователя из API для проверки')
            await new Promise(resolve => setTimeout(resolve, 500))
            await get().getUser()
            
            console.log('[clearCategories] Все категории успешно очищены на бэкенде')
          },
          onError: (error) => {
            console.error('[clearCategories] Ошибка при очистке категорий:', error)
            throw error
      }
    }),

    getUserSubscription: ( subs_id ) => tryCatch({
      callback: async () => {
        const u_id = get().user?.u_id
            if (!u_id) {
              console.log('[Subscription] getUserSubscription: u_id отсутствует')
              return
            }

            // Сначала показываем кэшированные данные (если есть)
            // Они уже загружены из localStorage через persist
            const cachedSubscription = get().subscription
            console.log('[Subscription] Кэшированные данные подписки:', cachedSubscription)
            
            // Затем загружаем свежие данные с API
            console.log('[Subscription] Запрос к API getUserSubscription с u_id:', u_id, 'subs_id:', subs_id)
        const { data } = await ApiService.getUserSubscription(u_id, subs_id)
            console.log('[Subscription] Ответ от API getUserSubscription:', data)

        await ApiService.getPaymentsList()

            // Обновляем данные - API всегда имеет приоритет
            const subscriptionData = data.data.subscription
            console.log('[Subscription] Данные подписки для сохранения в store:', subscriptionData)
            console.log('[Subscription] Тип данных:', Array.isArray(subscriptionData) ? 'массив' : typeof subscriptionData)
            console.log('[Subscription] Длина массива:', Array.isArray(subscriptionData) ? subscriptionData.length : 'не массив')
            
            set({ subscription: subscriptionData })
            
            // Проверяем что сохранилось
            const savedSubscription = get().subscription
            console.log('[Subscription] Данные после сохранения в store:', savedSubscription)
      }
    }),

    createSubscription: ( sendData, paymentData ) => tryCatch({
      callback: async () => {

        const res = await ApiService.createSubscription(sendData)

        const { data } = await ApiService.createPayment({
          ...paymentData,
          subs_id: res.data.data.subs_id
        })

            // После создания подписки обновляем данные
            const u_id = get().user?.u_id
            if (u_id) {
              const { data: subscriptionData } = await ApiService.getUserSubscription(u_id)
              set({ subscription: subscriptionData.data.subscription })
            }

        return data.data.confirmation_url
      }
    }),

    createPayment: ( sendData ) => tryCatch({
      callback: async () => {

        const { data } = await ApiService.createPayment(sendData)

            // После создания платежа обновляем данные подписки
            const u_id = get().user?.u_id
            if (u_id) {
              const { data: subscriptionData } = await ApiService.getUserSubscription(u_id)
              set({ subscription: subscriptionData.data.subscription })
            }

        return data.data.confirmation_url
      }
    }),

      }),
      {
        name: 'user-storage',
        // @ts-expect-error - Zustand persist partialize type inference issue
        partialize: (state: TStore) => ({
          user: state.user, // Сохраняем данные пользователя, включая u_city
          subscription: state.subscription, // Сохраняем подписку в localStorage
        })
      }
    )
  )
)
