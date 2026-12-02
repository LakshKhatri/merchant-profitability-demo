import { isDeepStrictEqual } from 'node:util';
import { migrate } from './migrate.js';
import { seed } from './seed.js';
import { createMerchantRepository } from '../repositories/merchantRepository.js';
import { sampleMerchants } from '../data/sampleMerchants.js';

export async function prepareDemo(database) {
  await migrate(database);
  await seed(database);
  const stored = await createMerchantRepository(database).listMerchants();
  if (!isDeepStrictEqual(stored, sampleMerchants)) {
    throw new Error('Demo records differ from the original portfolio. Existing records were preserved.');
  }
}
