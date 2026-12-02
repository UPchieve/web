export type Uuid = string
// TODO: Replace DateString with ISODateString
export type DateString = string
export type ISODateString = string

export type Json =
  | null
  | boolean
  | number
  | string
  | Json[]
  | { [key: string]: Json }
