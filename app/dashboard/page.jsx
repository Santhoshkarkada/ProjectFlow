"use client";

import { useSession } from "next-auth/react";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation"; // Import router to refresh page

export default function Dashboard() {
  const { data: session, status } = useSession();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    if (status === "authenticated") {
      fetchProjects();
    }
  }, [status]);

  const fetchProjects = async () => {
    try {
      const res = await fetch("/api/projects");
      const data = await res.json();
      setProjects(data);
      setLoading(false);
    } catch (error) {
      console.log(error);
    }
  };

  // ✅ The Delete Function
  const removeProject = async (id) => {
    const confirmed = confirm("Are you sure you want to delete this project?");

    if (confirmed) {
      try {
        const res = await fetch(`/api/projects/${id}`, {
          method: "DELETE",
        });

        if (res.ok) {
          // Remove the project from the UI immediately (Optimistic update)
          setProjects((prev) => prev.filter((project) => project._id !== id));
          router.refresh();
        }
      } catch (error) {
        console.log(error);
      }
    }
  };

  if (status === "loading") return <div className="p-10">Loading...</div>;
  if (status === "unauthenticated") return <div className="p-10">Access Denied</div>;

  return (
    <div className="max-w-5xl mx-auto py-10 px-6">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-500">Welcome back, {session?.user?.name}</p>
        </div>
        <Link 
          href="/dashboard/create" 
          className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-6 py-3 rounded-xl transition shadow-md"
        >
          + New Project
        </Link>
      </div>

      {loading ? (
        <p>Loading projects...</p>
      ) : projects.length === 0 ? (
        <div className="text-center py-20 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
          <p className="text-gray-500 text-lg mb-4">You don't have any projects yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((project) => (
            <div key={project._id} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md transition relative">
            <Link href={`/dashboard/projects/${project._id}`} className="hover:underline">
  <h2 className="text-xl font-bold text-gray-800 mb-2">{project.title}</h2>
</Link>
              <p className="text-gray-500 text-sm mb-4 line-clamp-3">{project.description}</p>
              
              <div className="flex justify-between items-center mt-4 pt-4 border-t border-gray-100">
                <span className="text-xs text-gray-400">
                  {new Date(project.createdAt).toLocaleDateString()}
                </span>
                
                {/* ✅ The Delete Button with onClick */}
                <button 
                  onClick={() => removeProject(project._id)}
                  className="text-red-500 text-sm font-medium hover:text-red-700 transition"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}