import { Apple, BookOpen, Dumbbell, Flower2, Footprints, GlassWater, GraduationCap, Heart, Moon, Pill, type LucideIcon } from 'lucide-react'

import type { HabitIcon } from './habits'

export const habitIcon: Record<HabitIcon, { icon: LucideIcon; label: string }> = {
  water: { icon: GlassWater, label: 'Água' },
  book: { icon: BookOpen, label: 'Leitura' },
  study: { icon: GraduationCap, label: 'Estudo' },
  workout: { icon: Dumbbell, label: 'Treino' },
  sleep: { icon: Moon, label: 'Sono' },
  meditate: { icon: Flower2, label: 'Meditação' },
  walk: { icon: Footprints, label: 'Caminhada' },
  food: { icon: Apple, label: 'Alimentação' },
  pill: { icon: Pill, label: 'Remédio' },
  heart: { icon: Heart, label: 'Outro' },
}
