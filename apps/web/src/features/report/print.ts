/** "Salvar em PDF": abre a impressão do navegador no modo claro (fundo branco). */
export function printAsPdf(title: string) {
  const root = document.documentElement
  const mode = root.dataset.mode
  const docTitle = document.title
  root.dataset.mode = 'light'
  document.title = title // vira o nome sugerido do arquivo PDF
  try {
    window.print()
  } finally {
    root.dataset.mode = mode
    document.title = docTitle
  }
}
