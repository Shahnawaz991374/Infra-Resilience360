import { ReactNode } from 'react'

type PortalBackgroundProps = {
  children: ReactNode
}

export default function PortalBackground({ children }: PortalBackgroundProps) {
  const imageUrl = `${import.meta.env.BASE_URL}assets/images/disaster_dashboard_bg.png`

  return (
    <div
      className="min-h-screen w-full bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: `url('${imageUrl}')` }}
    >
      <div className="min-h-screen w-full bg-black/20">{children}</div>
    </div>
  )
}
