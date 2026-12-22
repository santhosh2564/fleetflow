import { connectDatabase, disconnectDatabase, prisma } from '../config/index.js';

async function main(): Promise<void> {
  await connectDatabase();

  const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename IN ('users', 'rides', 'ride_status_history')
    ORDER BY tablename ASC
  `;

  console.log('Database connection verified (SELECT 1 succeeded).');
  console.log(
    'Core tables present:',
    tables.length > 0 ? tables.map((t) => t.tablename).join(', ') : '(none yet - run db:migrate)',
  );
}

main()
  .catch((error) => {
    console.error('Database connection verification failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
