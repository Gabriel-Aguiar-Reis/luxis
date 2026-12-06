// CPF mascarado do backend ("***.***.***-45") com pontos no lugar dos asteriscos,
// que ficam feios em tabela. Só troca a máscara; o valor continua o mesmo.
export function formatCpfMask(mask: string | null | undefined) {
  return mask ? mask.replace(/\*/g, '•') : null
}
