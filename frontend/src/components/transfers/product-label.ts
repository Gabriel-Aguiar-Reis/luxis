/** Nome da peça numa transferência: modelo, senão nº de série, senão aviso. */
export function transferProductLabel(
  row: { modelName: string | null; serialNumber: string },
  removedLabel: string
): string {
  return row.modelName || row.serialNumber || removedLabel
}
