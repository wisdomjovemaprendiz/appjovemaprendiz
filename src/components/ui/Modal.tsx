"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

const modalStack: string[] = [];

let previousBodyOverflow = "";

export function Modal({
  open,
  title,
  description,
  children,
  onClose,
  size = "lg",
}: {
  open: boolean;
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  size?: "md" | "lg" | "xl" | "wide";
}) {
  const id = useId();
  const titleId = `${id}-title`;
  const closeRef = useRef(onClose);
  const [layer, setLayer] = useState(0);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    const previousFocus =
      document.activeElement as HTMLElement | null;

    if (modalStack.length === 0) {
      previousBodyOverflow = document.body.style.overflow;
    }

    modalStack.push(id);
    setLayer(modalStack.length);
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      const isTop = modalStack[modalStack.length - 1] === id;

      if (isTop && event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);

      const wasTop =
        modalStack[modalStack.length - 1] === id;

      const index = modalStack.indexOf(id);

      if (index >= 0) {
        modalStack.splice(index, 1);
      }

      if (modalStack.length === 0) {
        document.body.style.overflow = previousBodyOverflow;
      }

      if (wasTop && previousFocus?.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [open, id]);

  if (!open || typeof document === "undefined") {
    return null;
  }

  const sizeClass = {
    md: "max-w-2xl",
    lg: "max-w-4xl",
    xl: "max-w-6xl",
    wide: "max-w-[1500px]",
  }[size];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      style={{ zIndex: 100 + layer * 10 }}
      className="fixed inset-0 flex items-center justify-center bg-blue-950/50 p-3 backdrop-blur-sm sm:p-5"
    >
      <div
        className={`flex max-h-[94dvh] w-full min-w-0 ${sizeClass} flex-col overflow-hidden rounded-2xl bg-white shadow-2xl`}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="break-words text-xl font-black text-blue-950"
            >
              {title}
            </h2>

            {description && (
              <p className="mt-1 text-sm font-medium text-slate-500">
                {description}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-blue-950"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto p-4 sm:p-5">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}