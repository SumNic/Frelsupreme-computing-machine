import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import Servise, { TRole } from '@/shared/api/ibronevik.service'
import { useUserStore } from './user.store'

type RolesState = {
  roles: TRole[]
  isLoadingRoles: boolean
  lastRolesLoadedAt: number | null
}

type RolesStore = RolesState & {
  loadRoles: () => Promise<void>
  setRoles: (rolesOrUpdater: TRole[] | ((prev: TRole[]) => TRole[])) => void
  clearRoles: () => void
}

const initialState: RolesState = {
  roles: [],
  isLoadingRoles: false,
  lastRolesLoadedAt: null,
}

export const useRolesStore = create(
  devtools<RolesStore>((set, get) => ({
    ...initialState,
    setRoles: rolesOrUpdater =>
      set(state => ({
        roles: typeof rolesOrUpdater === 'function' ? rolesOrUpdater(state.roles) : rolesOrUpdater,
      })),
    clearRoles: () => set({ roles: [], lastRolesLoadedAt: null }),
    loadRoles: async () => {
      if (get().isLoadingRoles) return
      const user = useUserStore.getState().user
      if (!user?.u_id) return

      set({ isLoadingRoles: true })
      try {
        const response = await Servise.getRoles(String(user.u_id))
        
        const loadedRoles = response?.data?.data ?? []
        set({ roles: loadedRoles, lastRolesLoadedAt: Date.now() })
      } catch (error: any) {
        console.error('[roles.store] Ошибка при загрузке ролей:', error)
      } finally {
        set({ isLoadingRoles: false })
      }
    },
  }))
)
