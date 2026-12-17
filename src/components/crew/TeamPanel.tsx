"use client";

import { FormEvent, useEffect, useState } from "react";
import { btnPrimary, btnRoyal } from "./ui";

type Person = { id: string; employeeId: string; name: string; email: string; role: string; active: boolean; phone: string };

export function TeamPanel() {
  const [people, setPeople] = useState<Person[]>([]);
  const [form, setForm] = useState({ employeeId: "", name: "", email: "", password: "", role: "CREW", phone: "" });
  const [phones, setPhones] = useState<Record<string, string>>({});
  const [temp, setTemp] = useState("");
  const [phoneError, setPhoneError] = useState("");
  async function load() {
    const res = await fetch("/api/staff/employees");
    if (res.ok) {
      const employees = ((await res.json()) as { employees: Person[] }).employees;
      setPeople(employees);
      setPhones(Object.fromEntries(employees.map((person) => [person.id, person.phone || ""])));
    }
  }
  useEffect(() => { void load(); }, []);
  async function add(event: FormEvent) {
    event.preventDefault();
    await fetch("/api/staff/employees", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    setForm({ employeeId: "", name: "", email: "", password: "", role: "CREW", phone: "" });
    await load();
  }
  async function reset(id: string) {
    const res = await fetch(`/api/staff/employees/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ resetPassword: true }) });
    const data = (await res.json()) as { temporaryPassword?: string };
    setTemp(data.temporaryPassword ?? "");
  }
  async function savePhone(id: string) {
    setPhoneError("");
    const res = await fetch(`/api/staff/employees/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: phones[id] ?? "" }),
    });
    if (!res.ok) {
      const data = (await res.json()) as { error?: string };
      setPhoneError(data.error || "That phone number didn't save.");
      return;
    }
    await load();
  }
  return (
    <div className="space-y-3">
      {temp && <p className="rounded-2xl bg-gold px-4 py-3 font-bold text-navy">Temporary password: {temp}</p>}
      {phoneError && <p className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-navy">{phoneError}</p>}
      {people.map((person) => (
        <div key={person.id} className="deck-card space-y-3 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-bold text-navy">{person.name} · {person.employeeId}</p>
              <p className="text-sm text-muted">{person.email} · {person.role} · {person.active ? "Active" : "Inactive"}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" className={btnPrimary} onClick={() => void reset(person.id)}>Reset password</button>
              <button type="button" className={btnRoyal} onClick={() => void fetch(`/api/staff/employees/${person.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ active: !person.active }) }).then(load)}>{person.active ? "Deactivate" : "Activate"}</button>
            </div>
          </div>
          <label className="block text-sm font-bold text-navy">Phone for sign-in texts
            <input value={phones[person.id] ?? ""} onChange={(event) => setPhones({ ...phones, [person.id]: event.target.value })} placeholder="555-0100" className="deck-input mt-1 font-normal" />
          </label>
          <button type="button" className={btnRoyal} onClick={() => void savePhone(person.id)}>Save phone</button>
        </div>
      ))}
      <form onSubmit={add} className="deck-card grid gap-2 p-4 md:grid-cols-2">
        <h2 className="font-serif text-2xl text-navy md:col-span-2">Add someone</h2>
        <input required placeholder="Employee ID" value={form.employeeId} onChange={(event) => setForm({ ...form, employeeId: event.target.value })} className="deck-input" />
        <input required placeholder="Name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="deck-input" />
        <input required type="email" placeholder="Email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="deck-input" />
        <input required type="password" placeholder="Password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className="deck-input" />
        <input placeholder="Mobile phone" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} className="deck-input" />
        <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })} className="deck-input"><option value="CREW">Crew</option><option value="MANAGER">Manager</option></select>
        <button className={btnPrimary}>Add employee</button>
      </form>
    </div>
  );
}
