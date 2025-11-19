"use client"

import { useState, FormEvent } from 'react';
import { useAuth } from '@clerk/nextjs';
import DatePicker from 'react-datepicker';
import ReactMarkdown from 'react-markdown';
import Link from "next/link";
import remarkGfm from 'remark-gfm';
import remarkBreaks from 'remark-breaks';
import { fetchEventSource } from '@microsoft/fetch-event-source';
// Removed 'Protect' from imports
import { UserButton } from '@clerk/nextjs';
import Sidebar from "../components/Sidebar";

function ConsultationForm() {
    const { getToken } = useAuth();
    const [template, setTemplate] = useState("standard");
    const [tone, setTone] = useState("professional");

    
    // Form state
    const [patientName, setPatientName] = useState('');
    const [visitDate, setVisitDate] = useState<Date | null>(new Date());
    const [notes, setNotes] = useState('');

    // Streaming state
    const [output, setOutput] = useState('');
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        setOutput('');
        setLoading(true);

        const jwt = await getToken();
        if (!jwt) {
            setOutput('Authentication required');
            setLoading(false);
            return;
        }

        const controller = new AbortController();
        let buffer = '';

        await fetchEventSource('/api', {
            signal: controller.signal,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${jwt}`,
            },
            body: JSON.stringify({
                patient_name: patientName,
                date_of_visit: visitDate?.toISOString().slice(0, 10),
                notes,
                template,
                tone,
            }),
            onmessage(ev) {
                buffer += ev.data;
                setOutput(buffer);
            },
            onclose() { 
                setLoading(false); 

                // SAVE SUMMARY TO DATABASE
                fetch("/api/save-summary", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${jwt}`,
                  },
                  body: JSON.stringify({
                    patient_name: patientName,
                    visit_date: visitDate?.toISOString().slice(0,10),
                    notes,
                    summary: buffer,
                  }),
                });
            },
            onerror(err) {
                console.error('SSE error:', err);
                controller.abort();
                setLoading(false);
            },
        });
    }

    return (
        <div className="container mx-auto px-4 py-12 max-w-3xl">
            <h1 className="text-4xl font-bold text-gray-900 dark:text-gray-100 mb-8">
                Consultation Notes
            </h1>

            <form onSubmit={handleSubmit} className="space-y-6 bg-white dark:bg-gray-800 rounded-xl shadow-lg p-8">
                <div className="space-y-2">
                    <label htmlFor="patient" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Patient Name
                    </label>
                    <input
                        id="patient"
                        type="text"
                        required
                        value={patientName}
                        onChange={(e) => setPatientName(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                        placeholder="Enter patient's full name"
                    />
                </div>

                <div className="space-y-2">
                    <label htmlFor="date" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Date of Visit
                    </label>
                    <DatePicker
                        id="date"
                        selected={visitDate}
                        onChange={(d: Date | null) => setVisitDate(d)}
                        dateFormat="yyyy-MM-dd"
                        placeholderText="Select date"
                        required
                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                    />
                </div>

                <div className="space-y-2">
                    <label htmlFor="notes" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Consultation Notes
                    </label>
                    <textarea
                        id="notes"
                        required
                        rows={8}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                        placeholder="Enter detailed consultation notes..."
                    />
                    {/* Summary Template Selector */}
                    <div className="space-y-2 mt-4">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Summary Template
                      </label>

                      <select
                        value={template}
                        onChange={(e) => setTemplate(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg 
                                  focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                      >
                        <option value="standard">Standard Medical Summary</option>
                        <option value="diagnostic">Diagnostic Plan</option>
                        <option value="patient_letter">Patient Letter</option>
                        <option value="billing">Billing Summary</option>
                        <option value="insurance">Insurance Report Summary</option>
                        <option value="post_op">Post-Op Instructions</option>
                        <option value="custom">Custom Template (write your own)</option>
                      </select>
                    </div>

                    {/* Tone Selector */}
                    <div className="space-y-2 mt-4">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Output Tone
                      </label>

                      <select
                        value={tone}
                        onChange={(e) => setTone(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg 
                                  focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                      >
                        <option value="professional">Professional</option>
                        <option value="friendly">Friendly</option>
                        <option value="legal">Legal / Insurance Formal</option>
                        <option value="concise">Ultra-Concise</option>
                        <option value="academic">Detailed / Academic</option>
                      </select>
                    </div>

                </div>

                <button 
                    type="submit" 
                    disabled={loading}
                    className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200"
                >
                    {loading ? 'Generating Summary...' : 'Generate Summary'}
                </button>
            </form>

            {output && (
                <section className="mt-8 bg-gray-50 dark:bg-gray-800 rounded-xl shadow-lg p-8">
                    <div className="markdown-content prose prose-blue dark:prose-invert max-w-none">
                        <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]}>
                            {output}
                        </ReactMarkdown>
                    </div>
                </section>
            )}
        </div>
    );
}

export default function Product() {
  
    return (
      <div className="flex">
        <Sidebar />
        <main className="ml-60 min-h-screen w-full bg-gray-50 dark:bg-gray-900 p-10">
            {/* User Menu in Top Right */}
            <div className="absolute top-4 right-4 flex items-center gap-4">
                <Link 
                  href="/visits"
                  className="className=bg-white text-blue-600 dark:text-white dark:bg-blue-700 border border-blue-600 hover:bg-blue-50 dark:hover:bg-blue-800 font-medium py-2 px-4 rounded-lg shadow-sm transition"
                >
                  Visit History
                </Link>
                <UserButton showName={true} />
            </div>

            {/* Render ConsultationForm directly without protection */}
            <ConsultationForm />
        </main>
        </div>
    );
}