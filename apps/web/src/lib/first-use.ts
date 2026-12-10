import { useState } from 'react'

const key = (name: string) => `lume.used.${name}`

/**
 * Exemplos nos campos só na primeira vez: depois que a pessoa usa a função,
 * o exemplo some. Guardado neste aparelho.
 */
export function useFirstUse(name: string): [first: boolean, markUsed: () => void] {
  const [first, setFirst] = useState(() => {
    try {
      return localStorage.getItem(key(name)) !== '1'
    } catch {
      return true
    }
  })
  const markUsed = () => {
    if (!first) return
    try {
      localStorage.setItem(key(name), '1')
    } catch {
      /* sem armazenamento: o exemplo só some nesta tela */
    }
    setFirst(false)
  }
  return [first, markUsed]
}
