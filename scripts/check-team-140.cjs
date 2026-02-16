const axios = require('axios')

const token = 'f71fa54254deeb8323d713f662d77ea8'
const u_hash =
  'nEdMipV09aQ7u8A+qj1oQAHFR3FnaiImURLSEMYYfU6tJfWbQDuT7bUT9sILyz43frjnYkCh3SE04hdtptHHvqkAUMHV5YBHY2xF7k0wja+4Pwl+B80vuUb2B4Wx4aT0'
const u_id = '920'

const BASE_URL = 'https://ibronevik.ru/taxi/api/v1'

async function checkTeam140() {
  try {
    const response = await axios.post(
      `${BASE_URL}/car/140`,
      new URLSearchParams({
        token,
        u_hash,
      }),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    )

    console.log('📦 Полный ответ для команды 140:')
    console.log(JSON.stringify(response.data, null, 2))

    const car = response.data?.data?.car
    if (car) {
      const team = typeof car === 'object' && !Array.isArray(car) && '140' in car ? car['140'] : car

      console.log('\n🔍 Анализ команды 140:')
      console.log('- details:', team?.details)
      console.log('- c_details:', team?.c_details)
      console.log('- details.group_invite_code:', team?.details?.group_invite_code)
      console.log('- c_details.group_invite_code:', team?.c_details?.group_invite_code)
      console.log('\n📋 Полная структура команды:')
      console.log(JSON.stringify(team, null, 2))
    }
  } catch (error) {
    console.error('❌ Ошибка:', error.response?.data || error.message)
  }
}

checkTeam140()
