import { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import client from "../api/client";

const cardStyle = {
  background: "#111827",
  border: "1px solid #1f2937",
  borderRadius: 12,
  padding: 16,
};

// Geo-fence config
const OFFICE = { lat: 26.83446, lng: 81.02967 }; // your site coords
const RADIUS_METERS = 200; // allowed range

const toRad = (v) => (v * Math.PI) / 180;

const distanceMeters = (aLat, aLng, bLat, bLng) => {
  const R = 6371000;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(aLat)) *
      Math.cos(toRad(bLat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  return R * c;
};

const formatTime = (d) => {
  if (!d) return "-";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "-";
  return dt.toLocaleString("en-IN");
};

const getLastSeen = (updatedAt) => {
  if (!updatedAt) return "-";
  const diffMs = Date.now() - new Date(updatedAt).getTime();
  if (diffMs < 0) return "just now";

  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) return `${sec} sec ago`;

  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min ago`;

  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hr ago`;

  const day = Math.floor(hr / 24);
  return `${day} day ago`;
};

const getTrackingMeta = (row) => {
  const isStale =
    !row?.updatedAt ||
    Date.now() - new Date(row.updatedAt).getTime() > 2 * 60 * 1000; // 2 min

  const text = row?.trackingOn === false ? "OFF" : isStale ? "STALE" : "ON";
  const color =
    row?.trackingOn === false ? "#f87171" : isStale ? "#fbbf24" : "#4ade80";

  return { isStale, text, color };
};

const getWorkStatusStyle = (status) => {
  if (status === "ASSIGNED") return { color: "#4ade80" };
  if (status === "ABSENT") return { color: "#f87171" };
  return { color: "#fbbf24" }; // NO_WORK_ASSIGNED
};

const AdminLiveTracking = () => {
  const [rows, setRows] = useState([]);
  const [workMap, setWorkMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [filter, setFilter] = useState("STALE"); // ALL | ON | STALE | OFF

  const getDateKey = () => new Date().toISOString().slice(0, 10);

  const fetchWorkStatus = async () => {
    try {
      const res = await client.get("/attendance/admin/employee-status", {
        params: { date: getDateKey() },
      });

      const list = res?.data?.data || [];
      const nextMap = {};
      for (const row of list) {
        const empId = String(row?.employee?._id || "");
        if (!empId) continue;
        nextMap[empId] = {
          workStatus: row?.workStatus || "NO_WORK_ASSIGNED",
          assignment: row?.assignment || null,
        };
      }
      setWorkMap(nextMap);
    } catch (e) {
      // silent fail to avoid blocking live tracking
      console.error("Failed to fetch work status:", e?.response?.data || e.message);
    }
  };

  const fetchAll = async (silent = false) => {
    try {
      if (!silent) setLoading(true);

      const [locRes] = await Promise.all([client.get("/location/admin/all"), fetchWorkStatus()]);

      setRows(locRes?.data?.data || []);
      setMsg("");
    } catch (e) {
      setMsg(e?.response?.data?.message || "Failed to fetch live locations");
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();

    const token = localStorage.getItem("token");
    const socket = io("http://localhost:5000", {
      withCredentials: true,
      auth: { token },
    });

    socket.on("connect", () => {
      console.log("Admin socket connected:", socket.id);
    });

    socket.on("connect_error", (err) => {
      console.error("Admin socket auth failed:", err.message);
    });

    socket.on("employee:location:update", (payload) => {
      setRows((prev) => {
        const idx = prev.findIndex(
          (p) =>
            String(p?.employee?._id || p?.employee) ===
            String(payload?.employee?._id || payload?.employee)
        );

        if (idx === -1) {
          return [payload, ...prev].sort(
            (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
          );
        }

        const copy = [...prev];
        copy[idx] = payload;
        return copy.sort(
          (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
        );
      });
    });

    socket.on("disconnect", () => {
      console.log("Admin socket disconnected");
    });

    const intervalId = setInterval(() => {
      fetchAll(true);
    }, 20000);

    return () => {
      clearInterval(intervalId);
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeCount = useMemo(
    () => rows.filter((r) => r?.trackingOn !== false).length,
    [rows]
  );

  const counts = useMemo(() => {
    let on = 0,
      stale = 0,
      off = 0;
    for (const r of rows) {
      const status = getTrackingMeta(r).text;
      if (status === "ON") on += 1;
      else if (status === "STALE") stale += 1;
      else if (status === "OFF") off += 1;
    }
    return { on, stale, off };
  }, [rows]);

  const filteredRows = useMemo(() => {
    if (filter === "ALL") return rows;
    return rows.filter((r) => getTrackingMeta(r).text === filter);
  }, [rows, filter]);

  return (
    <div className="container" style={{ padding: 20 }}>
      <h2>Admin Live Employee Tracking</h2>

      <div style={{ ...cardStyle, marginTop: 12 }}>
        <p style={{ margin: 0 }}>
          Total employees sending location: <b>{rows.length}</b>
        </p>
        <p style={{ margin: "6px 0 0 0" }}>
          Tracking active: <b>{activeCount}</b>
        </p>
      </div>

      <div style={{ marginTop: 12, display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button
          onClick={() => fetchAll(false)}
          style={btnStyle("#334155")}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>

        <button
          onClick={() => setFilter("ALL")}
          style={btnStyle(filter === "ALL" ? "#1d4ed8" : "#1f2937")}
        >
          All ({rows.length})
        </button>
        <button
          onClick={() => setFilter("ON")}
          style={btnStyle(filter === "ON" ? "#15803d" : "#1f2937")}
        >
          ON ({counts.on})
        </button>
        <button
          onClick={() => setFilter("STALE")}
          style={btnStyle(filter === "STALE" ? "#a16207" : "#1f2937")}
        >
          STALE ({counts.stale})
        </button>
        <button
          onClick={() => setFilter("OFF")}
          style={btnStyle(filter === "OFF" ? "#b91c1c" : "#1f2937")}
        >
          OFF ({counts.off})
        </button>
      </div>

      {msg && <p style={{ color: "#fca5a5", marginTop: 10 }}>{msg}</p>}

      <div style={{ overflowX: "auto", marginTop: 16 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", color: "#e5e7eb" }}>
          <thead>
            <tr>
              <th style={th}>Employee</th>
              <th style={th}>User ID</th>
              <th style={th}>Work Status</th>
              <th style={th}>Task</th>
              <th style={th}>Site</th>
              <th style={th}>Latitude</th>
              <th style={th}>Longitude</th>
              <th style={th}>Accuracy (m)</th>
              <th style={th}>Speed</th>
              <th style={th}>Heading</th>
              <th style={th}>Tracking</th>
              <th style={th}>Geo Fence</th>
              <th style={th}>Last Seen</th>
              <th style={th}>Updated At</th>
              <th style={th}>Map</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.map((r) => {
              const emp = r.employee || {};
              const empId = String(emp?._id || r?.employee || "");
              const work = workMap[empId] || {};
              const workStatus = work?.workStatus || "NO_WORK_ASSIGNED";
              const assignment = work?.assignment || null;

              const lat = typeof r.lat === "number" ? r.lat.toFixed(5) : "-";
              const lng = typeof r.lng === "number" ? r.lng.toFixed(5) : "-";
              const tracking = getTrackingMeta(r);

              const fenceStatus =
                typeof r.lat === "number" && typeof r.lng === "number"
                  ? distanceMeters(r.lat, r.lng, OFFICE.lat, OFFICE.lng) <=
                    RADIUS_METERS
                    ? "INSIDE"
                    : "OUTSIDE"
                  : "UNKNOWN";

              const mapUrl =
                typeof r.lat === "number" && typeof r.lng === "number"
                  ? `https://www.google.com/maps?q=${r.lat},${r.lng}`
                  : null;

              return (
                <tr key={String(emp._id || r._id)}>
                  <td style={td}>{emp.name || "-"}</td>
                  <td style={td}>{emp.userId || "-"}</td>

                  <td style={{ ...td, ...getWorkStatusStyle(workStatus), fontWeight: 700 }}>
                    {workStatus}
                  </td>
                  <td style={td}>{assignment?.title || "No Work Assigned"}</td>
                  <td style={td}>{assignment?.siteName || "-"}</td>

                  <td style={td}>{lat}</td>
                  <td style={td}>{lng}</td>
                  <td style={td}>{r.accuracy ?? "-"}</td>
                  <td style={td}>{r.speed ?? "-"}</td>
                  <td style={td}>{r.heading ?? "-"}</td>
                  <td style={{ ...td, color: tracking.color, fontWeight: 700 }}>
                    {tracking.text}
                  </td>
                  <td
                    style={{
                      ...td,
                      fontWeight: 700,
                      color:
                        fenceStatus === "INSIDE"
                          ? "#4ade80"
                          : fenceStatus === "OUTSIDE"
                          ? "#f87171"
                          : "#9ca3af",
                    }}
                  >
                    {fenceStatus}
                  </td>
                  <td style={td}>{getLastSeen(r.updatedAt)}</td>
                  <td style={td}>{formatTime(r.updatedAt)}</td>
                  <td style={td}>
                    {mapUrl ? (
                      <a
                        href={mapUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: "#93c5fd" }}
                      >
                        Open
                      </a>
                    ) : (
                      "-"
                    )}
                  </td>
                </tr>
              );
            })}

            {!loading && filteredRows.length === 0 && (
              <tr>
                <td
                  colSpan={15}
                  style={{
                    padding: 12,
                    color: "#9ca3af",
                    borderBottom: "1px solid #1f2937",
                  }}
                >
                  No records for selected filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const btnStyle = (bg) => ({
  padding: "9px 12px",
  borderRadius: 8,
  border: "none",
  background: bg,
  color: "#fff",
  cursor: "pointer",
  fontWeight: 600,
});

const th = {
  textAlign: "left",
  borderBottom: "1px solid #334155",
  padding: "8px",
};

const td = {
  borderBottom: "1px solid #1f2937",
  padding: "8px",
};

export default AdminLiveTracking;