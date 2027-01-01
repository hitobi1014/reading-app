import * as React from "react"
import { cn } from "cn"
import { Dialog as SheetPrimitive } from "radix-ui"

import { processExit } from "@/components/motion"
import { DialogOverlay } from "@/components/ui/dialog"

function Sheet({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Root>) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />
}

/** 화면 아래에서 올라오는 창 */
function SheetContent({
  className,
  style,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content>) {
  const [keyboard, setKeyboard] = React.useState(0)

  // 폰의 키보드는 화면 크기를 바꾸지 않고 위에 덮이므로, 가려진 만큼 창을 올린다
  React.useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const handleResize = () =>
      setKeyboard(
        Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
      )
    handleResize()
    viewport.addEventListener("resize", handleResize)
    viewport.addEventListener("scroll", handleResize)
    return () => {
      viewport.removeEventListener("resize", handleResize)
      viewport.removeEventListener("scroll", handleResize)
    }
  }, [])

  return (
    <SheetPrimitive.Portal>
      <DialogOverlay />
      <SheetPrimitive.Content
        ref={processExit}
        data-slot="sheet-content"
        style={{
          bottom: keyboard,
          maxHeight: `calc(100dvh - ${keyboard + 16}px)`,
          ...style,
        }}
        className={cn(
          "fixed inset-x-0 z-50 mx-auto grid w-full max-w-lg gap-4 overflow-y-auto rounded-t-lg border border-b-0 bg-background p-5 shadow-lg duration-200 ease-drawer outline-none data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:animate-in data-[state=open]:duration-280 data-[state=open]:slide-in-from-bottom motion-reduce:animate-none",
          className
        )}
        {...props}
      />
    </SheetPrimitive.Portal>
  )
}

function SheetTitle({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn("text-xl", className)}
      {...props}
    />
  )
}

export { Sheet, SheetContent, SheetTitle }
