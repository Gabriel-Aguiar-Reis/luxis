/** Token de injeção da porta do cofre de CPF. */
export const CPF_VAULT = 'CpfVault'

/**
 * Cofre de CPF. `decrypt` só pode ser chamado por `CustomerCpfService.decryptOwnCpf`
 * (exportação da própria cliente); um teste varre o código e falha se outro
 * arquivo o chamar.
 */
export interface CpfVault {
  encrypt(cpfDigits: string): Promise<string>
  decrypt(cipher: string): Promise<string>
}
