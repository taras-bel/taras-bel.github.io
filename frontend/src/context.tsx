import { createContext, createSignal, onCleanup, onMount, useContext, type Accessor, type ParentComponent } from "solid-js";
import type { Product } from "./types";
import { api } from "./api";
import { startAutoTranslator } from "./i18n/autoTranslate";

interface AppCtxValue {
  products: Accessor<Product[]>;
  loading: Accessor<boolean>;
  error: Accessor<string | null>;
  reload: () => Promise<void>;
  bySlug: (slug: string) => Product | undefined;
  notifyOpen: Accessor<boolean>;
  notifyProduct: Accessor<string>;
  openNotify: (product?: string) => void;
  closeNotify: () => void;
}

const AppCtx = createContext<AppCtxValue>();

export const AppProvider: ParentComponent = (props) => {
  const [products, setProducts] = createSignal<Product[]>([]);
  const [loading, setLoading] = createSignal(true);
  const [error, setError] = createSignal<string | null>(null);

  const [notifyOpen, setNotifyOpen] = createSignal(false);
  const [notifyProduct, setNotifyProduct] = createSignal("all");

  const reload = async () => {
    setLoading(true);
    setError(null);
    try {
      setProducts(await api.projects());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось получить данные с сервера");
    } finally {
      setLoading(false);
    }
  };
  void reload();

  onMount(() => {
    const cleanup = startAutoTranslator();
    onCleanup(cleanup);
  });

  return (
    <AppCtx.Provider
      value={{
        products,
        loading,
        error,
        reload,
        bySlug: (slug) => products().find((p) => p.slug === slug),
        notifyOpen,
        notifyProduct,
        openNotify: (product = "all") => {
          setNotifyProduct(product);
          setNotifyOpen(true);
        },
        closeNotify: () => setNotifyOpen(false),
      }}
    >
      {props.children}
    </AppCtx.Provider>
  );
};

export function useApp(): AppCtxValue {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error("AppProvider is required");
  return ctx;
}
