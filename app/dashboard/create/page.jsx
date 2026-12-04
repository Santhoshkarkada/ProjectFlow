"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function CreateProject() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  
  // NEW: State to manage the dynamic steps
  const [steps, setSteps] = useState(["Phase 1: Planning", "Phase 2: Execution", "Phase 3: Review"]);
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  // Functions to handle the dynamic steps array
  const handleStepChange = (index, value) => {
    const newSteps = [...steps];
    newSteps[index] = value;
    setSteps(newSteps);
  };

  const addStep = () => {
    setSteps([...steps, `New Phase ${steps.length + 1}`]);
  };

  const removeStep = (index) => {
    if (steps.length <= 1) {
      alert("A project must have at least one step!");
      return;
    }
    const newSteps = steps.filter((_, i) => i !== index);
    setSteps(newSteps);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!title || !description) {
      setError("Title and description are required.");
      return;
    }
    
    // Ensure no steps are left completely blank
    const cleanSteps = steps.filter(step => step.trim() !== "");
    if (cleanSteps.length === 0) {
      setError("Please define at least one valid project phase.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-type": "application/json" },
        // Pass the custom steps to our backend!
        body: JSON.stringify({ title, description, steps: cleanSteps }),
      });

      if (res.ok) {
        router.push("/dashboard"); 
        router.refresh(); 
      } else {
        throw new Error("Failed to create project");
      }
    } catch (error) {
      console.log(error);
      setError("Something went wrong while creating the project.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-slate-50 dark:bg-[#090D16] font-sans py-12">
      
      {/* Background Glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-emerald-500/20 dark:bg-emerald-600/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-purple-500/10 dark:bg-purple-600/10 rounded-full blur-[120px] pointer-events-none" />

      {/* The Glassmorphism Card */}
      <div className="z-10 bg-white/80 dark:bg-[#0F1624]/80 backdrop-blur-xl shadow-2xl rounded-3xl p-8 md:p-10 w-full max-w-2xl border border-slate-200 dark:border-slate-800 m-4">
        
        <div className="text-center mb-8">
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-2">
            Create New Project
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Define your next big idea, and customize your workflow phases.
          </p>
        </div>
        
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Project Title</label>
              <input
                onChange={(e) => setTitle(e.target.value)}
                value={title}
                type="text"
                placeholder="e.g. NextJS E-commerce Platform"
                className="w-full text-slate-900 dark:text-white bg-slate-50 dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all placeholder-slate-400"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Description</label>
              <textarea
                onChange={(e) => setDescription(e.target.value)}
                value={description}
                placeholder="Briefly describe what this project is about..."
                className="w-full text-slate-900 dark:text-white bg-slate-50 dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 h-28 resize-none focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all placeholder-slate-400"
              />
            </div>
          </div>

          {/* DYNAMIC STEPS BUILDER */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-6">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Project Workflow Phases</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Define the columns for your Kanban board.</p>
              </div>
              <button 
                type="button" 
                onClick={addStep}
                className="text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 text-sm font-bold bg-emerald-50 dark:bg-emerald-900/20 px-3 py-1.5 rounded-lg transition-colors"
              >
                + Add Phase
              </button>
            </div>
            
            <div className="flex flex-col gap-3">
              {steps.map((step, index) => (
                <div key={index} className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 text-xs font-bold flex-shrink-0">
                    {index + 1}
                  </div>
                  <input
                    type="text"
                    value={step}
                    onChange={(e) => handleStepChange(index, e.target.value)}
                    className="flex-grow text-slate-900 dark:text-white bg-slate-50 dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => removeStep(index)}
                    className="text-slate-400 hover:text-red-500 transition-colors p-2"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-6 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-3.5 rounded-xl transition-all shadow-md hover:shadow-emerald-500/25 active:translate-y-0.5 disabled:opacity-70 disabled:cursor-not-allowed flex justify-center items-center"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              "Create Project & Setup Board"
            )}
          </button>

          {error && (
            <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 text-sm py-2 px-3 rounded-lg text-center font-medium">
              {error}
            </div>
          )}

          <div className="text-center text-sm">
            <Link 
              href="/dashboard" 
              className="font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors"
            >
              Cancel and go back
            </Link>
          </div>

        </form>
      </div>
    </div>
  );
}