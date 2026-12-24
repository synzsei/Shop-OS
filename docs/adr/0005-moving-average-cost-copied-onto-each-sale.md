# Profit uses moving average cost, copied onto each sale

Each sale line stores the product's moving average cost at the moment of sale, so past profit never changes when costs do. A product with no cost shows its profit as unknown, not as 100%.

## Considered Options

- **Latest cost**: simplest, but misstates profit whenever prices move while old stock remains.
- **FIFO**: more exact, but needs stock tracked in batches, which small shops will not maintain.
