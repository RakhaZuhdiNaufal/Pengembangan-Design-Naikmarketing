import { toast } from "@/stores/toastStore";
import { errorMessage, fieldErrors } from "@/api/client";

// Tampilkan error validasi backend di field form; selain itu sebagai toast
export function applyServerErrors(err, setError) {
  const fields = fieldErrors(err);
  const keys = Object.keys(fields);
  keys.forEach((k) => setError(k, { message: fields[k] }));
  if (!keys.length) toast.error(errorMessage(err));
}

// Angka dari input: kosong -> null
export const intOrNull = (v) => (v === "" || v == null || Number.isNaN(Number(v)) ? null : Number(v));
