export function scannerSupported() {
  return "BarcodeDetector" in globalThis && !!navigator.mediaDevices?.getUserMedia;
}

export async function startScanner(video, onCode) {
  const detector = new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
  video.srcObject = stream;
  await video.play();
  let last = "", lastAt = 0, busy = false;
  const timer = setInterval(async () => {
    if (busy || video.readyState < 2) return;
    busy = true;
    try {
      const code = (await detector.detect(video))[0]?.rawValue;
      const now = Date.now();
      if (code && (code !== last || now - lastAt > 3000)) {
        last = code;
        lastAt = now;
        onCode(code);
      }
    } catch {
      // image illisible : on réessaie au tour suivant
    } finally {
      busy = false;
    }
  }, 250);
  return () => {
    clearInterval(timer);
    stream.getTracks().forEach(t => t.stop());
    video.srcObject = null;
  };
}
