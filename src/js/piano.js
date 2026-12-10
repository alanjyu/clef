/*!
Sample mapping and MP3 alignment adapted from musictheory/piano.js.
https://github.com/musictheory/piano.js

Copyright (c) 2015 musictheory.net, LLC.
Copyright (c) 2007 Mats Helgesson

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
*/

const SAMPLE_URL = new URL('../audio/clef/piano.mp3', import.meta.url).href;
const NOTE_SECONDS = 2.2;
const RELEASE_SECONDS = 0.035;

// MIDI key, file offset (seconds), loop start within the note (seconds),
// loop length (frames at 22050 Hz), decay (seconds).
const SAMPLES = [
  [36, 0.2, 4.8, 2697, 22.75],
  [40, 5.2, 4.8, 1873, 21.75],
  [44, 10.2, 3.8, 1699, 20.75],
  [48, 14.2, 3.8, 1517, 19.75],
  [52, 18.2, 3.8, 1873, 18.75],
  [56, 22.2, 2.8, 1699, 17.75],
  [60, 25.2, 2.8, 2107, 16.75],
  [64, 28.2, 2.3, 1271, 15.75],
  [68, 30.7, 2.3, 1699, 14.75],
  [72, 33.2, 1.8, 295, 13.75],
  [76, 35.2, 1.3, 1572, 12.75],
  [80, 36.7, 1.3, 1699, 11.75],
  [84, 38.2, 1.3, 1201, 10.75]
].map(([key, offset, loopStart, frames, decay]) => ({ key, offset, loopStart, loopSeconds: frames / 22050, decay }));

export default class Piano {
  constructor(onPlaybackChange = () => {}) {
    this.context = null;
    this.samples = null;
    this.loading = null;
    this.voice = null;
    this.request = 0;
    this.playing = false;
    this.onPlaybackChange = onPlaybackChange;
  }

  setPlaying(playing) {
    if (this.playing === playing) return;
    this.playing = playing;
    this.onPlaybackChange(playing);
  }

  async loadSamples(context) {
    if (this.samples) return this.samples;
    if (this.loading) return this.loading;
    const loading = (async () => {
      const response = await fetch(SAMPLE_URL);
      if (!response.ok) throw new Error('The piano recording could not be loaded.');
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      // The file starts with a calibration tone. Locate it to compensate for
      // browser-specific MP3 decoder padding, then skip it during playback.
      const data = buffer.getChannelData(0);
      const marker = data.subarray(0, buffer.sampleRate).findIndex(value => value > 0.5);
      if (marker < 0) throw new Error('The piano recording is missing its timing marker.');
      const offset = marker / buffer.sampleRate - 27 / 44100;
      const last = SAMPLES[SAMPLES.length - 1];
      if (last.offset + offset + last.loopStart + last.loopSeconds > buffer.duration) {
        throw new Error('The piano recording is incomplete.');
      }
      const samples = { buffer, offset };
      if (context === this.context) this.samples = samples;
      return samples;
    })();
    this.loading = loading;
    try {
      return await loading;
    } finally {
      // A failed download can be retried. A completed older load must not
      // clear a new load started after close().
      if (this.loading === loading) this.loading = null;
    }
  }

  stopVoice() {
    const voice = this.voice;
    if (!voice) return;
    this.voice = null;
    const now = voice.context.currentTime;
    const volume = voice.gain.gain;
    if (volume.cancelAndHoldAtTime) volume.cancelAndHoldAtTime(now);
    else {
      volume.cancelScheduledValues(now);
      volume.setValueAtTime(volume.value, now);
    }
    volume.linearRampToValueAtTime(0, now + RELEASE_SECONDS);
    voice.sources.forEach(source => source.stop(now + RELEASE_SECONDS));
    this.setPlaying(false);
  }

  cancel() {
    this.request += 1;
    this.stopVoice();
  }

  async play(notes) {
    const request = ++this.request;
    if (!notes.length) return this.stopVoice();
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) throw new Error('Piano playback is not supported.');
    if (!this.context || this.context.state === 'closed') {
      this.context = new AudioContext();
      this.samples = null;
      this.loading = null;
    }
    const context = this.context;
    let samples;
    try {
      // Resume within the user gesture, before waiting for fetch/decode on iOS.
      const resumed = context.state === 'running' ? Promise.resolve() : context.resume();
      [, samples] = await Promise.all([resumed, this.loadSamples(context)]);
    } catch (error) {
      if (request !== this.request || context !== this.context) return;
      throw error;
    }
    if (request !== this.request || context !== this.context || context.state === 'closed') return;
    this.stopVoice();

    const now = context.currentTime + 0.012;
    const gain = context.createGain();
    const volume = 0.48 / Math.sqrt(notes.length);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.setValueAtTime(volume, now + NOTE_SECONDS - 0.16);
    gain.gain.linearRampToValueAtTime(0, now + NOTE_SECONDS);
    gain.connect(context.destination);
    const nodes = [gain];
    const sources = notes.map(note => {
      const midi = 69 + 12 * Math.log2(note.frequency / 440);
      // The nearest recorded note also covers ledger notes beyond C2-C6.
      const sample = SAMPLES.reduce((nearest, candidate) =>
        Math.abs(candidate.key - midi) <= Math.abs(nearest.key - midi) ? candidate : nearest);
      const source = context.createBufferSource();
      const rate = note.frequency / (440 * 2 ** ((sample.key - 69) / 12));
      source.buffer = samples.buffer;
      source.playbackRate.value = rate;
      source.loop = true;
      source.loopStart = samples.offset + sample.offset + sample.loopStart;
      source.loopEnd = source.loopStart + sample.loopSeconds;
      // Continue the recorded decay after reaching the short sustain loop.
      const decay = context.createGain();
      const loopTime = now + (sample.loopStart + sample.loopSeconds) / rate;
      decay.gain.setValueAtTime(1, now);
      decay.gain.setValueAtTime(1, loopTime);
      decay.gain.exponentialRampToValueAtTime(0.000001, loopTime + sample.decay / rate);
      source.connect(decay);
      decay.connect(gain);
      nodes.push(source, decay);
      return { source, offset: samples.offset + sample.offset };
    });
    const voice = { context, gain, sources: sources.map(({ source }) => source) };
    let remaining = sources.length;
    this.voice = voice;
    sources.forEach(({ source, offset }) => {
      source.onended = () => {
        if (--remaining === 0) {
          nodes.forEach(node => node.disconnect());
          if (this.voice === voice) {
            this.voice = null;
            this.setPlaying(false);
          }
        }
      };
      source.start(now, offset);
      source.stop(now + NOTE_SECONDS + 0.01);
    });
    this.setPlaying(true);
  }

  async close() {
    this.cancel();
    const context = this.context;
    this.context = null;
    this.samples = null;
    this.loading = null;
    if (context && context.state !== 'closed') await context.close();
  }
}
