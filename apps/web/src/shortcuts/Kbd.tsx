/** 자판의 키 하나 */
export const Kbd = ({ children }: { children: string }) => (
  <kbd className="inline-grid h-7 min-w-7 place-items-center rounded-sm border bg-card px-1.5 font-sans text-sm text-muted-foreground">
    {children}
  </kbd>
);
