import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import { tryCatch } from '../utils'
import ApiService from '../api/ibronevik.service'
import { TSubscriptionStatuses, TTariffDurationClasses } from '../types/static.types'

interface TState {
  lang_vls: {
    [text_key: string]: {
      [lang: string]: string
    }
  }
  tariffs: Record<
    string,
    {
      price: string
      currency: string
      ru: string
      en: string
      duration_class: string
    }
  >
  tariff_duration_classes: TTariffDurationClasses
  subscription_statuses: TSubscriptionStatuses
  payment_services: {
    [text_key: string]: {
      [lang: string]: string
    }
  }
  cities: Record<
    string,
    {
      id: string
      name: string
      [key: string]: any
    }
  > | null
}

interface TStore extends TState {
  getSiteStatic: () => Promise<void>
}

const initialState: TState = {
  lang_vls: {},
  tariffs: {},
  tariff_duration_classes: {},
  subscription_statuses: {},
  payment_services: {},
  cities: null,
}

export const useStaticStore = create(
  devtools<TStore>(set => ({
    ...initialState,

    getSiteStatic: () =>
      tryCatch({
        callback: async () => {
          const { data } = await ApiService.getSiteStatic()

          console.log('[getSiteStatic] Полученные данные:', data.data.data)
          console.log('[getSiteStatic] cities в ответе:', data.data.data?.cities)
          console.log('[getSiteStatic] tariff_duration_classes в ответе:', data.data.data?.tariff_duration_classes)

          set({ ...data.data.data })

          // Проверяем, что cities загружены
          const cities = data.data.data?.cities
          if (cities) {
            console.log('[getSiteStatic] Cities загружены:', Object.keys(cities).length, 'городов')
          } else {
            console.warn('[getSiteStatic] Cities не найдены в ответе API')
          }
        },
      }),
  }))
)
