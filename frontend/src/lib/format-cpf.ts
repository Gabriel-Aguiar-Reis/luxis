// CPF mascarado do backend ("***.***.***-45") com X no lugar dos asteriscos: o
// asterisco fica no alto da linha e destoa dos pontos e dos dígitos; o X assenta
// na linha de base. Só troca a máscara; o valor continua o mesmo.
export function formatCpfMask(mask: string | null | undefined) {
  return mask ? mask.replace(/\*/g, 'X') : null
}
