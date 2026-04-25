"use client";

import { useSession } from "next-auth/react";
import { useState, useEffect, use } from "react"; 
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function ProjectDetails({ params }) {
  const { id } = use(params);
  const { status, data: session } = useSession();
  const router = useRouter();
  
  const [tasks, setTasks] = useState([]);
  const [project, setProject] = useState(null); // To store project details (title, members)
  const [newTask, setNewTask] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === "authenticated") {
      fetchProjectData();
    }
  }, [status, id]);

  const fetchProjectData = async () => {
    try {
      // 1. Fetch Project Details (Title, Members)
      // Note: We are reusing the GET /api/projects endpoint but filtering in JS for simplicity
      // In a real app, you'd have a specific GET /api/projects/[id] endpoint
      const resProj = await fetch("/api/projects");
      const dataProj = await resProj.json();
      const currentProject = dataProj.find(p => p._id === id);
      setProject(currentProject);

      // 2. Fetch Tasks
      const resTasks = await fetch(`/api/projects/${id}/tasks`);
      const dataTasks = await resTasks.json();
      setTasks(dataTasks);
      
      setLoading(false);
    } catch (error) {
      console.error(error);
    }
  };

  const addTask = async (e) => {
    e.preventDefault();
    if (!newTask) return;

    await fetch(`/api/projects/${id}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: newTask, status: "To Do" }),
    });
    setNewTask("");
    fetchProjectData(); // Refresh
  };

  const inviteMember = async (e) => {
    e.preventDefault();
    if (!inviteEmail) return;

    const res = await fetch(`/api/projects/${id}/invite`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: inviteEmail }),
    });

    if (res.ok) {
      alert("Member invited!");
      setInviteEmail("");
      fetchProjectData(); // Refresh list
    } else {
      alert("Failed to invite. Are you the owner?");
    }
  };

  const toggleStatus = async (task) => {
    const newStatus = task.status === "Done" ? "To Do" : "Done";
    // Optimistic Update
    setTasks(tasks.map(t => t._id === task._id ? { ...t, status: newStatus } : t));
    
    await fetch(`/api/projects/${id}/tasks/${task._id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
  };

  const deleteTask = async (taskId) => {
    if (!confirm("Delete task?")) return;
    setTasks(tasks.filter(t => t._id !== taskId));
    await fetch(`/api/projects/${id}/tasks/${taskId}`, { method: "DELETE" });
  };

  if (loading) return <div className="p-10">Loading Project...</div>;
  if (!project) return <div className="p-10">Project not found</div>;

  const isOwner = project.owner === session?.user?.email;

  return (
    <div className="max-w-6xl mx-auto py-10 px-6 grid grid-cols-1 md:grid-cols-3 gap-8">
      
      {/* LEFT COLUMN: TASKS (2/3 width) */}
      <div className="md:col-span-2 space-y-6">
        <div className="flex items-center gap-4 mb-4">
          <Link href="/dashboard" className="text-gray-500 hover:text-black">← Back</Link>
          <h1 className="text-3xl font-bold text-gray-900">{project.title}</h1>
        </div>

        {/* Add Task */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <form onSubmit={addTask} className="flex gap-3">
            <input
              type="text"
              placeholder="Add a new task..."
              className="flex-1 border text-black border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
            />
            <button className="bg-black text-white font-bold px-6 py-3 rounded-lg hover:bg-gray-800">Add</button>
          </form>
        </div>

        {/* Task List */}
        <div className="space-y-3">
          {tasks.map((task) => (
            <div key={task._id} className="flex justify-between items-center p-4 bg-white border rounded-xl shadow-sm">
              <div onClick={() => toggleStatus(task)} className="flex items-center gap-4 cursor-pointer flex-1">
                <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${task.status === "Done" ? "bg-green-500 border-green-500" : "border-gray-300"}`}>
                  {task.status === "Done" && <span className="text-white text-xs">✓</span>}
                </div>
                <span className={`text-lg ${task.status === "Done" ? "line-through text-gray-400" : "text-gray-800"}`}>
                  {task.title}
                </span>
              </div>
              <button onClick={() => deleteTask(task._id)} className="text-red-400 hover:text-red-600">🗑</button>
            </div>
          ))}
        </div>
      </div>

      {/* RIGHT COLUMN: TEAM INFO (1/3 width) */}
      <div className="space-y-6">
        <div className="bg-blue-50 p-6 rounded-2xl border border-blue-100">
          <h2 className="text-xl font-bold text-blue-900 mb-4">Project Team</h2>
          
          <div className="space-y-3 mb-6">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white text-xs font-bold">
                OWN
              </div>
              <div>
                <p className="text-sm font-bold text-gray-900">Owner</p>
                <p className="text-xs text-gray-500">{project.owner}</p>
              </div>
            </div>

            {project.members && project.members.map((member, index) => (
              <div key={index} className="flex items-center gap-2">
                <div className="w-8 h-8 bg-purple-500 rounded-full flex items-center justify-center text-white text-xs font-bold">
                  MEM
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900">Member</p>
                  <p className="text-xs text-gray-500">{member}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Invite Form (Only show if Owner) */}
          {isOwner && (
            <div className="pt-4 border-t border-blue-200">
              <h3 className="text-sm font-bold text-blue-900 mb-2">Invite Member</h3>
              <form onSubmit={inviteMember} className="flex flex-col gap-2">
                <input 
                  type="email" 
                  placeholder="friend@gmail.com" 
                  className="w-full border text-black border-blue-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
                <button className="bg-blue-600 text-white text-sm font-bold py-2 rounded-lg hover:bg-blue-700">
                  Send Invite
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}