import { createEffect, on, onCleanup, onMount, type ParentComponent } from "solid-js";
import { Navigate, Route, Router, useLocation } from "@solidjs/router";
import { trackHit } from "./analytics";
import { AppProvider } from "./context";
import { Navbar } from "./components/Navbar";
import { Footer } from "./components/Footer";
import { NotifyModal } from "./components/NotifyModal";
import { Home } from "./pages/Home";
import { ProductPage } from "./pages/ProductPage";
import { RoadmapPage } from "./pages/RoadmapPage";

const Shell: ParentComponent = (props) => {
  const loc = useLocation();
  let currentHitUrl = window.location.origin + loc.pathname + loc.search;

  onMount(() => {
    const url = currentHitUrl;
    const ref = document.referrer || undefined;
    const timer = setTimeout(() => trackHit(url, ref), 120);
    onCleanup(() => clearTimeout(timer));
  });

  createEffect(on(() => [loc.pathname, loc.search] as const, ([pathname, search]) => {
    const nextUrl = window.location.origin + pathname + search;
    if (nextUrl === currentHitUrl) return;
    const referer = currentHitUrl;
    currentHitUrl = nextUrl;
    const timer = setTimeout(() => trackHit(nextUrl, referer), 120);
    onCleanup(() => clearTimeout(timer));
  }, { defer: true }));

  createEffect(() => {
    const hash = loc.hash;
    const pathname = loc.pathname;
    if (hash) {
      setTimeout(() => {
        document.getElementById(hash.replace(/^#/, ""))?.scrollIntoView({ behavior: "smooth" });
      }, 60);
    } else {
      void pathname;
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }
  });

  return (
    <AppProvider>
      <Navbar />
      <main>{props.children}</main>
      <Footer />
      <NotifyModal />
    </AppProvider>
  );
};

export default function App() {
  return (
    <Router root={Shell}>
      <Route path="/" component={Home} />
      <Route path="/onyxine" component={() => <ProductPage slug="onyxine" />} />
      <Route path="/rosa" component={() => <ProductPage slug="rosa" />} />
      <Route path="/opaline" component={() => <ProductPage slug="opaline" />} />
      <Route path="/roadmap" component={RoadmapPage} />
      <Route path="*" component={() => <Navigate href="/" />} />
    </Router>
  );
}
