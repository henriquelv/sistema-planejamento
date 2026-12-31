import { gerarXlsx, type Planilha } from './xlsx'

export function baixarBlob(nome: string, blob: Blob) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export function baixarXlsx(nome: string, planilhas: Planilha[]) {
  baixarBlob(nome, new Blob([gerarXlsx(planilhas) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
}
