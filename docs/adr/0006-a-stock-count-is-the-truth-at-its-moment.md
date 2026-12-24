# A Stock Count is the truth at its moment

Current stock is the latest Stock Count plus the movements that happened after it, by the time they happened and not the time they arrived. If 12 are counted at 3 pm and a sale of 2 made at 1 pm syncs at 5 pm, stock stays 12, because those 2 were already gone when the count was taken. The late sale is still recorded in full.

## Considered Options

- **Store a count as an adjustment and sum every movement**: the usual design, but sales that sync after a count would be subtracted twice.
