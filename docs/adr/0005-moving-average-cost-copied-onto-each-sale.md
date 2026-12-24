# Profit uses moving average cost, copied onto each sale

Each sale line stores the product's moving average cost at its Branch, so past profit never changes when costs do. A product with no cost shows its profit as unknown, not as 100%.

The server adds the cost when the sale syncs, because costs are kept off selling devices: a cashier could otherwise read the shop's margins from the local catalogue. A sale made offline therefore gets the average known at sync, which may differ slightly from the average when it was made.

When stock is at or below zero, the next Stock-In sets a fresh average, since averaging against negative stock gives nonsense.

## Considered Options

- **Latest cost**: simplest, but misstates profit whenever prices move while old stock remains.
- **FIFO**: more exact, but needs stock tracked in batches, which small shops will not maintain.
