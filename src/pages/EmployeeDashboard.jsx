import { useEffect, useState } from "react";
import client from "../api/client";
import { useAuth } from "../context/AuthContext";
import useLiveLocation from "../hooks/useLiveLocation";

const cardStyle = {
  background: "#111827",
  border: "1px solid #1f2937",
  borderRadius: "12px",
  padding: "16px",
  minWidth: "220px",
};

const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const EmployeeDashboard = () => {
  const { user } = useAuth();

  const [trackingEnabled, setTrackingEnabled] = useState(true);
  useLiveLocation(trackingEnabled);

  const [loading, setLoading] = useState(true);
  const [todayStatus, setTodayStatus] = useState("Not Marked");
  const [statusSubLabel, setStatusSubLabel] = useState("Today");
  const [todayShift, setTodayShift] = useState("Not Assigned");
  const [todayLocation, setTodayLocation] = useState("-");
  const [liveLocation, setLiveLocation] = useState("-");
  const [message, setMessage] = useState("");

  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth() + 1);

  const [summary, setSummary] = useState([]);
  const [dayRecords, setDayRecords] = useState([]);

  const formatDate = (d) => {
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return "";
    return dt.toLocaleDateString("en-GB");
  };

  const fetchEmployeeData = async () => {
    try {
      setLoading(true);
      setMessage("");

      const dashRes = await client.get("/dashboard/employee");
      const dash = dashRes?.data || {};
      const todayAttendance = dash?.attendanceToday;
      const todaySchedule = dash?.schedule;

      setTodayShift(todaySchedule?.shift || "Not Assigned");
      setTodayLocation(todaySchedule?.location || "-");

      const attRes = await client.get("/attendance/my");
      const list = attRes?.data?.attendance || [];

      if (todayAttendance?.status) {
        setTodayStatus(todayAttendance.status);
        setStatusSubLabel("Today");
      } else if (list.length > 0) {
        const latest = list[0];
        setTodayStatus(latest?.status || "Marked");
        setStatusSubLabel(`Last marked: ${formatDate(latest?.date)}`);
      } else {
        setTodayStatus("Not Marked");
        setStatusSubLabel("No previous record");
      }

      const summaryRes = await client.get(`/attendance/my/summary?year=${year}`);
      setSummary(summaryRes?.data?.months || []);

      const listRes = await client.get(`/attendance/my/list?year=${year}&month=${month}`);
      setDayRecords(listRes?.data?.records || []);

      try {
        const locRes = await client.get("/location/my/latest");
        const loc = locRes?.data?.location;
        if (typeof loc?.lat === "number" && typeof loc?.lng === "number") {
          setLiveLocation(`${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)}`);
          if (typeof loc?.trackingOn === "boolean") setTrackingEnabled(loc.trackingOn);
        } else {
          setLiveLocation("-");
        }
      } catch {
        setLiveLocation("-");
      }
    } catch (err) {
      console.log("Employee dashboard error:", err?.response?.data || err.message);
      setMessage(err?.response?.data?.message || "Failed to load employee data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployeeData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month]);

  if (loading) {
    return (
      <div className="container" style={{ padding: "20px" }}>
        <h2>Loading employee dashboard...</h2>
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: "20px" }}>
      <h2>Employee Dashboard</h2>
      <p>Welcome {user?.name || "Employee"} 👋</p>

      <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", marginTop: "20px" }}>
        <div style={cardStyle}>
          <h3>Today Attendance</h3>
          <p style={{ fontSize: "26px", margin: 0, textTransform: "capitalize" }}>{todayStatus}</p>
          <p style={{ marginTop: "8px", color: "#9ca3af", fontSize: "14px" }}>{statusSubLabel}</p>
        </div>

        <div style={cardStyle}>
          <h3>Today Shift</h3>
          <p style={{ fontSize: "26px", margin: 0 }}>{todayShift}</p>
        </div>

        <div style={cardStyle}>
          <h3>Location</h3>
          <p style={{ fontSize: "18px", margin: 0 }}>{liveLocation}</p>
          <p style={{ marginTop: "8px", color: "#9ca3af", fontSize: "12px" }}>
            Assigned: {todayLocation}
          </p>
          <p style={{ marginTop: "6px", color: trackingEnabled ? "#4ade80" : "#f87171", fontSize: "12px" }}>
            Tracking: {trackingEnabled ? "ON" : "OFF"}
          </p>
        </div>
      </div>

      <div style={{ marginTop: "24px", display: "flex", alignItems: "center" }}>
        <button
          onClick={fetchEmployeeData}
          style={{
            padding: "10px 14px",
            background: "#334155",
            color: "white",
            border: "none",
            borderRadius: "8px",
            cursor: "pointer",
            fontWeight: 600,
          }}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>

        <button
          onClick={() => setTrackingEnabled((p) => !p)}
          style={{
            padding: "10px 14px",
            background: trackingEnabled ? "#dc2626" : "#16a34a",
            color: "white",
            border: "none",
            borderRadius: "8px",
            cursor: "pointer",
            fontWeight: 600,
            marginLeft: "10px",
          }}
        >
          {trackingEnabled ? "Stop Tracking" : "Start Tracking"}
        </button>
      </div>

      <p style={{ marginTop: "14px", color: "#93c5fd" }}>
        Note: Attendance is currently marked by Admin.
      </p>

      <div style={{ marginTop: "28px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px", flexWrap: "wrap" }}>
          <h3 style={{ margin: 0 }}>Yearly Attendance Summary</h3>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            style={{
              padding: "6px 10px",
              borderRadius: "8px",
              background: "#0b1220",
              color: "#fff",
              border: "1px solid #334155",
            }}
          >
            {[2024, 2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", color: "#e5e7eb" }}>
            <thead>
              <tr>
                <th style={{ borderBottom: "1px solid #334155", textAlign: "left", padding: "8px" }}>Month</th>
                <th style={{ borderBottom: "1px solid #334155", textAlign: "left", padding: "8px" }}>Present</th>
                <th style={{ borderBottom: "1px solid #334155", textAlign: "left", padding: "8px" }}>Absent</th>
                <th style={{ borderBottom: "1px solid #334155", textAlign: "left", padding: "8px" }}>Total Marked</th>
              </tr>
            </thead>
            <tbody>
              {summary.map((m) => (
                <tr key={m.month}>
                  <td style={{ borderBottom: "1px solid #1f2937", padding: "8px" }}>{monthNames[m.month - 1]}</td>
                  <td style={{ borderBottom: "1px solid #1f2937", padding: "8px" }}>{m.present}</td>
                  <td style={{ borderBottom: "1px solid #1f2937", padding: "8px" }}>{m.absent}</td>
                  <td style={{ borderBottom: "1px solid #1f2937", padding: "8px" }}>{m.totalMarked}</td>
                </tr>
              ))}
              {summary.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ padding: "10px", color: "#9ca3af" }}>
                    No attendance summary found for selected year.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ marginTop: "28px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px", flexWrap: "wrap" }}>
          <h3 style={{ margin: 0 }}>Day-wise Attendance</h3>
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            style={{
              padding: "6px 10px",
              borderRadius: "8px",
              background: "#0b1220",
              color: "#fff",
              border: "1px solid #334155",
            }}
          >
            {monthNames.map((m, idx) => (
              <option key={m} value={idx + 1}>{m}</option>
            ))}
          </select>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", color: "#e5e7eb" }}>
            <thead>
              <tr>
                <th style={{ borderBottom: "1px solid #334155", textAlign: "left", padding: "8px" }}>Date</th>
                <th style={{ borderBottom: "1px solid #334155", textAlign: "left", padding: "8px" }}>Status</th>
                <th style={{ borderBottom: "1px solid #334155", textAlign: "left", padding: "8px" }}>Check In</th>
                <th style={{ borderBottom: "1px solid #334155", textAlign: "left", padding: "8px" }}>Check Out</th>
                <th style={{ borderBottom: "1px solid #334155", textAlign: "left", padding: "8px" }}>Note</th>
              </tr>
            </thead>
            <tbody>
              {dayRecords.map((r) => (
                <tr key={r._id}>
                  <td style={{ borderBottom: "1px solid #1f2937", padding: "8px" }}>{formatDate(r.date)}</td>
                  <td style={{ borderBottom: "1px solid #1f2937", padding: "8px", textTransform: "capitalize" }}>{r.status}</td>
                  <td style={{ borderBottom: "1px solid #1f2937", padding: "8px" }}>{r.checkIn || "-"}</td>
                  <td style={{ borderBottom: "1px solid #1f2937", padding: "8px" }}>{r.checkOut || "-"}</td>
                  <td style={{ borderBottom: "1px solid #1f2937", padding: "8px" }}>{r.note || "-"}</td>
                </tr>
              ))}
              {dayRecords.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ padding: "10px", color: "#9ca3af" }}>
                    No attendance records for selected month.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {message && <p style={{ marginTop: "8px", color: "#fca5a5" }}>{message}</p>}
    </div>
  );
};

export default EmployeeDashboard;