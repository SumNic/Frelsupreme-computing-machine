/**
 * Тестовый сценарий для системы кодов приглашения
 *
 * Этот файл содержит примеры использования новой системы кодов
 * для тестирования в консоли браузера или в тестах
 */

import { useTeamStore } from '@/shared/store/team.store'
import { useUserStore } from '@/shared/store/user.store'

// ============================================
// 1. ГЕНЕРАЦИЯ КОДА (для администратора)
// ============================================

/**
 * Простая генерация кода
 */
async function testGenerateSimpleCode() {
  const store = useTeamStore.getState()

  // Получаем текущую команду
  const currentTeam = store.currentTeam
  if (!currentTeam) {
    console.error('❌ Нет текущей команды')
    return
  }

  console.log('📝 Генерация простого кода для команды:', currentTeam.c_id)

  try {
    const code = await store.generateCarInviteCode({
      c_id: currentTeam.c_id,
    })

    console.log('✅ Код успешно сгенерирован:', code)
    return code
  } catch (error) {
    console.error('❌ Ошибка генерации:', error)
  }
}

/**
 * Генерация кода с ограничениями
 */
async function testGenerateCodeWithLimits() {
  const store = useTeamStore.getState()

  const currentTeam = store.currentTeam
  if (!currentTeam) {
    console.error('❌ Нет текущей команды')
    return
  }

  console.log('📝 Генерация кода с ограничениями для команды:', currentTeam.c_id)

  try {
    // Код действителен 7 дней, максимум 5 использований
    const code = await store.generateCarInviteCode({
      c_id: currentTeam.c_id,
      e_time: Math.floor(Date.now() / 1000) + 86400 * 7, // 7 дней
      max_uses: 5,
    })

    console.log('✅ Код с ограничениями сгенерирован:', code)
    console.log('   - Истекает через 7 дней')
    console.log('   - Максимум 5 использований')
    return code
  } catch (error) {
    console.error('❌ Ошибка генерации:', error)
  }
}

/**
 * Генерация кода для конкретного пользователя
 */
async function testGenerateCodeForUser(userId: number) {
  const store = useTeamStore.getState()

  const currentTeam = store.currentTeam
  if (!currentTeam) {
    console.error('❌ Нет текущей команды')
    return
  }

  console.log('📝 Генерация кода для пользователя:', userId)

  try {
    const code = await store.generateCarInviteCode({
      c_id: currentTeam.c_id,
      u_id: userId,
    })

    console.log('✅ Персональный код сгенерирован:', code)
    console.log('   - Только для пользователя:', userId)
    return code
  } catch (error) {
    console.error('❌ Ошибка генерации:', error)
  }
}

// ============================================
// 2. ПОЛУЧЕНИЕ КОДОВ
// ============================================

/**
 * Получить все коды команды
 */
async function testGetAllCodes() {
  const store = useTeamStore.getState()

  const currentTeam = store.currentTeam
  if (!currentTeam) {
    console.error('❌ Нет текущей команды')
    return
  }

  console.log('📝 Получение всех кодов команды:', currentTeam.c_id)

  try {
    const codes = await store.getCarInviteCodes(currentTeam.c_id)

    console.log('✅ Коды команды:', codes)
    console.log('   Количество кодов:', Object.keys(codes).length)

    // Анализ кодов
    Object.entries(codes).forEach(([code, data]) => {
      console.log(`\n   Код: ${code}`)
      if (data.u_id) console.log(`   - Для пользователя: ${data.u_id}`)
      if (data.e_time) {
        const expireDate = new Date(data.e_time * 1000)
        const isExpired = expireDate < new Date()
        console.log(`   - Истекает: ${expireDate.toLocaleString()} ${isExpired ? '(истек)' : ''}`)
      }
      if (data.count) {
        console.log(`   - Использований: ${data.count.cur || 0} / ${data.count.max}`)
      }
    })

    return codes
  } catch (error) {
    console.error('❌ Ошибка получения кодов:', error)
  }
}

// ============================================
// 3. ПРИСОЕДИНЕНИЕ ПО КОДУ
// ============================================

/**
 * Присоединиться к команде по коду
 */
async function testJoinByCode(carId: string, code: string) {
  const store = useTeamStore.getState()

  console.log('📝 Присоединение к команде:', carId)
  console.log('   Код:', code)

  try {
    const success = await store.joinByCarCode({
      c_id: carId,
      code: code,
    })

    if (success) {
      console.log('✅ Успешно присоединились к команде!')
      console.log('   Текущая команда:', store.currentTeam)
    } else {
      console.log('❌ Не удалось присоединиться')
    }

    return success
  } catch (error) {
    console.error('❌ Ошибка присоединения:', error)

    // Анализ ошибки
    const err = error as { message?: string }
    if (err.message?.includes('не найдена')) {
      console.log('💡 Возможные причины:')
      console.log('   - Неверный код')
      console.log('   - Код истек')
      console.log('   - Превышен лимит использований')
    }
  }
}

// ============================================
// 4. ПОЛНЫЙ ТЕСТОВЫЙ СЦЕНАРИЙ
// ============================================

/**
 * Полный тест: генерация и присоединение
 */
