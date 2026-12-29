import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useDebounce } from "./useDebounce";

// Filter, pencarian, dan halaman disimpan di query string URL (Bagian 7.5).
// Pencarian dikirim ke server setelah jeda 400 ms.
export function useListParams(defaults = {}) {
  const [sp, setSp] = useSearchParams();
  const get = (k) => sp.get(k) ?? defaults[k] ?? "";

  const [search, setSearch] = useState(get("q"));
  const debounced = useDebounce(search, 400);

  const update = useCallback(
    (patch, { resetPage = true } = {}) => {
      setSp(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(patch)) {
            if (v === "" || v == null) next.delete(k);
            else next.set(k, String(v));
          }
          if (resetPage && !("page" in patch)) next.delete("page");
          return next;
        },
        { replace: true },
      );
    },
    [setSp],
  );

  useEffect(() => {
    if (debounced !== (sp.get("q") ?? "")) update({ q: debounced.trim() });
  }, [debounced]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    page: Number(get("page")) || 1,
    perPage: Number(get("per_page")) || 20,
    q: sp.get("q") ?? "",
    status: get("status"),
    search,
    setSearch,
    setPage: (page) => update({ page: page > 1 ? page : "" }, { resetPage: false }),
    setPerPage: (n) => update({ per_page: n === 20 ? "" : n }),
    setStatus: (s) => update({ status: s }),
    // Filter tambahan khusus satu halaman
    param: get,
    setParam: (k, v) => update({ [k]: v }),
  };
}
