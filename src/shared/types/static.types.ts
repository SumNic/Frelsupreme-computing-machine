export type TSubscriptionStatuses = Record<
  string,
  {
    [lang: string]: string
  }
>

export type TTariffDurationClasses = Record<
  string,
  {
    [lang: string]: string | undefined
    duration_sec?: string
  }
>
