import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-bold">Page introuvable</h1>
      <Link to="/" className="underline">
        Retour à l'accueil
      </Link>
    </section>
  )
}
