import { ReactNode } from 'react'

type PortalBackgroundProps = {
  children: ReactNode
}

export default function PortalBackground({ children }: PortalBackgroundProps) {
  return (
    <div
      className="min-h-screen w-full bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: "url('/assets/images/disaster_dashboard_bg.png')" }}
    >
      <div className="min-h-screen w-full bg-black/20">{children}</div>
    </div>
  )
}
