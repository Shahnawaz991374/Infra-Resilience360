import { ReactNode } from 'react'

type ModuleBackgroundProps = {
  children: ReactNode
}

export default function ModuleBackground({ children }: ModuleBackgroundProps) {
  return (
    <div
      className="min-h-screen w-full bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: "url('/assets/images/smart_construction_bg.png')" }}
    >
      <div className="min-h-screen w-full bg-black/20">{children}</div>
    </div>
  )
}
