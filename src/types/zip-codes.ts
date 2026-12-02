export type ZipCodePublic = {
  zipCode: string
  medianIncome: number
  cbsaIncome?: number
  stateIncome?: number
  isEligible: boolean
}

export type ZipCodeResponse = {
  zipCode: ZipCodePublic
}
