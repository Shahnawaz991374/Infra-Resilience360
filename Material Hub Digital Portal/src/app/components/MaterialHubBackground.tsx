import { ReactNode } from "react";

type MaterialHubBackgroundProps = {
  children: ReactNode;
};

export function MaterialHubBackground({ children }: MaterialHubBackgroundProps) {
  return (
    <div
      className="min-h-screen w-full bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: `url(${import.meta.env.BASE_URL}assets/images/material_hub_bg.png)` }}
    >
      <div className="min-h-screen w-full bg-white/15">{children}</div>
    </div>
  );
}
