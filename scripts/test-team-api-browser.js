/**
 * Скрипт для тестирования API команд в браузере
 * 
 * Использование:
 * 1. Откройте DevTools (F12)
 * 2. Перейдите на вкладку Console
 * 3. Скопируйте и вставьте весь этот скрипт
 * 4. Нажмите Enter
 * 
 * Или сохраните как закладку (bookmarklet) и запускайте на странице приложения
 */

(async function testTeamAPI() {
  console.log('🚀 Начинаем тестирование API команд...\n');

  // Получаем токены из localStorage
  const token = localStorage.getItem('token');
  const u_hash = localStorage.getItem('u_hash');
  const u_id = localStorage.getItem('u_id');

  if (!token || !u_hash || !u_id) {
    console.error('❌ Ошибка: токены не найдены в localStorage');
    console.error('Убедитесь, что вы авторизованы в приложении');
    return;
  }

  console.log('Токены найдены:');
  console.log('- token:', token.substring(0, 20) + '...');
  console.log('- u_hash:', u_hash.substring(0, 20) + '...');
  console.log('- u_id:', u_id);

  const BASE_URL = 'https://ibronevik.ru/taxi/api/v1';

  // Функция для создания form-data
  function createFormData(params) {
    const formData = new URLSearchParams();
    Object.keys(params).forEach(key => {
      if (params[key] !== undefined && params[key] !== null) {
        formData.append(key, params[key]);
      }
    });
    return formData;
  }

  // Функция для логирования ответа
  function logResponse(title, response) {
    console.log(`\n${'='.repeat(80)}`);
    console.log(`📋 ${title}`);
    console.log('='.repeat(80));
    console.log('Статус:', response.status);
    console.log('\n📦 Тело ответа:');
    console.log(JSON.stringify(response, null, 2));
    
    // Анализ структуры команды
    if (response?.data?.car) {
      const car = response.data.car;
      console.log('\n🔍 Анализ структуры команды (car):');
      console.log('- Тип:', typeof car);
      console.log('- Является массивом:', Array.isArray(car));
      console.log('- Ключи:', typeof car === 'object' && !Array.isArray(car) ? Object.keys(car) : 'N/A');
      
      // Если это объект с ID-ключами
      if (typeof car === 'object' && !Array.isArray(car) && Object.keys(car).length > 0) {
        const firstKey = Object.keys(car)[0];
        const firstTeam = car[firstKey];
        console.log(`\n📌 Первая команда (ключ: ${firstKey}):`);
        console.log(JSON.stringify(firstTeam, null, 2));
        
        // Проверяем наличие group_invite_code
        console.log('\n🔑 Поиск group_invite_code:');
        console.log('- firstTeam.details?.group_invite_code:', firstTeam?.details?.group_invite_code);
        console.log('- firstTeam.c_details?.group_invite_code:', firstTeam?.c_details?.group_invite_code);
        console.log('- firstTeam.details:', firstTeam?.details);
        console.log('- firstTeam.c_details:', firstTeam?.c_details);
      }
      
      // Если это массив
      if (Array.isArray(car) && car.length > 0) {
        const firstTeam = car[0];
        console.log(`\n📌 Первая команда из массива:`);
        console.log(JSON.stringify(firstTeam, null, 2));
        
        console.log('\n🔑 Поиск group_invite_code:');
        console.log('- firstTeam.details?.group_invite_code:', firstTeam?.details?.group_invite_code);
        console.log('- firstTeam.c_details?.group_invite_code:', firstTeam?.c_details?.group_invite_code);
      }
      
      // Если это напрямую объект команды
      if (typeof car === 'object' && !Array.isArray(car) && 'c_id' in car) {
        console.log(`\n📌 Команда (напрямую объект):`);
        console.log(JSON.stringify(car, null, 2));
        
        console.log('\n🔑 Поиск group_invite_code:');
        console.log('- car.details?.group_invite_code:', car?.details?.group_invite_code);
        console.log('- car.c_details?.group_invite_code:', car?.c_details?.group_invite_code);
      }
    }
  }

  try {
    const authParams = {
      token,
      u_hash
    };

    // 1. Получаем список команд пользователя
    console.log('\n\n1️⃣ Получение списка команд (POST /car)...');
    try {
      const teamsResponse = await fetch(`${BASE_URL}/car`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: createFormData(authParams)
      });

      const teamsData = await teamsResponse.json();
      logResponse('Список команд (POST /car)', { status: teamsResponse.status, data: teamsData });
      
      // Извлекаем c_id первой команды для дальнейших тестов
      let firstTeamId = null;
      const carData = teamsData?.data?.car;
      
      if (Array.isArray(carData) && carData.length > 0) {
        firstTeamId = carData[0].c_id;
      } else if (typeof carData === 'object' && !Array.isArray(carData)) {
        const keys = Object.keys(carData);
        if (keys.length > 0) {
          firstTeamId = carData[keys[0]]?.c_id;
        }
      }
      
      if (firstTeamId) {
        console.log(`\n✅ Найдена команда с ID: ${firstTeamId}`);
        
        // 2. Получаем данные конкретной команды
        console.log(`\n\n2️⃣ Получение данных команды (POST /car/${firstTeamId})...`);
        try {
          const teamResponse = await fetch(`${BASE_URL}/car/${firstTeamId}`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: createFormData(authParams)
          });

          const teamData = await teamResponse.json();
          logResponse(`Данные команды (POST /car/${firstTeamId})`, { status: teamResponse.status, data: teamData });
        } catch (error) {
          console.error('❌ Ошибка при получении команды:', error);
        }
      } else {
        console.log('\n⚠️ Команды не найдены, пропускаем тест получения команды');
      }
    } catch (error) {
      console.error('❌ Ошибка при получении списка команд:', error);
    }

    // 3. Создаем тестовую команду (опционально)
    console.log('\n\n3️⃣ Создание тестовой команды (POST /user/{u_id}/car)...');
    const testTeamName = `TEST-TEAM-${Date.now()}`;
    const teamCode = `TEAM-${Date.now().toString(36).toUpperCase()}`;
    
    try {
      const createResponse = await fetch(`${BASE_URL}/user/${u_id}/car`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: createFormData({
          ...authParams,
          data: JSON.stringify({
            registration_plate: teamCode,
            details: {
              team_name: testTeamName
            }
          })
        })
      });

      const createData = await createResponse.json();
      logResponse('Создание команды', { status: createResponse.status, data: createData });
      
      // Если команда создана, получаем её данные
      const createdTeamId = createData?.data?.c_id || createData?.c_id;
      if (createdTeamId) {
        console.log(`\n✅ Команда создана с ID: ${createdTeamId}`);
        
        // Получаем данные созданной команды
        console.log(`\n\n4️⃣ Получение данных созданной команды (POST /car/${createdTeamId})...`);
        try {
          const newTeamResponse = await fetch(`${BASE_URL}/car/${createdTeamId}`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: createFormData(authParams)
          });

          const newTeamData = await newTeamResponse.json();
          logResponse(`Данные созданной команды (POST /car/${createdTeamId})`, { status: newTeamResponse.status, data: newTeamData });
        } catch (error) {
          console.error('❌ Ошибка при получении созданной команды:', error);
        }
      }
    } catch (error) {
      console.error('❌ Ошибка при создании команды:', error);
    }

    console.log('\n\n✅ Тестирование завершено!');
    console.log('💡 Совет: Используйте console.log() для детального анализа данных');
    
  } catch (error) {
    console.error('❌ Критическая ошибка:', error);
  }
})();
