import type { Database } from './client.js';
import {
  businessSettings,
  galleryPhotos,
  professionalServices,
  professionals,
  services,
  workingHours,
} from './schema.js';

const WEEKDAYS = [2, 3, 4, 5];
const SATURDAY = 6;

/**
 * Popula uma barbearia de demonstração (3 profissionais, 5 serviços, expediente de terça a sábado com almoço).
 *
 * @returns `false` se o banco já tinha um estabelecimento configurado e nada foi alterado
 */
export async function seedDemo(db: Database): Promise<boolean> {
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
    });
    const catalog = await tx
      .insert(services)
      .values([
        {
          name: 'Corte',
          description: 'Tesoura e máquina, com acabamento',
          durationMin: 40,
          priceCents: 4500,
          sortOrder: 1,
        },
        {
          name: 'Barba',
          description: 'Toalha quente e navalha',
          durationMin: 30,
          priceCents: 3500,
          sortOrder: 2,
        },
        { name: 'Sobrancelha', durationMin: 15, priceCents: 2000, sortOrder: 3 },
        { name: 'Pigmentação', durationMin: 30, priceCents: 4000, sortOrder: 4 },
        { name: 'Hidratação', durationMin: 20, priceCents: 3000, sortOrder: 5 },
      ])
      .returning({ id: services.id, name: services.name });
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
      ].map(([file, alt, style, professional], index) => ({
        imageUrl: `/demo/gallery/${file}.jpg`,
        alt: alt as string,
        style: style as string,
        professionalId: idOf(professional as string),
        sortOrder: index + 1,
      })),
    );

    const offers: Record<string, string[]> = {
      Rafael: ['Corte', 'Barba', 'Sobrancelha', 'Pigmentação'],
      Diego: ['Corte', 'Barba', 'Hidratação'],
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
  return true;
}
