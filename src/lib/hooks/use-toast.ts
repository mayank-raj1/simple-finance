"use client"

import { toast as sonnerToast } from "sonner"

type ToastOptions = {
  title?: string
  description?: string
  variant?: "default" | "destructive"
}

export function toast({ title, description, variant }: ToastOptions) {
  if (variant === "destructive") {
    sonnerToast.error(title, { description })
    return
  }

  sonnerToast.success(title, { description })
}

// Simple wrapper around sonner to provide a compatible API
export function useToast() {
  return { toast }
}
