"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import Sidebar from "../components/Sidebar";


export default function Visits() {
  const { getToken } = useAuth();
  const [visits, setVisits] = useState([]);

  useEffect(() => {
    async function load() {
      const jwt = await getToken();
      const res = await fetch("/api/visits", {
        headers: { Authorization: `Bearer ${jwt}` },
      });
      setVisits(await res.json());
    }
    load();
  }, []);

  return (
  <div className="flex">
    <Sidebar />
  <div className="ml-60 w-full min-h-screen bg-gray-50 dark:bg-gray-900 py-12 px-10">
    <div className="max-w-4xl mx-auto">

      {/* Page Header */}
      <div className="flex justify-between items-center mb-10">
        <h1 className="text-4xl font-bold text-gray-900 dark:text-gray-100">
          Visit History
        </h1>

        <Link 
          href="/product"
          className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-5 rounded-lg shadow"
        >
          + New Summary
        </Link>
      </div>

      {/* Card List */}
      <div className="space-y-4">
        {visits.map((v: any) => (
          <Link
            href={`/visits/${v.id}`}
            className="block bg-white dark:bg-gray-800 rounded-xl shadow-md hover:shadow-lg transition p-6 border border-gray-200 dark:border-gray-700"
          >
            <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
              {v.patient_name}
            </h2>
            <p className="text-gray-600 dark:text-gray-400 mt-1">
              {v.visit_date}
            </p>
          </Link>
        ))}
      </div>

      {visits.length === 0 && (
        <p className="text-gray-600 dark:text-gray-300 mt-6">
          No visits found. Generate your first consultation summary!
        </p>
      )}
    </div>
  </div>
  </div>
);
}
