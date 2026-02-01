"use client"

import { toast as sonnerToast } from "sonner"

// Simple wrapper around sonner to provide a compatible API
export function useToast() {
  return {
    toast: ({ title, description, variant }: {
      title?: string;
      description?: string;
      variant?: "default" | "destructive"
    }) => {
      if (variant === "destructive") {
        sonnerToast.error(title, { description })
      } else {
        sonnerToast.success(title, { description })
      }
    }
  }
}

export { sonnerToast as toast }
