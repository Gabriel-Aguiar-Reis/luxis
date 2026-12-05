import { Inject, Injectable, NotFoundException } from '@nestjs/common'
import { UUID } from 'crypto'
import { CustomerRepository } from '@/modules/customer/domain/repositories/customer.repository'
import { Cpf } from '@/modules/customer/domain/value-objects/cpf.vo'
import { CpfHasher } from '@/shared/infra/crypto/cpf-hasher'
import { CPF_VAULT, CpfVault } from '@/shared/infra/crypto/cpf-vault.port'

export interface ProtectedCpf {
  hash: string
  cipher: string
  mask: string
}

/**
 * Proteção do CPF da cliente: hash (busca/duplicidade), cifra (recuperável só
 * pela exportação da própria titular) e máscara (exibição). O CPF em claro
 * nunca é registrado em log nem devolvido por este serviço, exceto em
 * `decryptOwnCpf`.
 */
@Injectable()
export class CustomerCpfService {
  constructor(
    @Inject('CpfHasher') private readonly hasher: CpfHasher,
    @Inject(CPF_VAULT) private readonly vault: CpfVault,
    @Inject('CustomerRepository')
    private readonly customerRepository: CustomerRepository
  ) {}

  async protect(cpfRaw: string): Promise<ProtectedCpf> {
    const cpf = new Cpf(cpfRaw)
    return {
      hash: this.hasher.hash(cpf.getValue()),
      cipher: await this.vault.encrypt(cpf.getValue()),
      mask: cpf.mask()
    }
  }

  /** O CPF já está em uso por outra cliente? (consulta pelo hash) */
  async isTaken(cpfRaw: string, exceptCustomerId?: UUID): Promise<boolean> {
    const hash = this.hasher.hash(new Cpf(cpfRaw).getValue())
    const found = await this.customerRepository.findByCpfHash(hash)
    return !!found && found.id !== exceptCustomerId
  }

  /**
   * ATENÇÃO: único ponto do sistema que decifra CPF. Deve ser usado SÓ pela
   * exportação de dados da própria cliente (`GET /me/export`, tarefa 2.5).
   * Nenhum endpoint, log ou resposta administrativa pode chamá-lo; o teste
   * "Guarda: só o CustomerCpfService decifra CPF" falha se outro arquivo
   * chamar `vault.decrypt`.
   */
  async decryptOwnCpf(customerId: UUID): Promise<string | null> {
    const customer = await this.customerRepository.findById(customerId)
    if (!customer) throw new NotFoundException('Customer not found')
    if (!customer.cpfCipher) return null
    return this.vault.decrypt(customer.cpfCipher)
  }
}
