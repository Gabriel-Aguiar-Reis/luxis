'use client'

import { useEffect, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import * as z from 'zod'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/use-auth-store'
import { apiFetch } from '@/lib/api-client'
import { FederativeUnit, User } from '@/lib/api-types'
import { apiPaths } from '@/lib/api-paths'
import { UpdateUser } from '@/lib/api-types'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText
} from '@/components/ui/input-group'
import { fieldHints, onlyPhoneChars, phonePattern } from '@/lib/form-guidance'

const profileFormSchema = z.object({
  name: z
    .string()
    .regex(
      /^([A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+|de|da|do|dos|das|e)([- ]([A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+|de|da|do|dos|das|e))*$/,
      {
        message:
          'O nome deve ter pelo menos 2 caracteres. O nome pode conter letras acentuadas, hífen, cedilha e palavras minúsculas comuns.'
      }
    ),
  surname: z
    .string()
    .regex(
      /^([A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+|de|da|do|dos|das|e)([- ]([A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+|de|da|do|dos|das|e))*$/,
      {
        message:
          'O sobrenome deve ter pelo menos 2 caracteres. O sobrenome pode conter letras acentuadas, hífen, cedilha e palavras minúsculas comuns.'
      }
    ),
  email: z.string().email({
    message: 'Email inválido.'
  }),
  phone: z.string().regex(phonePattern, {
    message:
      'Telefone inválido. Use o formato (XX) XXXXX-XXXX ou (XX) XXXX-XXXX.'
  }),
  street: z.string().min(3, { message: 'Rua inválida.' }),
  number: z.string().min(1, { message: 'Número inválido.' }),
  complement: z.string().optional(),
  neighborhood: z.string().min(2, { message: 'Bairro inválido.' }),
  city: z.string().min(2, { message: 'Cidade inválida.' }),
  state: z.string().min(2, { message: 'UF inválida.' }),
  zipCode: z.string().min(5, { message: 'CEP inválido.' }),
  country: z.string().min(2, { message: 'País inválido.' })
})

type ProfileFormValues = z.infer<typeof profileFormSchema>
type updateUserDto = UpdateUser['requestBody']['content']['application/json']

export function ProfileForm() {
  const [data, setData] = useState<User | null>(null)
  const { user } = useAuthStore()
  const [isLoading, setIsLoading] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const FederativeUnits = [
    'AC',
    'AL',
    'AP',
    'AM',
    'BA',
    'CE',
    'DF',
    'ES',
    'GO',
    'MA',
    'MT',
    'MS',
    'MG',
    'PA',
    'PB',
    'PR',
    'PE',
    'PI',
    'RJ',
    'RN',
    'RS',
    'RO',
    'RR',
    'SC',
    'SP',
    'SE',
    'TO'
  ] as FederativeUnit[]

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      name: '',
      surname: '',
      email: '',
      phone: '',
      street: '',
      number: '',
      complement: '',
      neighborhood: '',
      city: '',
      state: 'SP' as FederativeUnit,
      zipCode: '',
      country: ''
    }
  })

  const handleSubmit = async (values: ProfileFormValues) => {
    setIsLoading(true)
    try {
      if (!user) {
        toast.error('Usuário não encontrado.')
        return
      }
      const payload: updateUserDto = {
        name: values.name,
        surname: values.surname,
        email: values.email,
        phone: values.phone,
        street: values.street,
        number: Number(values.number),
        complement: values.complement,
        neighborhood: values.neighborhood,
        city: values.city,
        federativeUnit: values.state as FederativeUnit,
        postalCode: values.zipCode,
        country: 'Brasil'
      }

      await apiFetch(
        apiPaths.users.byId(user.id),
        {
          body: JSON.stringify(payload),
          headers: {
            'Content-Type': 'application/json'
          }
        },
        true,
        'PATCH'
      )
      toast.success('Perfil atualizado com sucesso!')
    } catch (_error) {
      toast.error('Erro ao atualizar perfil!')
    } finally {
      setIsLoading(false)
    }
  }

  // Espera a sessão sair do localStorage: no primeiro render `user` ainda é
  // null e o efeito com [] nunca mais rodava (formulário vazio + toast
  // "Usuário não encontrado" falso). A rota já exige sessão.
  const userId = user?.id
  useEffect(() => {
    if (!userId) return
    const fetchUserData = async () => {
      try {
        const response = await apiFetch<User>(
          apiPaths.users.byId(userId),
          {},
          true
        )
        setData(response)
      } catch (_error) {
        toast.error('Erro ao carregar os dados do usuário.')
      }
    }
    fetchUserData()
  }, [userId])

  useEffect(() => {
    if (data) {
      form.reset({
        name: data?.name?.value || '',
        surname: data?.surname?.value || '',
        email: data?.email?.value || '',
        phone: data?.phone?.value || '',
        street: data?.residence?.address?.street || '',
        number: data?.residence?.address?.number?.toString() || '',
        complement: data?.residence?.address?.complement || '',
        neighborhood: data?.residence?.address?.neighborhood || '',
        city: data?.residence?.address?.city || '',
        state: data?.residence?.address?.federativeUnit || '',
        zipCode: data?.residence?.address?.postalCode?.value?.toString() || '',
        country: data?.residence?.address?.country || ''
      })
    }
  }, [data, form])

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Dados Pessoais</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome</FormLabel>
                    <FormControl>
                      <InputGroup>
                        <InputGroupInput
                          placeholder="Seu nome"
                          {...field}
                          disabled={!isEditing}
                        />
                        <InputGroupAddon align="inline-end">
                          <InputGroupText>2-50</InputGroupText>
                        </InputGroupAddon>
                      </InputGroup>
                    </FormControl>
                    <FormDescription>{fieldHints.personName}</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="surname"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sobrenome</FormLabel>
                    <FormControl>
                      <InputGroup>
                        <InputGroupInput
                          placeholder="Seu sobrenome"
                          {...field}
                          disabled={!isEditing}
                        />
                        <InputGroupAddon align="inline-end">
                          <InputGroupText>2-50</InputGroupText>
                        </InputGroupAddon>
                      </InputGroup>
                    </FormControl>
                    <FormDescription>{fieldHints.personName}</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <InputGroup>
                        <InputGroupInput
                          type="email"
                          placeholder="seu.email@exemplo.com"
                          {...field}
                          disabled={!isEditing}
                        />
                      </InputGroup>
                    </FormControl>
                    <FormDescription>{fieldHints.email}</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Telefone</FormLabel>
                    <FormControl>
                      <InputGroup>
                        <InputGroupAddon>
                          <InputGroupText>+55</InputGroupText>
                        </InputGroupAddon>
                        <InputGroupInput
                          type="tel"
                          inputMode="tel"
                          placeholder="(11) 98765-4321"
                          {...field}
                          disabled={!isEditing}
                          onChange={(e) =>
                            field.onChange(onlyPhoneChars(e.target.value))
                          }
                        />
                      </InputGroup>
                    </FormControl>
                    <FormDescription>{fieldHints.phone}</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Endereço</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <div className="lg:col-span-2">
                  <FormField
                    control={form.control}
                    name="street"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Rua</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Rua"
                            {...field}
                            disabled={!isEditing}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="number"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Número</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Número"
                          inputMode="numeric"
                          {...field}
                          disabled={!isEditing}
                        />
                      </FormControl>
                      <FormDescription>
                        {fieldHints.addressNumber}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="complement"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Complemento</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Complemento"
                        {...field}
                        disabled={!isEditing}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <FormField
                  control={form.control}
                  name="zipCode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>CEP</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="01234567"
                          {...field}
                          disabled={!isEditing}
                        />
                      </FormControl>
                      <FormDescription>{fieldHints.postalCode}</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="city"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Cidade</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Sua cidade"
                          {...field}
                          disabled={!isEditing}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="state"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Estado</FormLabel>
                      <FormControl>
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                          disabled={!isEditing}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Selecione um estado" />
                          </SelectTrigger>
                          <SelectContent>
                            {FederativeUnits.map((unit) => (
                              <SelectItem key={unit} value={unit}>
                                {unit}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>
          </CardContent>
        </Card>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="destructive"
            onClick={() => setIsEditing(false)}
            disabled={!isEditing}
            className="w-full sm:w-auto"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant={isEditing ? 'ghost' : 'secondary'}
            onClick={() => setIsEditing(true)}
            disabled={isEditing}
            className="w-full sm:w-auto"
          >
            Editar
          </Button>
          <Button
            type="submit"
            loading={isLoading}
            disabled={!isEditing}
            className="w-full sm:w-auto"
          >
            {isLoading ? 'Salvando...' : 'Salvar alterações'}
          </Button>
        </div>
      </form>
    </Form>
  )
}
