import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type CaptureModalContextValue = {
  open: boolean;
  openCapture: () => void;
  closeCapture: () => void;
  memoryEpoch: number;
  lastCapturedId: string | null;
  bumpMemory: (id?: string | null) => void;
};

const CaptureModalContext = createContext<CaptureModalContextValue | null>(null);

export function CaptureModalProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [memoryEpoch, setMemoryEpoch] = useState(0);
  const [lastCapturedId, setLastCapturedId] = useState<string | null>(null);

  const openCapture = useCallback(() => setOpen(true), []);
  const closeCapture = useCallback(() => setOpen(false), []);
  const bumpMemory = useCallback((id?: string | null) => {
    setLastCapturedId(id ?? null);
    setMemoryEpoch((value) => value + 1);
  }, []);

  const value = useMemo(
    () => ({
      open,
      openCapture,
      closeCapture,
      memoryEpoch,
      lastCapturedId,
      bumpMemory,
    }),
    [open, openCapture, closeCapture, memoryEpoch, lastCapturedId, bumpMemory],
  );

  return <CaptureModalContext.Provider value={value}>{children}</CaptureModalContext.Provider>;
}

export function useCaptureModal() {
  const ctx = useContext(CaptureModalContext);
  if (!ctx) throw new Error("CaptureModalProvider missing");
  return ctx;
}
