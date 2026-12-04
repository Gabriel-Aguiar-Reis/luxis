import { useEffect, useMemo, useState } from 'react'
import {
  useGetAllUsers as useGetAllUsersRaw,
  useGetUsersPage as useGetUsersPageRaw,
  useGetOneUser as useGetOneUserRaw,
  useGetAllPendingUsers as useGetAllPendingUsersRaw,
  useGetUserProducts as useGetUserProductsRaw,
  useCreateUser as useCreateUserRaw,
  useDeleteUser as useDeleteUserRaw,
  useUpdateUserRole as useUpdateUserRoleRaw,
  useUpdateUserStatus as useUpdateUserStatusRaw
} from '@/api/users/users'
import type {
  GetUsersPageParams,
  UserPageResponseDto,
  User,
  UserProductDto,
  CreateUserDto as OrvalCreateUserDto,
  Role,
  UserStatus
} from '@/api/model'
import { QueryClient, keepPreviousData } from '@tanstack/react-query'
import { resellerOptions } from '@/components/form/options'
import { queryKeys } from '@/lib/query-keys'
import { unwrapResponse } from '@/lib/unwrap-response'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

export type CreateUserDto = OrvalCreateUserDto
export type CreateUserResponse = User
export type GetUsersResponse = User[]
export type UpdateUserRoleResponse = User
export type UpdateUserStatusResponse = User
export type GetUserProductsResponse = UserProductDto[]

export type UpdateUserRoleDto = {
  userId: string
  role: Role
  status?: UserStatus
}

export function useDeleteUser(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.users')

  const mutation = useDeleteUserRaw({
    mutation: {
      onSuccess: async () => {
        toast.success(t('deleteSuccess'))
        await queryClient.invalidateQueries({ queryKey: queryKeys.users.all() })
      },
      onError: () => {
        toast.error(t('deleteError'))
      }
    }
  })

  return {
    ...mutation,
    mutate: (userId: string) => mutation.mutate({ id: userId }),
    mutateAsync: (userId: string) => mutation.mutateAsync({ id: userId })
  }
}

export function useCreateUser(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.users')

  const mutation = useCreateUserRaw({
    mutation: {
      onSuccess: async (response) => {
        toast.success(
          t('createSuccess', { email: (response as any)?.data?.email?.value })
        )
        await queryClient.invalidateQueries({ queryKey: queryKeys.users.all() })
      },
      onError: () => {
        toast.error(t('createError'))
      }
    }
  })

  return {
    ...mutation,
    mutate: (
      data: CreateUserDto,
      options?: { onSuccess?: () => void; onError?: () => void }
    ) => mutation.mutate({ data }, options as any),
    mutateAsync: (data: CreateUserDto) => mutation.mutateAsync({ data })
  }
}

export function useUpdateUserRole(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.users')
  const userRoles = {
    ADMIN: t('roles.ADMIN'),
    RESELLER: t('roles.RESELLER'),
    ASSISTANT: t('roles.ASSISTANT'),
    UNASSIGNED: t('roles.UNASSIGNED')
  }

  const mutation = useUpdateUserRoleRaw({
    mutation: {
      onSuccess: async (response) => {
        const data = (response as any)?.data
        toast.success(
          t('updateRoleSuccess', {
            name: data?.name?.value,
            surname: data?.surname?.value,
            role: userRoles[data?.role as keyof typeof userRoles]
          })
        )
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: queryKeys.users.all() }),
          queryClient.invalidateQueries({ queryKey: queryKeys.users.pending() })
        ])
      },
      onError: () => {
        toast.error(t('updateRoleError'))
      }
    }
  })

  return {
    ...mutation,
    mutate: ({ userId, role, status }: UpdateUserRoleDto) =>
      mutation.mutate({ id: userId, data: { role, status } }),
    mutateAsync: ({ userId, role, status }: UpdateUserRoleDto) =>
      mutation.mutateAsync({ id: userId, data: { role, status } })
  }
}

export function useUpdateUserStatus(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.users')

  const mutation = useUpdateUserStatusRaw({
    mutation: {
      onSuccess: async (response) => {
        const data = (response as any)?.data
        const fullName =
          [data?.name?.value, data?.surname?.value].filter(Boolean).join(' ') ||
          data?.email?.value ||
          ''
        toast.success(
          t('updateStatusSuccess', {
            name: fullName,
            status: data?.status ? t(`statuses.${data.status}`) : ''
          })
        )
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: queryKeys.users.all() }),
          queryClient.invalidateQueries({ queryKey: queryKeys.users.pending() })
        ])
      },
      onError: () => {
        toast.error(t('updateStatusError'))
      }
    }
  })

  return {
    ...mutation,
    mutate: ({ userId, status }: { userId: string; status: UserStatus }) =>
      mutation.mutate({ id: userId, data: { status } }),
    mutateAsync: ({ userId, status }: { userId: string; status: UserStatus }) =>
      mutation.mutateAsync({ id: userId, data: { status } })
  }
}

