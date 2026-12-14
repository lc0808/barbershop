import type { PasswordHasher } from '../../application/ports.js';
import type { Database } from './client.js';
import { StaffRepository } from './StaffRepository.js';
import {
  businessSettings,
  faqItems,
  galleryPhotos,
  professionalServices,
  professionals,
  services,
  workingHours,
} from './schema.js';

const WEEKDAYS = [2, 3, 4, 5];
const SATURDAY = 6;

export const DEV_ADMIN = { email: 'admin@demo.local', password: 'demo-admin-123' } as const;

export interface SeedOptions {
  hasher: PasswordHasher;
  devAdmin: boolean;
}

/**
 * Popula uma barbearia de demonstração (3 profissionais, 5 serviços e 2 combos, expediente de terça a sábado com almoço)
 * e, com `devAdmin`, o login de teste do painel. Nunca use `devAdmin` em produção.
 *
 * @returns `false` se o banco já tinha um estabelecimento configurado e nada foi alterado
 */
export async function seedDemo(db: Database, options: SeedOptions): Promise<boolean> {
  const existing = await db.select({ id: businessSettings.id }).from(businessSettings);
  if (existing.length > 0) return false;

  await db.transaction(async (tx) => {
    await tx.insert(businessSettings).values({
      name: 'Barbearia Demo',
      timeZone: 'America/Sao_Paulo',
      addressLine: '[Rua, número]',
      city: '[Cidade]',
      heroImageUrl: '/demo/hero.jpg',
      servicesImageUrl: '/demo/tools.jpg',
      placeImageUrl: '/demo/place.jpg',
      addressReference: '[Ponto de referência]',
      parking: 'Vagas na rua e estacionamento pago a 50 m',
      latitude: -23.5505,
      longitude: -46.6333,
      paymentMethods: ['pix', 'credit', 'debit', 'cash'],
      amenities: ['wifi', 'coffee', 'ac', 'accessible'],
      lateToleranceMin: 10,
    });
    await tx.insert(faqItems).values(
      [
        [
          'Preciso chegar antes do horário?',
          'Chegue uns 5 minutos antes. Temos tolerância de 10 minutos de atraso; depois disso o horário pode ser passado para outra pessoa.',
        ],
        [
          'Posso ir sem agendar?',
          'Pode, se tiver cadeira livre. Quem agendou tem prioridade, então o agendamento garante que você não espera.',
        ],
        [
          'Como remarco ou cancelo?',
          'Pelo link que aparece na confirmação do agendamento (você pode mandar para o seu WhatsApp), até 2 horas antes do horário.',
        ],
        [
          'Preciso pagar alguma coisa para reservar?',
          'Não. O pagamento é feito no local, depois do atendimento, em Pix, cartão ou dinheiro.',
        ],
        ['Vocês atendem criança?', 'Sim, a partir de 4 anos, com o mesmo preço do corte.'],
      ].map(([question, answer], index) => ({
        question: question as string,
        answer: answer as string,
        sortOrder: index + 1,
      })),
    );

    const singles = await tx
      .insert(services)
      .values([
        {
          name: 'Corte',
          description: 'Tesoura e máquina, do jeito que você pedir',
          durationMin: 40,
          priceCents: 4500,
          sortOrder: 1,
          category: 'Cabelo',
          includes: ['Lavagem', 'Acabamento na navalha', 'Finalização com pomada'],
          popular: true,
        },
        {
          name: 'Pigmentação',
          description: 'Disfarça falhas e realça o desenho do corte',
          durationMin: 30,
          priceCents: 4000,
          sortOrder: 2,
          category: 'Cabelo',
        },
        {
          name: 'Barba',
          description: 'Desenho e aparo com toalha quente',
          durationMin: 30,
          priceCents: 3500,
          sortOrder: 3,
          category: 'Barba e acabamento',
          includes: ['Toalha quente', 'Navalha', 'Óleo hidratante'],
        },
        {
          name: 'Sobrancelha',
          description: 'Limpeza na navalha, sem afinar demais',
          durationMin: 15,
          priceCents: 2000,
          sortOrder: 4,
          category: 'Barba e acabamento',
        },
        {
          name: 'Hidratação',
          description: 'Para cabelo e barba ressecados',
          durationMin: 20,
          priceCents: 3000,
          sortOrder: 5,
          category: 'Tratamentos',
          includes: ['Lavagem', 'Máscara hidratante'],
        },
      ])
      .returning({ id: services.id, name: services.name });
    const singleId = (name: string) => singles.find((service) => service.name === name)?.id as string;
    const combos = await tx
      .insert(services)
      .values([
        {
          name: 'Corte + barba',
          description: 'O pacote completo em uma visita',
          durationMin: 65,
          priceCents: 7000,
          sortOrder: 6,
          category: 'Combos',
          includes: ['Lavagem', 'Toalha quente', 'Finalização'],
          popular: true,
          comboOf: [singleId('Corte'), singleId('Barba')],
        },
        {
          name: 'Corte + barba + sobrancelha',
          durationMin: 80,
          priceCents: 8500,
          sortOrder: 7,
          category: 'Combos',
          includes: ['Lavagem', 'Toalha quente', 'Finalização'],
          comboOf: [singleId('Corte'), singleId('Barba'), singleId('Sobrancelha')],
        },
      ])
      .returning({ id: services.id, name: services.name });
    const catalog = [...singles, ...combos];
    const team = await tx
      .insert(professionals)
      .values([
        {
          name: 'Rafael',
          sortOrder: 1,
          photoUrl: '/demo/rafael.jpg',
          specialty: 'Degradê e navalhado',
          careerStartYear: 2014,
        },
        {
          name: 'Diego',
          sortOrder: 2,
          photoUrl: '/demo/diego.jpg',
          specialty: 'Barba clássica com toalha quente',
          careerStartYear: 2018,
        },
        {
          name: 'Marina',
          sortOrder: 3,
          photoUrl: '/demo/marina.jpg',
          specialty: 'Cortes na tesoura e texturizados',
          careerStartYear: 2016,
        },
      ])
      .returning({ id: professionals.id, name: professionals.name });

    const idOf = (name: string) => team.find((professional) => professional.name === name)?.id ?? null;
    await tx.insert(galleryPhotos).values(
      [
        ['fade-1', 'Degradê alto com risca, feito na máquina e finalizado no pente', 'Degradê', 'Rafael'],
        ['barba-1', 'Barba cheia sendo alinhada na tesoura, com corte curto nas laterais', 'Barba', 'Diego'],
        ['social-2', 'Corte social penteado para o lado, finalizado no pente', 'Social', 'Marina'],
        ['fade-2', 'Acabamento da nuca na máquina em cabelo preto', 'Degradê', 'Rafael'],
        ['textura-1', 'Tesoura de desbaste dando textura ao topo do cabelo', 'Texturizado', 'Marina'],
        ['barba-2', 'Barba longa aparada na tesoura, em preto e branco', 'Barba', 'Diego'],
        ['social-1', 'Contorno da lateral na máquina, com o topo mais longo', 'Social', 'Rafael'],
        ['social-3', 'Corte na tesoura sobre o pente, com laterais curtas', 'Social', 'Marina'],
      ].map(([file, alt, style, professional], index) => ({
        imageUrl: `/demo/gallery/${file}.jpg`,
        alt: alt as string,
        style: style as string,
        professionalId: idOf(professional as string),
        sortOrder: index + 1,
      })),
    );

    const offers: Record<string, string[]> = {
      Rafael: [
        'Corte',
        'Barba',
        'Sobrancelha',
        'Pigmentação',
        'Corte + barba',
        'Corte + barba + sobrancelha',
      ],
      Diego: ['Corte', 'Barba', 'Hidratação', 'Corte + barba'],
      Marina: ['Corte', 'Sobrancelha', 'Pigmentação', 'Hidratação'],
    };
    await tx
      .insert(professionalServices)
      .values(
        team.flatMap((professional) =>
          catalog
            .filter((service) => offers[professional.name]?.includes(service.name))
            .map((service) => ({ professionalId: professional.id, serviceId: service.id })),
        ),
      );
    await tx.insert(workingHours).values(
      team.flatMap((professional) => [
        ...WEEKDAYS.flatMap((weekday) => [
          { professionalId: professional.id, weekday, startTime: '09:00', endTime: '12:00' },
          { professionalId: professional.id, weekday, startTime: '13:00', endTime: '19:00' },
        ]),
        { professionalId: professional.id, weekday: SATURDAY, startTime: '09:00', endTime: '14:00' },
      ]),
    );
  });
  if (options.devAdmin)
    await new StaffRepository(db).upsertAdmin(DEV_ADMIN.email, await options.hasher.hash(DEV_ADMIN.password));
  return true;
}
