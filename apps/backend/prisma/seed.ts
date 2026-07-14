/**
 * Seed script — safe for DEV/UAT only.
 * Never run against PROD (the CLI / pipeline must guard NODE_ENV).
 *
 * Produces:
 *   - 2 users (admin@clientops.dev / Admin123! ADMIN, staff@clientops.dev / Staff123! STAFF)
 *   - 1 demo client (Acme Corp) + 1 demo project (Website Revamp) + 3 demo tasks
 *   - 20 additional fake clients, 50 fake projects, 200 fake tasks (gated by SEED_FAKER)
 *
 *   SEED_FAKER=1 npx prisma db seed
 */
import { PrismaClient, Role, ClientStatus, ProjectStatus, TaskStatus, Priority } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { faker } from '@faker-js/faker';

const prisma = new PrismaClient();

async function seedCore() {
  const adminPasswordHash = await bcrypt.hash('Admin123!', 12);
  const staffPasswordHash = await bcrypt.hash('Staff123!', 12);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@clientops.dev' },
    update: {},
    create: {
      email: 'admin@clientops.dev',
      passwordHash: adminPasswordHash,
      name: 'Ada Admin',
      role: Role.ADMIN,
    },
  });

  const staff = await prisma.user.upsert({
    where: { email: 'staff@clientops.dev' },
    update: {},
    create: {
      email: 'staff@clientops.dev',
      passwordHash: staffPasswordHash,
      name: 'Sam Staff',
      role: Role.STAFF,
    },
  });

  const client = await prisma.client.upsert({
    where: { id: 'seed-client-acme' },
    update: {},
    create: {
      id: 'seed-client-acme',
      name: 'Acme Corp',
      company: 'Acme Corporation',
      email: 'contact@acme.example.com',
      status: ClientStatus.ACTIVE,
      notes: 'Seeded demo client for DEV/UAT.',
    },
  });

  const project = await prisma.project.upsert({
    where: { id: 'seed-project-revamp' },
    update: {},
    create: {
      id: 'seed-project-revamp',
      clientId: client.id,
      name: 'Website Revamp',
      description: 'Rebuild marketing site on Next.js',
      status: ProjectStatus.ACTIVE,
      assignees: { create: [{ userId: staff.id }] },
    },
  });

  const taskSeeds = [
    { id: 'seed-task-1', title: 'Set up Next.js scaffold', status: TaskStatus.DONE, priority: Priority.HIGH },
    { id: 'seed-task-2', title: 'Design homepage wireframe', status: TaskStatus.IN_PROGRESS, priority: Priority.MEDIUM },
    { id: 'seed-task-3', title: 'Integrate CMS', status: TaskStatus.TODO, priority: Priority.MEDIUM },
  ];

  for (const t of taskSeeds) {
    await prisma.task.upsert({
      where: { id: t.id },
      update: {},
      create: {
        id: t.id,
        projectId: project.id,
        title: t.title,
        status: t.status,
        priority: t.priority,
        assigneeId: staff.id,
      },
    });
  }

  return { admin, staff, client, project };
}

async function seedFaker(staff: { id: string }) {
  faker.seed(20260101); // deterministic

  const statuses: ClientStatus[] = [ClientStatus.ACTIVE, ClientStatus.PAUSED, ClientStatus.ARCHIVED];
  const projectStatuses: ProjectStatus[] = [
    ProjectStatus.PLANNING,
    ProjectStatus.ACTIVE,
    ProjectStatus.ON_HOLD,
    ProjectStatus.COMPLETED,
  ];
  const taskStatuses: TaskStatus[] = [
    TaskStatus.TODO,
    TaskStatus.IN_PROGRESS,
    TaskStatus.REVIEW,
    TaskStatus.DONE,
  ];
  const priorities: Priority[] = [Priority.LOW, Priority.MEDIUM, Priority.HIGH];

  const createdClients: { id: string }[] = [];

  for (let i = 0; i < 20; i++) {
    const name = faker.company.name();
    const existing = await prisma.client.findFirst({ where: { name } });
    if (existing) {
      createdClients.push({ id: existing.id });
      continue;
    }
    const c = await prisma.client.create({
      data: {
        name,
        company: faker.company.name(),
        email: faker.internet.email().toLowerCase(),
        phone: faker.phone.number(),
        status: faker.helpers.arrayElement(statuses),
        notes: faker.lorem.sentence(),
      },
    });
    createdClients.push({ id: c.id });
  }

  let projectsCreated = 0;
  for (let i = 0; i < 50; i++) {
    const client = faker.helpers.arrayElement(createdClients);
    const name = `${faker.company.buzzNoun()} ${faker.company.buzzAdjective()} ${faker.company.buzzVerb()}`;
    const existing = await prisma.project.findFirst({ where: { name, clientId: client.id } });
    if (existing) continue;
    await prisma.project.create({
      data: {
        clientId: client.id,
        name,
        description: faker.lorem.paragraph(),
        status: faker.helpers.arrayElement(projectStatuses),
        startDate: faker.date.past({ years: 1 }),
        dueDate: faker.date.future({ years: 1 }),
        assignees: { create: [{ userId: staff.id }] },
      },
    });
    projectsCreated++;
  }

  // Add some additional staff to spread the workload
  const extraStaff = await Promise.all(
    [0, 1, 2].map(async (i) => {
      const hash = await bcrypt.hash('Staff123!', 12);
      return prisma.user.upsert({
        where: { email: `staff${i + 2}@clientops.dev` },
        update: {},
        create: {
          email: `staff${i + 2}@clientops.dev`,
          passwordHash: hash,
          name: faker.person.fullName(),
          role: Role.STAFF,
        },
      });
    }),
  );
  const allStaff = [staff, ...extraStaff];

  // Tasks: 200 spread across all projects
  const allProjects = await prisma.project.findMany({ select: { id: true } });
  let tasksCreated = 0;
  for (let i = 0; i < 200; i++) {
    const project = faker.helpers.arrayElement(allProjects);
    const assignee = faker.helpers.arrayElement(allStaff);
    await prisma.task.create({
      data: {
        projectId: project.id,
        title: faker.hacker.verb() + ' ' + faker.hacker.noun(),
        description: faker.lorem.sentence(),
        status: faker.helpers.arrayElement(taskStatuses),
        priority: faker.helpers.arrayElement(priorities),
        assigneeId: assignee.id,
        dueDate: faker.helpers.maybe(() => faker.date.soon({ days: 60 }), { probability: 0.5 }) ?? null,
      },
    });
    tasksCreated++;
  }

  return { clients: createdClients.length, projects: projectsCreated, tasks: tasksCreated };
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run seed against production.');
  }

  const core = await seedCore();

  let fakerStats: { clients: number; projects: number; tasks: number } | null = null;
  if (process.env.SEED_FAKER === '1') {
    fakerStats = await seedFaker(core.staff);
  }

  // eslint-disable-next-line no-console
  console.log('Seed complete:', {
    admin: core.admin.email,
    staff: core.staff.email,
    client: core.client.name,
    project: core.project.name,
    faker: fakerStats,
  });
}

main()
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
