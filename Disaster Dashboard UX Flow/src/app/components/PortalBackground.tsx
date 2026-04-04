import { ReactNode } from 'react'
import dashboardBackground from '../../assets/images/disaster_dashboard_bg.png'

type PortalBackgroundProps = {
  children: ReactNode
}

export default function PortalBackground({ children }: PortalBackgroundProps) {
  const imageUrl = dashboardBackground

  return (
    <div
      className="min-h-screen w-full bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: `url('${imageUrl}')` }}
    >
      <div className="min-h-screen w-full bg-black/20">{children}</div>
    </div>
  )
}
