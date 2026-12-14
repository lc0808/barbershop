import { useEffect, useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';

interface ChipScrollerProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
  activeKey?: string | null | undefined;
  as?: 'div' | 'ul';
}

const EDGE_PX = 2;

/**
 * Faixa horizontal de botões que rola dentro dos próprios limites: esmaece a borda do lado que ainda tem
 * conteúdo, encaixa em cada botão e mantém o selecionado (`aria-pressed`/`aria-current`) visível.
 */
export function ChipScroller({
  children,
  activeKey,
  as: Tag = 'div',
  className = '',
  ...rest
}: ChipScrollerProps) {
  const ref = useRef<HTMLDivElement & HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () =>
      setEdges({
        start: element.scrollLeft > EDGE_PX,
        end: element.scrollLeft + element.clientWidth < element.scrollWidth - EDGE_PX,
      });
    update();
    element.addEventListener('scroll', update, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(element);
    return () => {
      element.removeEventListener('scroll', update);
      observer?.disconnect();
    };
  }, []);

  useLayoutEffect(() => {
    const element = ref.current;
    const active = element?.querySelector<HTMLElement>('[aria-pressed="true"], [aria-current="true"]');
    if (!element || !active) return;
    const left = active.offsetLeft - element.offsetLeft;
    const right = left + active.offsetWidth;
    if (left < element.scrollLeft) element.scrollLeft = left - 16;
    else if (right > element.scrollLeft + element.clientWidth)
      element.scrollLeft = right - element.clientWidth + 16;
  }, [activeKey]);

  return (
    <Tag
      ref={ref}
      data-fade-start={edges.start || undefined}
      data-fade-end={edges.end || undefined}
      className={`chip-scroller no-scrollbar flex snap-x snap-proximity gap-2 overflow-x-auto overscroll-x-contain ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}
