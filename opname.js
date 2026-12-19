/* luistert de eindmix af in de geluidsdraad: haperend beeld kost zo nooit geluid */
class Opname extends AudioWorkletProcessor {
  constructor() { super(); this.N = 4096; this.nieuw(); }
  nieuw() { this.L = new Float32Array(this.N); this.R = new Float32Array(this.N); this.i = 0; }
  process(inputs) {
    const a = inputs[0], l = a[0], r = a[1] || a[0], n = l ? l.length : 128;
    if (!this.i) this.f = currentFrame;
    if (l) { this.L.set(l, this.i); this.R.set(r, this.i); }
    this.i += n;
    if (this.i >= this.N) { this.port.postMessage([this.f, this.L, this.R], [this.L.buffer, this.R.buffer]); this.nieuw(); }
    return true;
  }
}
registerProcessor('opname', Opname);
