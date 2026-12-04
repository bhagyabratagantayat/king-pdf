import type { PlatformConfig } from '@pdf-platform/configuration/server';

/**
 * Production clustered queue adapter using BullMQ + Redis when QUEUE_DRIVER=bullmq.
 * Dynamically imported so local single-node sqlite queue deployments operate cleanly
 * without requiring an active Redis broker during local dev/tests.
 */
export async function createBullMqQueueHandle(config: PlatformConfig) {
  if (!config.redisUrl) {
    throw new Error('REDIS_URL is required when QUEUE_DRIVER=bullmq');
  }
  const { Queue } = await import('bullmq');
  return new Queue('pdf-platform-jobs', {
    connection: { url: config.redisUrl } as never,
    defaultJobOptions: {
      attempts: 2,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: { age: 3600, count: 500 },
      removeOnFail: { age: 7200, count: 500 },
    },
  });
}
