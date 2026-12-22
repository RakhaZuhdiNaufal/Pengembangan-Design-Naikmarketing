import { MutationCache, QueryClient } from "@tanstack/react-query";
import { useUiStore } from "../stores/uiStore.js";

export const queryClient = new QueryClient({
  // Mutasi yang menampilkan errornya sendiri memakai meta.inlineError.
  mutationCache: new MutationCache({
    onError: (error, _vars, _ctx, mutation) => {
      if (!mutation.meta?.inlineError) useUiStore.getState().notify(error.message, "error");
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // Error 4xx tidak akan berubah kalau diulang.
      retry: (count, error) => count < 2 && !(error.status >= 400 && error.status < 500),
    },
  },
});
