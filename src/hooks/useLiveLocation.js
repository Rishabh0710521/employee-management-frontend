import { useEffect, useRef } from "react";
import client from "../api/client";

export default function useLiveLocation(enabled = true) {
  const watchIdRef = useRef(null);
  const lastSentRef = useRef(0);

  useEffect(() => {
    // if disabled, stop watcher + mark tracking OFF
    if (!enabled) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }

      client
        .post("/location/my/tracking", { trackingOn: false })
        .catch((e) =>
          console.log("Failed to set tracking OFF:", e?.response?.data || e.message)
        );

      return;
    }

    if (!navigator.geolocation) return;

    // mark tracking ON
    client
      .post("/location/my/tracking", { trackingOn: true })
      .catch((e) =>
        console.log("Failed to set tracking ON:", e?.response?.data || e.message)
      );

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        try {
          const now = Date.now();
          if (now - lastSentRef.current < 15000) return; // 15 sec throttle
          lastSentRef.current = now;

          const { latitude, longitude, accuracy, speed, heading } = pos.coords;

          await client.post("/location/my", {
            lat: latitude,
            lng: longitude,
            accuracy: accuracy ?? null,
            speed: speed ?? null,
            heading: heading ?? null,
            trackingOn: true,
          });
        } catch (e) {
          console.log("Location update failed:", e?.response?.data || e.message);
        }
      },
      (err) => console.log("Location error:", err.message),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );

    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [enabled]);
}