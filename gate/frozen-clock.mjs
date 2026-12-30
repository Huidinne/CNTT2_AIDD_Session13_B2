// Loaded into the server with --import. Stops the clock at GATE_NOW so the time zone check
// gives the same answer at any hour of the day. Only the gate uses this file.
const fixed = Date.parse(process.env.GATE_NOW);
if (Number.isNaN(fixed)) throw new Error('GATE_NOW is missing or invalid');

globalThis.Date = class extends Date {
  constructor(...args) {
    super(...(args.length ? args : [fixed]));
  }

  static now() {
    return fixed;
  }
};
