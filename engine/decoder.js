/* Solvaryn HQ — clip decoder worker.
   Fetches one H.264 MP4, demuxes it with mp4box.js, decodes every frame with WebCodecs,
   scales it onto an OffscreenCanvas and posts it back as a JPEG (q .87). */
importScripts("../vendor/mp4box.all.min.js");

let canvas = null, ctx = null;

function description(file, track) {
  const trak = file.getTrackById(track.id);
  for (const entry of trak.mdia.minf.stbl.stsd.entries) {
    const box = entry.avcC || entry.hvcC || entry.vpcC || entry.av1C;
    if (box) {
      const stream = new DataStream(undefined, 0, DataStream.BIG_ENDIAN);
      box.write(stream);
      return new Uint8Array(stream.buffer, 8);
    }
  }
  throw new Error("no codec description");
}

async function decodeClip({ clip, url, w, h }) {
  if (!canvas || canvas.width !== w || canvas.height !== h) {
    canvas = new OffscreenCanvas(w, h);
    ctx = canvas.getContext("2d", { alpha: false });
  }
  const buf = await (await fetch(url)).arrayBuffer();
  let index = 0, pending = [];
  const decoder = new VideoDecoder({
    output: (frame) => {
      const i = index++;
      ctx.drawImage(frame, 0, 0, w, h);
      frame.close();
      pending.push(canvas.convertToBlob({ type: "image/jpeg", quality: 0.87 }).then((blob) => {
        self.postMessage({ type: "frame", clip, index: i, blob });
      }));
    },
    error: (e) => self.postMessage({ type: "error", clip, message: String(e && e.message || e) }),
  });
  await new Promise((resolve, reject) => {
    const file = MP4Box.createFile();
    file.onError = (e) => reject(new Error(e));
    file.onReady = (info) => {
      const track = info.videoTracks[0];
      decoder.configure({ codec: track.codec, codedWidth: track.video.width, codedHeight: track.video.height, description: description(file, track), optimizeForLatency: false });
      file.setExtractionOptions(track.id, null, { nbSamples: Infinity });
      file.start();
    };
    file.onSamples = (_id, _user, samples) => {
      for (const s of samples) {
        decoder.decode(new EncodedVideoChunk({ type: s.is_sync ? "key" : "delta", timestamp: (1e6 * s.cts) / s.timescale, duration: (1e6 * s.duration) / s.timescale, data: s.data }));
      }
      resolve();
    };
    buf.fileStart = 0;
    file.appendBuffer(buf);
    file.flush();
  });
  await decoder.flush();
  decoder.close();
  await Promise.all(pending);
  self.postMessage({ type: "done", clip, count: index });
}

self.onmessage = (e) => {
  if (e.data.type === "decode") decodeClip(e.data).catch((err) => self.postMessage({ type: "error", clip: e.data.clip, message: String(err && err.message || err) }));
};
