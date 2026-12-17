import { Link } from 'react-router'
import { PackageX } from 'lucide-react'
import { Card, Empty } from '@/components/kit'

export function NotFoundPage() {
  return (
    <Card className="mx-auto max-w-lg animate-rise">
      <Empty icon={PackageX} title="Ce cadeau s’est perdu dans la cheminée">
        La page demandée n’existe pas, ou plus : les familles fondent comme neige au soleil le
        lendemain de leur fête.{' '}
        <Link to="/" className="font-semibold text-christmas-red">
          Retour au sapin
        </Link>
      </Empty>
    </Card>
  )
}
