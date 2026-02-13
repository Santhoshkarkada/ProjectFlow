"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CreateProject() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const router = useRouter();

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!title || !description) {
      alert("Title and description are required");
      return;
    }

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: {
          "Content-type": "application/json",
        },
        body: JSON.stringify({ title, description }),
      });

      if (res.ok) {
        router.push("/dashboard"); // Go back to dashboard after success
        router.refresh(); // Refresh the data
      } else {
        throw new Error("Failed to create a project");
      }
    } catch (error) {
      console.log(error);
    }
  };

  return (
    <div className="flex justify-center items-start min-h-screen pt-20">
      <div className="w-full max-w-lg bg-white p-8 rounded-2xl shadow-lg border border-gray-100">
        <h1 className="text-2xl font-bold mb-6 text-gray-800">Create New Project</h1>
        
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <input
            onChange={(e) => setTitle(e.target.value)}
            value={title}
            className="border border-gray-300 px-4 py-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            type="text"
            placeholder="Project Title"
          />

          <textarea
            onChange={(e) => setDescription(e.target.value)}
            value={description}
            className="border border-gray-300 px-4 py-3 rounded-lg h-32 focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Project Description"
          />

          <button
            type="submit"
            className="bg-black text-white font-bold py-3 px-6 rounded-lg hover:bg-gray-800 transition"
          >
            Create Project
          </button>
        </form>
      </div>
    </div>
  );
}