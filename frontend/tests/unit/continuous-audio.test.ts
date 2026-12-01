// @vitest-environment node
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { expect, it } from 'vitest';

it('resamples uninterrupted 48k input into exact 40ms little endian mono PCM frames', () => {
  const frames: ArrayBuffer[] = [];
  let Processor: new () => { process(inputs: Float32Array[][]): boolean };
  vm.runInNewContext(
    readFileSync('public/engine-test-audio/pcm-worklet.js', 'utf8'),
    {
      sampleRate: 48000,
      AudioWorkletProcessor: class {
        port = { postMessage: (frame: ArrayBuffer) => frames.push(frame) };
      },
      registerProcessor: (_name: string, ctor: typeof Processor) => {
        Processor = ctor;
      },
    },
  );
  const processor = new Processor!();
  for (let i = 0; i < 30; i++)
    processor.process([[new Float32Array(128).fill(0.5)]]);
  expect(frames).toHaveLength(2);
  for (const frame of frames) {
    expect(frame.byteLength).toBe(1280);
    const view = new DataView(frame);
    for (let i = 0; i < 640; i++)
      expect(view.getInt16(i * 2, true)).toBe(16384);
  }
});

it('normalizes and clips samples and preserves partial frame across process calls', () => {
  const frames: ArrayBuffer[] = [];
  let Processor: new () => { process(inputs: Float32Array[][]): boolean };
  vm.runInNewContext(
    readFileSync('public/engine-test-audio/pcm-worklet.js', 'utf8'),
    {
      sampleRate: 16000,
      AudioWorkletProcessor: class {
        port = { postMessage: (frame: ArrayBuffer) => frames.push(frame) };
      },
      registerProcessor: (_name: string, ctor: typeof Processor) => {
        Processor = ctor;
      },
    },
  );
  const processor = new Processor!();
  processor.process([[new Float32Array(300).fill(-2)]]);
  expect(frames).toHaveLength(0);
  processor.process([[new Float32Array(340).fill(2)]]);
  expect(frames).toHaveLength(1);
  expect(new DataView(frames[0]).getInt16(0, true)).toBe(-32768);
  expect(new DataView(frames[0]).getInt16(1278, true)).toBe(32767);
});
