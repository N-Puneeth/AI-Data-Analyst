import { useEffect, useRef, useState } from 'react';

type Errors = Record<string, string | undefined>;

/** Error messages per field. After a failed submit the focus moves to the first wrong field. */
export function useFieldErrors() {
  const [errors, setErrors] = useState<Errors>({});
  const [failedSubmits, setFailedSubmits] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (failedSubmits > 0) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [failedSubmits]);

  /** Show the errors. Returns true when there are none. */
  const check = (found: Errors) => {
    setErrors(found);
    const isValid = !Object.values(found).some(Boolean);
    if (!isValid) setFailedSubmits((count) => count + 1);
    return isValid;
  };

  const clear = (field: string) => setErrors((all) => ({ ...all, [field]: undefined }));

  return { errors, check, clear, formRef };
}
