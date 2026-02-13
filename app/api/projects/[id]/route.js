"use client";

import { useSession } from "next-auth/react";
import { useState, useEffect, use } from "react"; // Added 'use' for React 19/Next 15 params
import Link from "next/link";

export default function ProjectDetails({ params }) {
  // ✅ Unwrap params (Next.js 15 requirement)
  const { id } = use(params);

  const { status } = useSession();
  const [tasks, setTasks] = useState([]);
  const [newTask, setNewTask] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === "authenticated") {
      fetchTasks();
    }
  }, [status, id]);

  const fetchTasks = async () => {
    const res = await fetch(`/api/projects/${id}/tasks`);
    if (res.ok) {
      const data = await res.json();
      setTasks(data);
    }
    setLoading(false);
  };

  const addTask = async (e) => {
    e.preventDefault();
    if (!newTask) return;

    const res = await fetch(`/api/projects/${id}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: newTask, status: "To Do" }),
    });

    if (res.ok) {
      setNewTask("");
      fetchTasks(); // Refresh list
    }
  };

  // Helper to color-code status
  const getStatusColor = (status) => {
    if (status === "Done") return "bg-green-100 text-green-800";
    if (status === "In Progress") return "bg-yellow-100 text-yellow-800";
    return "bg-gray-100 text-gray-800";
  };

  if (status === "loading" || loading) return <div className="p-10">Loading Board...</div>;

  return (
    <div className="max-w-5xl mx-auto py-10 px-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="text-gray-500 hover:underline">
            ← Back
          </Link>
          <h1 className="text-3xl font-bold text-gray-900">Project Board</h1>
        </div>
      </div>

      {/* Add Task Input */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 mb-8">
        <form onSubmit={addTask} className="flex gap-4">
          <input
            type="text"
            placeholder="What needs to be done?"
            className="flex-1 border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={newTask}
            onChange={(e) => setNewTask(e.target.value)}
          />
          <button className="bg-blue-600 text-white font-bold px-6 py-3 rounded-lg hover:bg-blue-700 transition">
            Add Task
          </button>
        </form>
      </div>

      {/* Task List */}
      <div className="space-y-4">
        {tasks.length === 0 ? (
          <p className="text-center text-gray-500 py-10">No tasks yet. Add one above!</p>
        ) : (
          tasks.map((task) => (
            <div key={task._id} className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex justify-between items-center">
              <div className="flex items-center gap-3">
                {/* Visual Checkbox (Mock for now) */}
                <div className={`w-5 h-5 rounded-full border-2 ${task.status === "Done" ? "bg-green-500 border-green-500" : "border-gray-300"}`}></div>
                <span className={`text-lg ${task.status === "Done" ? "text-gray-400 line-through" : "text-gray-800"}`}>
                  {task.title}
                </span>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusColor(task.status)}`}>
                {task.status}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}