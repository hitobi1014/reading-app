import * as React from "react"
import { cn } from "cn"
import { Dialog as SheetPrimitive } from "radix-ui"
import { useComposedRefs } from "radix-ui/internal"
import { flushSync } from "react-dom"

import { processExit, processIsCalm } from "@/components/motion"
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
  const content = React.useRef<HTMLDivElement>(null)
  const composedRef = useComposedRefs(content, processExit)

  // 폰의 키보드는 화면 크기를 바꾸지 않고 위에 덮이므로, 가려진 만큼 창을 올린다
  React.useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const processKeyboard = () =>
      Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
    let offsetTop = viewport.offsetTop
    let motion: Animation | undefined
    setKeyboard(processKeyboard())
    // 키보드가 뜰 때 브라우저도 화면을 밀어 올려 창이 두 번 움직이므로, 눈에 보이던 자리에서 새 자리까지 한 번에 잇는다
    const handleResize = () => {
      const node = content.current!
      const before = node.getBoundingClientRect().top - offsetTop
      offsetTop = viewport.offsetTop
      motion?.cancel()
      flushSync(() => setKeyboard(processKeyboard()))
      const distance = before - (node.getBoundingClientRect().top - offsetTop)
      if (Math.abs(distance) < 1 || processIsCalm()) return
      motion = node.animate(
        { translate: [`0 ${distance}px`, "0 0"] },
        { duration: 240, easing: getComputedStyle(node).transitionTimingFunction }
      )
    }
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
        ref={composedRef}
        data-slot="sheet-content"
        style={{
          bottom: keyboard,
          maxHeight: `calc(100dvh - ${keyboard + 16}px)`,
          ...style,
        }}
        className={cn(
          "fixed inset-x-0 z-50 mx-auto grid w-full max-w-lg gap-4 overflow-y-auto rounded-t-lg border border-b-0 bg-background p-5 shadow-lg transition-none duration-200 ease-drawer outline-none data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:animate-in data-[state=open]:duration-280 data-[state=open]:slide-in-from-bottom motion-reduce:animate-none",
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
