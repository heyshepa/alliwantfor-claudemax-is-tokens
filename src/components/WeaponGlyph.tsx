// Petits dessins des armes spéciales de l'armurerie, faits à la main en SVG (pas de modèle
// téléchargé) : la Sainte Grenade et les armes cachées inspirées de jeux vidéo.
import { useId } from 'react'
import type { Special } from '@/lib/weapons'

export function WeaponGlyph({ kind, className }: { kind: Special; className?: string }) {
  const clip = useId()
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {kind === 'holy' && (
        <>
          <circle cx="12" cy="14.5" r="7" fill="rgb(235,190,70)" />
          <circle cx="10" cy="12" r="2.2" fill="rgb(255,236,170)" />
          <path d="M5.5 14.5h13" stroke="rgb(170,120,30)" strokeWidth="1.2" />
          <path d="M12 1.5v6M9.3 3.8h5.4" stroke="rgb(255,226,120)" strokeWidth="1.8" />
        </>
      )}
      {kind === 'bfg' && (
        <>
          <rect x="2" y="8" width="16" height="9" rx="1.5" fill="rgb(70,78,72)" />
          <rect x="4" y="17" width="4" height="4" fill="rgb(52,58,54)" />
          <circle cx="18.5" cy="12.5" r="4.5" fill="rgb(90,255,110)" />
          <circle cx="18.5" cy="12.5" r="2" fill="rgb(220,255,220)" />
        </>
      )}
      {kind === 'gravity' && (
        <>
          <rect x="2" y="9" width="12" height="7" rx="1" fill="rgb(70,70,74)" />
          <rect x="4" y="16" width="3.5" height="4.5" fill="rgb(52,52,56)" />
          <path d="M14 9l7-4M14 16l7 4M14 12.5h8" stroke="rgb(255,160,40)" strokeWidth="2" />
        </>
      )}
      {kind === 'portal' && (
        <>
          <rect x="2" y="10" width="13" height="6" rx="3" fill="rgb(236,238,240)" />
          <rect x="4" y="16" width="3" height="4" rx="1" fill="rgb(200,204,208)" />
          <ellipse
            cx="18.5"
            cy="8"
            rx="3"
            ry="5"
            fill="none"
            stroke="rgb(90,170,255)"
            strokeWidth="2"
          />
          <ellipse
            cx="18.5"
            cy="17"
            rx="2.4"
            ry="4"
            fill="none"
            stroke="rgb(255,150,40)"
            strokeWidth="1.6"
          />
        </>
      )}
      {kind === 'raygun' && (
        <>
          <path d="M3 10h9l3 2.5-3 2.5H3z" fill="rgb(200,60,60)" />
          <rect x="4" y="15" width="3" height="5" rx="1" fill="rgb(150,40,40)" />
          <path d="M16 8v9M18.5 7v11M21 8.5v8" stroke="rgb(120,255,80)" strokeWidth="1.6" />
        </>
      )}
      {kind === 'respect' && (
        <>
          <path
            d="M4 5h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-9l-4 3.5V17H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"
            fill="rgb(255,200,60)"
          />
          <path d="M12 7.5v5" stroke="rgb(40,30,20)" strokeWidth="2" strokeLinecap="round" />
          <circle cx="12" cy="14.8" r="1.1" fill="rgb(40,30,20)" />
        </>
      )}
      {kind === 'kaiju' && (
        <>
          <clipPath id={`${clip}-k`}>
            <circle cx="12" cy="12" r="10" />
          </clipPath>
          <image
            href="/kaiju/pose-6.webp"
            x="0"
            y="1"
            width="24"
            height="24"
            preserveAspectRatio="xMaxYMin slice"
            clipPath={`url(#${clip}-k)`}
          />
          <circle cx="12" cy="12" r="10" fill="none" stroke="rgb(120,220,255)" strokeWidth="1.6" />
        </>
      )}
      {kind === 'invoke' && (
        <>
          <clipPath id={`${clip}-i`}>
            <circle cx="12" cy="12" r="10" />
          </clipPath>
          <image
            href="/peres-noel/enfer/diable-1.webp"
            x="2"
            y="2"
            width="20"
            height="20"
            clipPath={`url(#${clip}-i)`}
          />
          <circle cx="12" cy="12" r="10" fill="none" stroke="rgb(255,90,40)" strokeWidth="1.6" />
        </>
      )}
      {kind === 'pierre' && (
        <>
          <clipPath id={clip}>
            <circle cx="12" cy="12" r="10" />
          </clipPath>
          <image
            href="/lapin/pierre.webp"
            x="2"
            y="2"
            width="20"
            height="20"
            clipPath={`url(#${clip})`}
          />
          <circle cx="12" cy="12" r="10" fill="none" stroke="rgb(230,120,70)" strokeWidth="1.6" />
        </>
      )}
      {kind === 'sheep' && (
        <>
          <circle cx="9" cy="12" r="4.5" fill="rgb(245,245,240)" />
          <circle cx="13" cy="11" r="4.5" fill="rgb(245,245,240)" />
          <circle cx="11" cy="15" r="4" fill="rgb(232,232,226)" />
          <ellipse cx="18.5" cy="11.5" rx="3" ry="2.4" fill="rgb(40,36,34)" />
          <path d="M8 18.5v3M14 18.5v3" stroke="rgb(40,36,34)" strokeWidth="1.6" />
        </>
      )}
    </svg>
  )
}
