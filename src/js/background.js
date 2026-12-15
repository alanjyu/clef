function duration(styles, name) {
  const value = styles.getPropertyValue(name).trim();
  return parseFloat(value) * (value.endsWith('ms') ? 1 : 1000);
}

export default class PracticeBackground {
  constructor(element) {
    this.element = element;
    this.keys = element.querySelector('[data-key-glow]');
    this.success = element.querySelector('[data-correct-glow]');
    this.motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const styles = getComputedStyle(element);
    this.keyDuration = duration(styles, '--clef-key-glow-duration');
    this.correctDuration = duration(styles, '--clef-correct-glow-duration');
    this.correctDelay = duration(styles, '--clef-correct-glow-delay');
    this.animations = new Map();
    this.motion.addEventListener('change', () => {
      if (this.motion.matches) this.clear();
    });
  }

  press(key) {
    if (this.motion.matches) return;
    const bounds = key.getBoundingClientRect();
    const position = (bounds.left + bounds.width / 2) / window.innerWidth * 100;
    this.keys.style.setProperty('--clef-glow-x', `${Math.max(10, Math.min(90, position)).toFixed(2)}%`);
    this.pulse(this.keys, this.keyDuration, 1.08);
  }

  correct(complete) {
    if (this.motion.matches) return;
    this.pulse(this.success, this.correctDuration, complete ? 1.18 : 1.1,
      this.correctDelay, complete ? 1 : 0.6);
  }

  pulse(layer, milliseconds, scale, delay = 0, strength = 1) {
    const styles = getComputedStyle(layer);
    const start = { opacity: styles.opacity, transform: styles.transform };
    const peak = parseFloat(styles.getPropertyValue('--clef-glow-peak')) * strength;
    this.animations.get(layer)?.cancel();
    const animation = layer.animate([
      start,
      { opacity: peak, transform: 'scale(1)', offset: 0.18 },
      { opacity: 0, transform: `scale(${scale})` }
    ], {
      duration: milliseconds,
      delay,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
    });
    this.animations.set(layer, animation);
    animation.onfinish = () => {
      if (this.animations.get(layer) === animation) this.animations.delete(layer);
    };
  }

  clear() {
    this.animations.forEach(animation => animation.cancel());
    this.animations.clear();
  }
}
