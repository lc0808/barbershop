import type { FaqItemView } from '@barbershop/contracts';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_SECONDARY, WRAP } from '../../components/ui/styles';

/** Perguntas frequentes em acordeão nativo (details/summary), com atalho para o WhatsApp quando a dúvida não está na lista. */
export function FaqSection({
  items,
  whatsapp,
}: {
  items: FaqItemView[];
  whatsapp: string | null | undefined;
}) {
  const phone = whatsapp?.replace(/\D/g, '');
  return (
    <section id="duvidas" aria-labelledby="faq-title" className={`${WRAP} py-16 lg:py-24`}>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[340px_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-20 lg:gap-y-8">
        <div>
          <h2 id="faq-title" className="m-0 text-3xl font-semibold sm:text-4xl">
            {UI_MESSAGES.HOME.FAQ}
          </h2>
          <p className="m-0 mt-4 max-w-[36ch] text-[17px] text-muted">{UI_MESSAGES.HOME.FAQ_LEAD}</p>
        </div>
        <div className="border-t border-line lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {items.map((item) => (
            <details key={item.id} className="group border-b border-line">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[17px] font-semibold [&::-webkit-details-marker]:hidden">
                {item.question}
                <span
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line text-lg leading-none text-forest transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none"
                >
                  +
                </span>
              </summary>
              <p className="m-0 max-w-[62ch] pb-5 text-[16px] leading-relaxed text-muted">{item.answer}</p>
            </details>
          ))}
        </div>
        {phone ? (
          <div className="lg:col-start-1 lg:row-start-2">
            <p className="m-0 text-[15px] font-medium">{UI_MESSAGES.HOME.FAQ_MORE}</p>
            <a href={`https://wa.me/${phone}`} className={`${BTN_SECONDARY} mt-3`}>
              {UI_MESSAGES.HOME.FAQ_WHATSAPP}
            </a>
          </div>
        ) : null}
      </div>
    </section>
  );
}
