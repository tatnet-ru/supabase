import { z } from 'zod'

export const userUpdateSchema = z.union([
  z.object({ password: z.string().min(1) }).strict(),
  z.object({ ban_duration: z.string().min(1) }).strict(),
])

export type UserUpdateBody = z.infer<typeof userUpdateSchema>
