export type TUser = {
  u_id: string
  u_email: string
  u_name: string
  u_middle: string | null
  u_family: string | null
  u_role: string
  u_phone: string | null
  u_photo: string | null
  u_city: string | null
  u_details:
    | TUserDetails[]
    | {
        categories?: TUserDetails[]
        position?: string | null
        department?: string | null
      }
    | null
}

export type TUserDetails = {
  name: string[]
  operator?: 'regex' | 'none' // API может требовать operator на верхнем уровне
  rule: {
    type: 'regex' | 'none' | null
    operator: 'regex' | 'none' // API требует поле operator
    regex?: string
    ignore_case?: boolean
  }
  data?: {
    color: string
    score?: number
    sourceType?: 'site' | 'program'
    ruleId?: string
  }
  eff_typ: 'productive' | 'neutral' | 'distracting'
}