export function useGetUsers() {
  const result = useGetAllUsersRaw({
    query: { queryKey: queryKeys.users.all(), staleTime: 2 * 60 * 1000 }
  })
  return { ...result, data: unwrapResponse<User[]>(result.data) }
}

export function useGetPendingUsers() {
  const result = useGetAllPendingUsersRaw({
    query: { queryKey: queryKeys.users.pending(), staleTime: 2 * 60 * 1000 }
  })
  return { ...result, data: unwrapResponse<User[]>(result.data) }
}

export function useGetUserProducts(userId: string) {
  const result = useGetUserProductsRaw(userId, {
    query: {
      queryKey: queryKeys.users.products(userId),
      enabled: !!userId,
      staleTime: 60 * 1000
    }
  })
  return {
    ...result,
    data: unwrapResponse<UserProductDto[]>(result.data)
  }
}

const one = (extra: Partial<GetUsersPageParams>) =>
  ({ page: 1, limit: 1, ...extra }) as GetUsersPageParams

/** Contagens de usuárias para os KPIs, direto do banco (páginas de 1 item, só o total). */
export function useUserCounts(enabled = true) {
  const activeResellers = useUsersPage(
    one({ status: ['ACTIVE'], role: ['RESELLER'] }),
    enabled
  )
  const pending = useUsersPage(one({ status: ['PENDING'] }), enabled)
  const disabled = useUsersPage(one({ status: ['DISABLED'] }), enabled)
  const team = useUsersPage(
    one({ status: ['ACTIVE'], role: ['ADMIN', 'ASSISTANT'] }),
    enabled
  )
  const all = [activeResellers, pending, disabled, team]
  return {
    isLoading: all.some((q) => q.isLoading),
    data: {
      activeResellers: activeResellers.data?.total ?? 0,
      pending: pending.data?.total ?? 0,
      disabled: disabled.data?.total ?? 0,
      team: team.data?.total ?? 0
    }
  }
}

/**
 * Opções de um seletor de revendedora com busca no servidor: as 50 primeiras
 * (ou as que casam com o texto digitado) e, sempre, a já escolhida (buscada
 * pelo id, mesmo que não esteja entre as listadas).
 */
export function useResellerPicker(selectedId?: string, enabled = true) {
  const [typed, setTyped] = useState('')
  const [term, setTerm] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setTerm(typed.trim()), 250)
    return () => clearTimeout(timer)
  }, [typed])
  const params = {
    page: 1,
    limit: 50,
    sort: 'fullName:asc',
    role: ['RESELLER'],
    ...(term ? { search: term } : {})
  } as GetUsersPageParams
  const page = useUsersPage(params, enabled)
  const chosen = useGetOneUserRaw(selectedId ?? '', {
    query: {
      enabled: enabled && !!selectedId,
      queryKey: [...queryKeys.users.all(), 'one', selectedId],
      staleTime: 60 * 1000
    }
  })
  const chosenUser = unwrapResponse<User>(chosen.data)
  const options = useMemo(() => {
    const list = resellerOptions(page.data?.items)
    if (chosenUser && !list.some((o) => o.value === chosenUser.id)) {
      list.unshift(...resellerOptions([chosenUser]))
    }
    return list
  }, [page.data?.items, chosenUser])
  return {
    options,
    isLoading: page.isLoading,
    onSearchChange: setTyped
  }
}

/** Opções do filtro de coluna "revendedora": 50 por vez, com busca no servidor. */
export function useResellerFilter(enabled = true) {
  const { options, onSearchChange } = useResellerPicker(undefined, enabled)
  return {
    options: useMemo(
      () => options.map(({ label, value }) => ({ label, value })),
      [options]
    ),
    onSearch: onSearchChange
  }
}

/** Uma página de usuárias (busca, filtros e ordenação no banco). */
export function useUsersPage(params: GetUsersPageParams, enabled = true) {
  const result = useGetUsersPageRaw(params, {
    query: {
      enabled,
      // Sob a chave do recurso: toda invalidação recarrega as páginas.
      queryKey: [...queryKeys.users.all(), 'page', params],
      placeholderData: keepPreviousData,
      staleTime: 30 * 1000
    }
  })
  return { ...result, data: unwrapResponse<UserPageResponseDto>(result.data) }
}
