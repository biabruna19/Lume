/**
 * Conexão com o banco (Open Finance pela Pluggy) e importação de extrato (OFX) ficam para a
 * parte 2 do LUME. Para ligar: configure a Pluggy e a função `bank` (docs/07 §6) e crie, na
 * Vercel, `VITE_OPEN_FINANCE=on`. Desligada, a tela Bancos só avisa que chega depois.
 */
export const BANK_LINK_ENABLED = import.meta.env.VITE_OPEN_FINANCE === 'on'
export const BANK_LATER = 'A conexão com o banco e a importação de extrato chegam em uma próxima versão do LUME.'
