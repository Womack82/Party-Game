// Le « toc » du bois, fabriqué par le navigateur (aucun fichier audio).
let ctx = null;
const CLE = 'party-game-son';
export const son = {
  actif: (() => { try { return localStorage.getItem(CLE) !== 'non'; } catch { return true; } })(),
  basculer() { this.actif = !this.actif; try { localStorage.setItem(CLE, this.actif ? 'oui' : 'non'); } catch {} if (this.actif) this.toc(); },
  // Le navigateur n'autorise le son qu'après un premier toucher
  debloquer() { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch {} },
  toc(retard = 0, force = 1, grave = 1) {
    if (!this.actif || !ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + retard;
    for (const [f, v, d] of [[820 * grave, .3, .05], [1310 * grave, .16, .03], [240 * grave, .35, .09]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .8, t + d);
      g.gain.setValueAtTime(v * force, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d);
    }
  },
  victoire() { [0, .11, .22, .42].forEach((t, i) => this.toc(t, .9, [1, 1.26, 1.5, 2][i])); },
};
addEventListener('pointerdown', () => son.debloquer());
addEventListener('keydown', () => son.debloquer());