async function testFullScenario() {
  console.log('🚀 Запуск полного тестового сценария\n')

  // Шаг 1: Генерация кода
  console.log('=== ШАГ 1: Генерация кода ===')
  const code = await testGenerateSimpleCode()
  if (!code) {
    console.error('❌ Не удалось сгенерировать код, тест прерван')
    return
  }

  // Шаг 2: Получение всех кодов
  console.log('\n=== ШАГ 2: Получение всех кодов ===')
  await testGetAllCodes()

  // Шаг 3: Проверка кода в store
  console.log('\n=== ШАГ 3: Проверка кода в store ===')
  const store = useTeamStore.getState()
  console.log('Код в store:', store.carInviteCode)

  console.log('\n✅ Тест завершен!')
  console.log('\n📋 Следующие шаги:')
  console.log('1. Скопируйте код:', code)
  console.log('2. Откройте инкогнито/другой браузер')
  console.log('3. Перейдите на /team-setup')
  console.log('4. Выберите "Присоединиться к команде"')
  console.log('5. Включите "Использовать код машины"')
  console.log('6. Введите c_id:', store.currentTeam?.c_id)
  console.log('7. Введите код:', code)
  console.log('8. Нажмите "Присоединиться"')
}

// ============================================
// 5. УТИЛИТЫ ДЛЯ ОТЛАДКИ
// ============================================

/**
 * Проверка состояния store
 */
async function debugStoreState() {
  const store = useTeamStore.getState()

  console.log('🔍 Состояние Store:')
  console.log('   Текущая команда:', store.currentTeam)
  console.log('   Все команды:', store.teams)
  console.log('   Код приглашения (старый):', store.inviteCode)
  console.log('   Код приглашения (новый):', store.carInviteCode)
  console.log('   Загрузка:', store.isLoading)
}

/**
 * Проверка прав администратора
 */
async function debugCheckAdmin() {
  const teamStore = useTeamStore.getState()
  const userStore = useUserStore.getState()

  const currentTeam = teamStore.currentTeam
  const currentUser = userStore.user

  if (!currentTeam || !currentUser) {
    console.log('❌ Нет текущей команды или пользователя')
    return
  }

  const adminId = teamStore.getTeamAdminId(currentTeam)
  const isAdmin = adminId === String(currentUser.u_id)

  console.log('🔍 Проверка прав:')
  console.log('   ID команды:', currentTeam.c_id)
  console.log('   ID администратора:', adminId)
  console.log('   ID текущего пользователя:', currentUser.u_id)
  console.log('   Является администратором:', isAdmin ? '✅ Да' : '❌ Нет')
}

/**
 * Прямой API запрос (для отладки)
 */
async function debugDirectApiCall(carId: string, code: string) {
  const token = localStorage.getItem('token')
  const u_hash = localStorage.getItem('u_hash')

  console.log('🔍 Прямой API запрос:')
  const IBRONEVIK_AW_ROOT = process.env.NEXT_PUBLIC_IBRONEVIK_API_URL
  const AW_TEMPLATE_URL = `${IBRONEVIK_AW_ROOT?.replace(/\/$/, '')}/api/v1/query/template/1/`
  console.log('   URL:', AW_TEMPLATE_URL)
  console.log('   c_id:', carId)
  console.log('   code:', code)

  try {
    const response = await fetch(AW_TEMPLATE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      },
      body: new URLSearchParams({
        token: token || '',
        u_hash: u_hash || '',
        data: JSON.stringify({
          '{$c_id}': carId,
          '{$code}': code,
        }),
      }),
    })

    const result = await response.json()
    console.log('✅ Ответ API:', result)
    return result
  } catch (error) {
    console.error('❌ Ошибка API:', error)
  }
}

// ============================================
// ЭКСПОРТ ДЛЯ ИСПОЛЬЗОВАНИЯ В КОНСОЛИ
// ============================================

// Для использования в консоли браузера:
// 1. Откройте DevTools (F12)
// 2. Перейдите на вкладку Console
// 3. Вставьте и выполните:
//
// // Полный тест
// testFullScenario()
//
// // Или отдельные функции:
// testGenerateSimpleCode()
// testGetAllCodes()
// testJoinByCode("36", "INV1ABC2DEF3")
//
// // Отладка:
// debugStoreState()
// debugCheckAdmin()

if (typeof window !== 'undefined') {
  // Экспортируем функции в глобальную область для использования в консоли
  ;(window as any).testInviteCodes = {
    // Генерация
    generateSimple: testGenerateSimpleCode,
    generateWithLimits: testGenerateCodeWithLimits,
    generateForUser: testGenerateCodeForUser,

    // Получение
    getAllCodes: testGetAllCodes,

    // Присоединение
    joinByCode: testJoinByCode,

    // Полный тест
    fullTest: testFullScenario,

    // Отладка
    debug: {
      store: debugStoreState,
      checkAdmin: debugCheckAdmin,
      apiCall: debugDirectApiCall,
    },
  }

  console.log('✅ Тестовые функции загружены!')
  console.log('📝 Используйте: window.testInviteCodes')
  console.log('\nПримеры:')
  console.log('  window.testInviteCodes.fullTest()')
  console.log('  window.testInviteCodes.generateSimple()')
  console.log('  window.testInviteCodes.getAllCodes()')
  console.log('  window.testInviteCodes.joinByCode("36", "INV123")')
  console.log('  window.testInviteCodes.debug.store()')
}

export {
  testGenerateSimpleCode,
  testGenerateCodeWithLimits,
  testGenerateCodeForUser,
  testGetAllCodes,
  testJoinByCode,
  testFullScenario,
  debugStoreState,
  debugCheckAdmin,
  debugDirectApiCall,
}
