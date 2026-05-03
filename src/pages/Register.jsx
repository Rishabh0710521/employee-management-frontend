import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import client from "../api/client";

const Register = () => {
  const [form, setForm] = useState({
    name: "",
    userId: "",
    password: "",
    role: "employee",
  });
  const navigate = useNavigate();

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    try {
      await client.post("/auth/register", form);
      alert("Registered successfully, now login");
      navigate("/login");
    } catch (err) {
      alert(err?.response?.data?.message || "Register failed");
    }
  };

  return (
    <div className="container">
      <h2>Register</h2>
      <form onSubmit={onSubmit}>
        <input name="name" placeholder="Name" onChange={onChange} required />
        <input name="userId" placeholder="User ID (e.g. EMP001)" onChange={onChange} required />
        <input name="password" type="password" placeholder="Password" onChange={onChange} required />
        <select name="role" value={form.role} onChange={onChange}>
          <option value="employee">Employee</option>
          <option value="admin">Admin</option>
        </select>
        <button type="submit">Register</button>
      </form>
      <p>Already user? <Link to="/login">Login</Link></p>
    </div>
  );
};

export default Register;