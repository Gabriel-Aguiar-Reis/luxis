import { randomBytes } from 'crypto'
import { LocalCpfVault } from '@/shared/infra/crypto/local-cpf-vault'
import { KmsCpfVault } from '@/shared/infra/crypto/kms-cpf-vault'
import {
  createCpfVault,
  LazyCpfVault
} from '@/shared/infra/crypto/cpf-vault.factory'

const chave = () => randomBytes(32).toString('base64')
const CPF = '52998224725'

describe('LocalCpfVault', () => {
  it('round-trip', async () => {
    const v = new LocalCpfVault(chave())
    expect(await v.decrypt(await v.encrypt(CPF))).toBe(CPF)
  })

  it('formato versionado v1: e sem o CPF em claro', async () => {
    const c = await new LocalCpfVault(chave()).encrypt(CPF)
    expect(c.startsWith('v1:')).toBe(true)
    expect(c).not.toContain(CPF)
    // iv(12) + tag(16) + ct(11)
    expect(Buffer.from(c.slice(3), 'base64').length).toBe(12 + 16 + 11)
  })

  it('IV diferente a cada chamada', async () => {
    const v = new LocalCpfVault(chave())
    expect(await v.encrypt(CPF)).not.toBe(await v.encrypt(CPF))
  })

  it('adulteração é detectada', async () => {
    const v = new LocalCpfVault(chave())
    const raw = Buffer.from((await v.encrypt(CPF)).slice(3), 'base64')
    raw[raw.length - 1] ^= 1
    await expect(v.decrypt(`v1:${raw.toString('base64')}`)).rejects.toThrow()
  })

  it('chave errada não decifra', async () => {
    const c = await new LocalCpfVault(chave()).encrypt(CPF)
    await expect(new LocalCpfVault(chave()).decrypt(c)).rejects.toThrow()
  })

  it('versão desconhecida é rejeitada', async () => {
    await expect(new LocalCpfVault(chave()).decrypt('v9:xx')).rejects.toThrow(
      /formato/i
    )
  })

  it('chave ausente/curta dá erro claro', async () => {
    await expect(new LocalCpfVault(undefined).encrypt(CPF)).rejects.toThrow(
      /CPF_VAULT_KEY/
    )
    await expect(
      new LocalCpfVault(randomBytes(8).toString('base64')).encrypt(CPF)
    ).rejects.toThrow(/32 bytes/)
  })
})

/** KMS simulado: "cifra" a chave de dados com XOR de uma chave mestra. */
function fakeKms() {
  const master = randomBytes(32)
  const xor = (b: Uint8Array) => Buffer.from(b.map((x, i) => x ^ master[i]))
  const calls: { name: string; input: any }[] = []
  const client = {
    send: jest.fn(async (cmd: any) => {
      const name = cmd.constructor.name
      calls.push({ name, input: cmd.input })
      if (name === 'GenerateDataKeyCommand') {
        const pt = randomBytes(32)
        return { Plaintext: pt, CiphertextBlob: xor(pt) }
      }
      if (name === 'DecryptCommand') {
        return { Plaintext: xor(cmd.input.CiphertextBlob) }
      }
      throw new Error('comando inesperado')
    })
  }
  return { client, calls }
}

describe('KmsCpfVault', () => {
  it('round-trip com envelope e formato v1k:', async () => {
    const { client, calls } = fakeKms()
    const v = new KmsCpfVault('alias/luxis-cpf', client as never)
    const c = await v.encrypt(CPF)
    expect(c.startsWith('v1k:')).toBe(true)
    expect(c).not.toContain(CPF)
    expect(await v.decrypt(c)).toBe(CPF)
    expect(calls[0].name).toBe('GenerateDataKeyCommand')
    expect(calls[0].input.KeyId).toBe('alias/luxis-cpf')
    expect(calls[0].input.KeySpec).toBe('AES_256')
    expect(calls[1].name).toBe('DecryptCommand')
  })

  it('chave de dados nova a cada cifra', async () => {
    const { client } = fakeKms()
    const v = new KmsCpfVault('alias/luxis-cpf', client as never)
    expect(await v.encrypt(CPF)).not.toBe(await v.encrypt(CPF))
  })

  it('adulteração do payload é detectada', async () => {
    const { client } = fakeKms()
    const v = new KmsCpfVault('alias/luxis-cpf', client as never)
    const raw = Buffer.from((await v.encrypt(CPF)).slice(4), 'base64')
    raw[raw.length - 1] ^= 1
    await expect(v.decrypt(`v1k:${raw.toString('base64')}`)).rejects.toThrow()
  })

  it('sem CPF_KMS_KEY_ID dá erro claro', async () => {
    const { client } = fakeKms()
    await expect(
      new KmsCpfVault(undefined, client as never).encrypt(CPF)
    ).rejects.toThrow(/CPF_KMS_KEY_ID/)
  })

  it('formato inválido é rejeitado', async () => {
    const { client } = fakeKms()
    await expect(
      new KmsCpfVault('alias/x', client as never).decrypt('v1:xx')
    ).rejects.toThrow(/formato/i)
  })
})

describe('createCpfVault / seleção do provedor', () => {
  const base = { vaultKey: chave(), kmsKeyId: undefined, region: 'us-east-2' }

  it('padrão local fora de produção', () => {
    const v = createCpfVault({
      ...base,
      provider: undefined,
      isProduction: false
    })
    expect(v).toBeInstanceOf(LocalCpfVault)
  })

  it('em produção sem provedor configurado: erro claro, nunca local', () => {
    expect(() =>
      createCpfVault({ ...base, provider: undefined, isProduction: true })
    ).toThrow(/CPF_VAULT_PROVIDER/)
  })

  it('em produção com local explícito é permitido (decisão consciente)', () => {
    expect(
      createCpfVault({ ...base, provider: 'local', isProduction: true })
    ).toBeInstanceOf(LocalCpfVault)
  })

  it('kms exige CPF_KMS_KEY_ID', () => {
    expect(() =>
      createCpfVault({ ...base, provider: 'kms', isProduction: true })
    ).toThrow(/CPF_KMS_KEY_ID/)
    expect(
      createCpfVault({
        ...base,
        provider: 'kms',
        kmsKeyId: 'alias/luxis-cpf',
        isProduction: true
      })
    ).toBeInstanceOf(KmsCpfVault)
  })

  it('provedor desconhecido é rejeitado', () => {
    expect(() =>
      createCpfVault({ ...base, provider: 'xyz', isProduction: false })
    ).toThrow(/CPF_VAULT_PROVIDER/)
  })

  it('LazyCpfVault só resolve no uso (o arranque não quebra)', async () => {
    const lazy = new LazyCpfVault(() =>
      createCpfVault({ ...base, provider: undefined, isProduction: true })
    )
    await expect(lazy.encrypt(CPF)).rejects.toThrow(/CPF_VAULT_PROVIDER/)
  })
})
