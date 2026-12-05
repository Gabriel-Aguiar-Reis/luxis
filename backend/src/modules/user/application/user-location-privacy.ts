import { User } from '@/modules/user/domain/entities/user.entity'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'

/**
 * Localização e opt-in da revendedora (lat, lng, leadsOptIn, lastLeadAt) só
 * aparecem para a administração e para o próprio usuário. Para os demais, as
 * chaves somem do JSON (valor `undefined`).
 */
export function canSeeUserLocation(
  user: Pick<User, 'id'>,
  requester: Pick<UserPayload, 'id' | 'role'>
): boolean {
  return requester.role === Role.ADMIN || requester.id === user.id
}

export function redactUserLocation(
  user: User,
  requester: Pick<UserPayload, 'id' | 'role'>
): User {
  if (canSeeUserLocation(user, requester)) return user
  const copy = Object.create(Object.getPrototypeOf(user)) as User
  Object.assign(copy, user)
  copy.leadsOptIn = undefined
  copy.lat = undefined
  copy.lng = undefined
  copy.lastLeadAt = undefined
  return copy
}

export function redactUsersLocation(
  users: User[],
  requester: Pick<UserPayload, 'id' | 'role'>
): User[] {
  return users.map((u) => redactUserLocation(u, requester))
}
