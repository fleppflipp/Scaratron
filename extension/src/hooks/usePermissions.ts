import { useCallback, useEffect, useRef, useState } from "react";

function releaseStream(stream: MediaStream) {
  stream.getTracks().forEach((track) => track.stop());
}

export function usePermissions() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [error, setError] = useState("");

  const streamRef = useRef<MediaStream | null>(null);
  const requestId = useRef(0);

  const release = useCallback(() => {
    requestId.current++;

    if (streamRef.current) {
      releaseStream(streamRef.current);
      streamRef.current = null;
    }

    setStream(null);
    setRequesting(false);
  }, []);

  const request = useCallback(async () => {
    if (streamRef.current) return;

    const id = ++requestId.current;

    setRequesting(true);
    setError("");

    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, frameRate: 30 },
        audio: false,
      });

      if (id !== requestId.current) {
        releaseStream(media);
        return;
      }

      streamRef.current = media;

      media.getVideoTracks()[0].onended = () => {
        if (streamRef.current !== media) return;

        setError("Camera disconnected.");
        release();
      };

      setStream(media);
    } catch (error) {
      if (id !== requestId.current) return;

      console.error(error);

      if (error instanceof DOMException && error.name === "NotAllowedError") {
        setError("Camera permission denied.");
      } else {
        setError("Camera unavailable.");
      }
    } finally {
      if (id === requestId.current) {
        setRequesting(false);
      }
    }
  }, [release]);

  useEffect(() => {
    return () => {
      requestId.current++;

      if (streamRef.current) {
        releaseStream(streamRef.current);
        streamRef.current = null;
      }
    };
  }, []);

  return {
    stream,
    requesting,
    error,
    request,
    release,
  };
}
