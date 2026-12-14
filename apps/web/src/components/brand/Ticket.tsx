import type { ReactNode } from 'react';
import { UI_MESSAGES } from '../../app/messages';

interface TicketProps {
  number: string;
  time: string;
  day: string;
  muted?: boolean;
  children: ReactNode;
}

/** Senha de papel: canhoto laranja com número, hora e dia, e o corpo preto com os detalhes. */
export function Ticket({ number, time, day, muted = false, children }: TicketProps) {
  return (
    <div className="flex flex-wrap drop-shadow-[6px_6px_0_#111]">
      <div
        className={`flex flex-[1_1_220px] flex-col justify-between gap-5 border-r-[3px] border-dashed border-ink p-6 ${muted ? 'bg-muted-dark' : 'bg-accent'}`}
      >
        <span className="font-mono text-[13px] uppercase">
          {UI_MESSAGES.TICKET.NUMBER} {number}
        </span>
        <span
          className={`text-[clamp(72px,18vw,128px)] leading-[0.8] font-black condensed ${muted ? 'line-through' : ''}`}
        >
          {time}
        </span>
        <span className="font-mono text-sm uppercase">{day}</span>
      </div>
      <div className="min-w-0 flex-[999_1_300px] bg-ink p-6 text-paper">{children}</div>
    </div>
  );
}
