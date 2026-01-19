const axios = require('axios');
const fs = require('fs');
const path = require('path');

// Конфигурация
const BASE_URL = 'https://ibronevik.ru/taxi/api/v1';
const OUTPUT_DIR = path.join(__dirname, '../api-responses');

// Создаем директорию для сохранения ответов
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// Получаем токены из аргументов командной строки или переменных окружения
const token = process.argv[2] || process.env.TOKEN;
const u_hash = process.argv[3] || process.env.U_HASH;
const u_id = process.argv[4] || process.env.U_ID;

if (!token || !u_hash || !u_id) {
  console.error('❌ Ошибка: нужны токены для авторизации');
  console.error('Использование: node scripts/test-team-api.js <token> <u_hash> <u_id>');
  console.error('Или установите переменные окружения: TOKEN, U_HASH, U_ID');
  process.exit(1);
}

const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded'
  }
});

// Функция для сохранения ответа в файл
function saveResponse(filename, data) {
  const filePath = path.join(OUTPUT_DIR, filename);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  console.log(`💾 Сохранено в: ${filePath}`);
}

// Функция для логирования ответа
function logResponse(title, response) {
  console.log(`\n${'='.repeat(80)}`);
  console.log(`📋 ${title}`);
  console.log('='.repeat(80));
  console.log('Статус:', response.status);
  console.log('Заголовки:', JSON.stringify(response.headers, null, 2));
  console.log('\n📦 Тело ответа:');
  console.log(JSON.stringify(response.data, null, 2));
  
  // Анализ структуры команды
  if (response.data?.data?.car) {
    const car = response.data.data.car;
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

// Основная функция
async function testTeamAPI() {
  try {
    console.log('🚀 Начинаем тестирование API команд...\n');
    console.log('Токены:');
    console.log('- token:', token.substring(0, 20) + '...');
    console.log('- u_hash:', u_hash.substring(0, 20) + '...');
    console.log('- u_id:', u_id);
    
    const authParams = {
      token,
      u_hash
    };

    // 1. Получаем список команд пользователя
    console.log('\n\n1️⃣ Получение списка команд (POST /car)...');
    try {
      const teamsResponse = await api.post('/car', authParams);
      logResponse('Список команд (POST /car)', teamsResponse);
      saveResponse('get-user-teams.json', teamsResponse.data);
      
      // Извлекаем c_id первой команды для дальнейших тестов
      let firstTeamId = null;
      const carData = teamsResponse.data?.data?.car;
      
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
          const teamResponse = await api.post(`/car/${firstTeamId}`, authParams);
          logResponse(`Данные команды (POST /car/${firstTeamId})`, teamResponse);
          saveResponse(`get-team-${firstTeamId}.json`, teamResponse.data);
        } catch (error) {
          console.error('❌ Ошибка при получении команды:', error.response?.data || error.message);
          if (error.response) {
            saveResponse(`get-team-${firstTeamId}-error.json`, error.response.data);
          }
        }
      } else {
        console.log('\n⚠️ Команды не найдены, пропускаем тест получения команды');
      }
    } catch (error) {
      console.error('❌ Ошибка при получении списка команд:', error.response?.data || error.message);
      if (error.response) {
        saveResponse('get-user-teams-error.json', error.response.data);
      }
    }

    // 3. Создаем тестовую команду (опционально)
    console.log('\n\n3️⃣ Создание тестовой команды (POST /user/{u_id}/car)...');
    const testTeamName = `TEST-TEAM-${Date.now()}`;
    const teamCode = `TEAM-${Date.now().toString(36).toUpperCase()}`;
    
    try {
      const createResponse = await api.post(`/user/${u_id}/car`, {
        ...authParams,
        data: JSON.stringify({
          registration_plate: teamCode,
          details: {
            team_name: testTeamName
          }
        })
      });
      logResponse('Создание команды', createResponse);
      saveResponse('create-team.json', createResponse.data);
      
      // Если команда создана, получаем её данные
      const createdTeamId = createResponse.data?.data?.c_id || createResponse.data?.c_id;
      if (createdTeamId) {
        console.log(`\n✅ Команда создана с ID: ${createdTeamId}`);
        
        // Получаем данные созданной команды
        console.log(`\n\n4️⃣ Получение данных созданной команды (POST /car/${createdTeamId})...`);
        try {
          const newTeamResponse = await api.post(`/car/${createdTeamId}`, authParams);
          logResponse(`Данные созданной команды (POST /car/${createdTeamId})`, newTeamResponse);
          saveResponse(`get-created-team-${createdTeamId}.json`, newTeamResponse.data);
        } catch (error) {
          console.error('❌ Ошибка при получении созданной команды:', error.response?.data || error.message);
          if (error.response) {
            saveResponse(`get-created-team-${createdTeamId}-error.json`, error.response.data);
          }
        }
      }
    } catch (error) {
      console.error('❌ Ошибка при создании команды:', error.response?.data || error.message);
      if (error.response) {
        saveResponse('create-team-error.json', error.response.data);
      }
    }

    console.log('\n\n✅ Тестирование завершено!');
    console.log(`📁 Все ответы сохранены в: ${OUTPUT_DIR}`);
    
  } catch (error) {
    console.error('❌ Критическая ошибка:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

// Запускаем тесты
testTeamAPI();
