import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

const POLL_INTERVAL_MS = 1500;
const isActive = (job) => job && (job.status === 'pending' || job.status === 'running');

// Requests a CSV export, follows the background job and offers the download.
export default function ExportPanel({ formId }) {
    const [job, setJob] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    // Schedules the next poll after each answer; `job` changes on every poll.
    useEffect(() => {
        if (!isActive(job)) return undefined;
        let cancelled = false;
        const poll = () => {
            api.get(`/api/exports/${job.jobId}`)
                .then((next) => {
                    if (cancelled) return;
                    setJob(next);
                    setError('');
                })
                .catch((err) => {
                    if (cancelled) return;
                    setError(err.message);
                    timer = setTimeout(poll, POLL_INTERVAL_MS);
                });
        };
        let timer = setTimeout(poll, POLL_INTERVAL_MS);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [job]);

    async function handleRequest() {
        setBusy(true);
        setError('');
        try {
            setJob(await api.post(`/api/forms/${formId}/exports`));
        } catch (err) {
            // An export is already running, for example after a page reload: follow it.
            if (err.status === 409 && err.data?.jobId) {
                setJob({ jobId: err.data.jobId, status: 'pending', progress: 0 });
            } else {
                setError(err.message);
            }
        } finally {
            setBusy(false);
        }
    }

    async function handleDownload() {
        setError('');
        try {
            const file = await api.download(`/api/exports/${job.jobId}/download`);
            const url = URL.createObjectURL(file);
            const link = document.createElement('a');
            link.href = url;
            link.download = `responses-${formId}.csv`;
            link.click();
            URL.revokeObjectURL(url);
        } catch (err) {
            setError(err.message);
        }
    }

    return (
        <section className="card">
            <h2>Export</h2>
            <p className="chart-note">All responses as a CSV file, prepared in the background.</p>

            {job?.status === 'pending' && <p>Waiting for the worker…</p>}
            {job?.status === 'running' && (
                <p>
                    Preparing: {job.progress}%{' '}
                    <progress value={job.progress} max="100" />
                </p>
            )}
            {job?.status === 'done' && <p>The export is ready ({job.rows} rows).</p>}
            {job?.status === 'failed' && <div className="error">{job.error || 'The export failed.'}</div>}
            {error && <div className="error">{error}</div>}

            <div className="actions">
                {job?.status === 'done' && (
                    <button type="button" className="btn-primary" onClick={handleDownload}>Download CSV</button>
                )}
                <button type="button" onClick={handleRequest} disabled={busy || isActive(job)}>
                    {job ? 'Export again' : 'Export responses'}
                </button>
            </div>
        </section>
    );
}
