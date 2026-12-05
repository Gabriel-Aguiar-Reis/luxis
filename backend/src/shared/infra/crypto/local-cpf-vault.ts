import { CpfVault } from '@/shared/infra/crypto/cpf-vault.port'
import {
  gcmDecrypt,
  gcmEncrypt,
  parseKey32
} from '@/shared/infra/crypto/key.util'

const PREFIX = 'v1:'

/**
 * Adaptador local (dev/teste): AES-256-GCM com `CPF_VAULT_KEY`.
 * Formato: `v1:<base64(iv|tag|ct)>`.
 */
export class LocalCpfVault implements CpfVault {
  constructor(private readonly keyBase64: string | undefined) {}

  async encrypt(cpfDigits: string): Promise<string> {
    const key = parseKey32(this.keyBase64, 'CPF_VAULT_KEY')
    return PREFIX + gcmEncrypt(key, cpfDigits).toString('base64')
  }

  async decrypt(cipher: string): Promise<string> {
    const key = parseKey32(this.keyBase64, 'CPF_VAULT_KEY')
    if (!cipher.startsWith(PREFIX)) {
      throw new Error('Cifra de CPF com formato desconhecido')
    }
    return gcmDecrypt(key, Buffer.from(cipher.slice(PREFIX.length), 'base64'))
  }
}
