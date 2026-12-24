import { device } from '@/db/schema'
import { storeOperation } from './store-operation'

/** The Store's registered Devices, in the order they were registered. */
export const listDevices = storeOperation(({ tx }) =>
  tx
    .select({ id: device.id, name: device.name, prefix: device.prefix, registeredAt: device.registeredAt })
    .from(device)
    .orderBy(device.registeredAt, device.id),
)
