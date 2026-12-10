/**
 * Compartilhar por WhatsApp ou pelo menu do celular. O app só abre a conversa
 * com o texto pronto: quem escolhe o contato e envia é a pessoa.
 */
export const whatsappUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`

/** Menu de compartilhar do celular; sem ele, abre o WhatsApp. */
export async function shareText(text: string, title = 'LUME') {
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title, text })
      return
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return
    }
  }
  window.open(whatsappUrl(text), '_blank', 'noopener')
}
