import { useEffect, useState } from "react";
import client from "../api/client";

const cardStyle = {
  background: "#111827",
  border: "1px solid #1f2937",
  borderRadius: "12px",
  padding: "16px",
  minWidth: "220px",
};

const AdminDashboard = () => {
  const [stats, setStats] = useState({
    totalEmployees: 0,
    presentToday: 0,
    absentToday: 0,
    totalSchedules: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const { data } = await client.get("/dashboard/admin");
        console.log("ADMIN DASHBOARD API:", data);

        setStats({
          totalEmployees:
            data?.users?.totalEmployees ??
            data?.totalEmployees ??
            0,

          presentToday:
            data?.attendance?.presentToday ??
            data?.presentToday ??
            0,

          absentToday:
            data?.attendance?.absentToday ??
            data?.absentToday ??
            0,

          totalSchedules:
            data?.schedules?.totalSchedules ??
            data?.schedules?.todaySchedules ??
            data?.schedule?.totalSchedules ??
            data?.totalSchedules ??
            data?.schedulesCount ??
            0,
        });
      } catch (err) {
        console.log("Dashboard API error:", err?.response?.data || err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="container">
        <h2>Loading dashboard...</h2>
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: "20px" }}>
      <h2>Admin Dashboard</h2>
      <p>Welcome Admin 👋</p>

      <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", marginTop: "20px" }}>
        <div style={cardStyle}>
          <h3>Total Employees</h3>
          <p style={{ fontSize: "28px", margin: 0 }}>{stats.totalEmployees}</p>
        </div>

        <div style={cardStyle}>
          <h3>Present Today</h3>
          <p style={{ fontSize: "28px", margin: 0, color: "#22c55e" }}>
            {stats.presentToday}
          </p>
        </div>

        <div style={cardStyle}>
          <h3>Absent Today</h3>
          <p style={{ fontSize: "28px", margin: 0, color: "#ef4444" }}>
            {stats.absentToday}
          </p>
        </div>

        <div style={cardStyle}>
          <h3>Today Schedules</h3>
          <p style={{ fontSize: "28px", margin: 0, color: "#60a5fa" }}>
            {stats.totalSchedules}
          </p>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;