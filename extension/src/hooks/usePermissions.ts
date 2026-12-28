import { useState } from "react";

export function usePermissions() {
  const [requesting, setRequesting] = useState(false);

  async function request() {
    setRequesting(true);

    try {
      const permission = await navigator.permissions.query({
        name: "camera",
      });

      if (permission.state === "granted") return true;

      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
      });

      stream.getTracks().forEach((track) => track.stop());

      return true;
    } catch (error) {
      console.error(error);
      return false;
    } finally {
      setRequesting(false);
    }
  }

  return { request, requesting };
}
