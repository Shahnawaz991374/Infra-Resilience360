import { createBrowserRouter } from "react-router";
import Home from "./pages/Home";
import Planner from "./pages/Planner";
import Results from "./pages/Results";
import NotFound from "./pages/NotFound";

/** Match parent app paths like /Resilience360/smart-construction/… (not only /smart-construction/…). */
const resolveSmartConstructionBasename = () => {
  if (typeof window === "undefined") {
    return "/smart-construction";
  }
  const marker = "/smart-construction";
  const index = window.location.pathname.indexOf(marker);
  if (index === -1) {
    return "/";
  }
  return window.location.pathname.slice(0, index + marker.length);
};

export const router = createBrowserRouter(
  [
    {
      path: "/",
      Component: Home,
    },
    // Shell loads this iframe as …/smart-construction/index.html — remainder must match Home.
    {
      path: "index.html",
      Component: Home,
    },
    {
      path: "/planner",
      Component: Planner,
    },
    {
      path: "/results",
      Component: Results,
    },
    {
      path: "*",
      Component: NotFound,
    },
  ],
  {
    basename: resolveSmartConstructionBasename(),
  },
);
