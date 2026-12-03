import { FolderKanban, Target } from 'lucide-react'

import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'

/** Metas e projetos. Implementação na Etapa 8. */
export function GoalsPage() {
  return (
    <div className="space-y-4 pt-5 lg:pt-2">
      <PageHeader title="Metas" subtitle="Planeje seus sonhos e acompanhe o progresso." />
      <EmptyState icon={Target} title="Metas" description="Objetivos pessoais e financeiros, com prazo, etapas e simulação de economia." stage="Etapa 8" />
      <EmptyState icon={FolderKanban} title="Projetos" description="Viagens, mudanças e projetos pessoais com tarefas associadas." stage="Etapa 8" />
    </div>
  )
}
