"use client";

import { useEffect, useRef, ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
  title?: string;
  size?: "sm" | "md" | "lg" | "xl" | "full";
  showCloseButton?: boolean;
  headerClassName?: string;
  titleClassName?: string;
}

export function Modal({
  isOpen,
  onClose,
  children,
  title,
  size = "lg",
  showCloseButton = true,
  headerClassName = "",
  titleClassName = "",
}: ModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);

  // Handle escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  // Focus management
  useEffect(() => {
    if (isOpen) {
      previousActiveElement.current = document.activeElement as HTMLElement;
      modalRef.current?.focus();
    } else {
      previousActiveElement.current?.focus();
    }
  }, [isOpen]);

  // Prevent body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }

    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  // Handle backdrop click
  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  if (!isOpen) return null;

  const sizeClasses = {
    sm: "max-w-md",
    md: "max-w-2xl",
    lg: "max-w-4xl",
    xl: "max-w-6xl",
    full: "max-w-[95vw]",
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a1a1c]/55 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-sm animate-fadeIn max-sm:p-3 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? "modal-title" : undefined}
    >
      <div
        ref={modalRef}
        className={`relative w-full ${sizeClasses[size]} bg-surface text-ink border border-line rounded-[20px] shadow-pop max-h-[90vh] supports-[height:1dvh]:max-h-[90dvh] flex flex-col animate-slideUp`}
        tabIndex={-1}
      >
        {/* Header */}
        {(title || showCloseButton) && (
          <div className={`flex items-center justify-between gap-3 px-6 py-4 max-sm:px-5 max-sm:py-3 border-b rounded-t-[20px] ${headerClassName || "border-line"}`}>
            {title && (
              <h2
                id="modal-title"
                className={titleClassName || "text-xl font-bold tracking-tight text-ink"}
              >
                {title}
              </h2>
            )}
            {showCloseButton && (
              <button
                onClick={onClose}
                className={`grid size-9 shrink-0 place-items-center rounded-lg transition-colors pointer-coarse:size-11 ${headerClassName ? "hover:bg-white/10" : "hover:bg-hover"}`}
                aria-label="Close"
              >
                <X className={`h-5 w-5 ${headerClassName ? "text-white" : "text-ink-3"}`} />
              </button>
            )}
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-6 py-4 max-sm:px-5">
          {children}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
