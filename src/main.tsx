import React, { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/inter/wght.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-700.css";
import { detectAppSurface } from "./app/routeRegistry";
import { failServerArticleRead, initializeDocumentMetadata } from "./app/documentMetadata";
import { AppErrorBoundary } from "./shared/components/AppErrorBoundary";
import { initializeAppearance } from "./shared/appearance";
import "./styles.css";
import "./interface.css";

const appSurface = detectAppSurface();
initializeDocumentMetadata();
document.documentElement.dataset.interface = "calm";
document.documentElement.dataset.appSurface = appSurface;
initializeAppearance();
const RootApp =
  appSurface === "identity-bridge"
    ? lazy(() => import("./features/identity/SocialIdentityBridge"))
    : appSurface === "publish"
      ? lazy(() => import("./features/publish/PublishRoot"))
      : appSurface === "pay"
        ? lazy(() => import("./features/pay/PayRoot"))
      : appSurface === "jobs"
        ? lazy(() => import("./features/jobs/JobsRoot"))
      : appSurface === "permission"
        ? lazy(() => import("./features/permission/PermissionRoot"))
      : appSurface === "liquidity"
        ? lazy(() => import("./features/liquidity/LiquidityRoot"))
      : appSurface === "code"
        ? lazy(() => import("./features/code/CodeRoot"))
      : appSurface === "search"
        ? lazy(() => import("./features/search/SearchRoot"))
      : appSurface === "landing"
        ? lazy(() => import("./features/landing/LandingRoot"))
        : appSurface === "boost"
          ? lazy(() => import("./features/boost/BoostRoot"))
          : lazy(() => import("./App"));

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <AppErrorBoundary onError={failServerArticleRead}>
      <Suspense fallback={<div role="status">Loading ProofOfWork.Me…</div>}>
        <RootApp />
      </Suspense>
    </AppErrorBoundary>
  </React.StrictMode>,
);
