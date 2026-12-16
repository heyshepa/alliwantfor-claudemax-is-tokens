import { useState } from 'react'
import { Button } from '@/components/ui/button'

export function HomePage() {
  const [count, setCount] = useState(0)

  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-bold">Hackathon de Noël</h1>
      <p className="text-muted-foreground">
        Le projet tourne. Modifiez <code>src/pages/HomePage.tsx</code> et enregistrez : la page se
        met à jour sans rechargement.
      </p>
      <Button onClick={() => setCount((c) => c + 1)}>Compteur : {count}</Button>
    </section>
  )
}
