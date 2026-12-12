import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import ExportPanel from '../components/ExportPanel.jsx';

const percent = (share) => `${Math.round(share * 100)}%`;

export default function FormStatsPage() {
    const { id } = useParams();
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        api.get(`/api/forms/${id}/stats`)
            .then((data) => {
                if (cancelled) return;
                setStats(data);
                setError('');
            })
            .catch((err) => {
                if (!cancelled) setError(err.message);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => { cancelled = true; };
    }, [id]);

    if (loading) return <p>Loading…</p>;
    if (error) return <div className="error">{error}</div>;

    const recentTotal = stats.daily.reduce((sum, day) => sum + day.count, 0);

    return (
        <div>
            <p><Link to="/my-forms">← Back to my forms</Link></p>
            <h1>Statistics of "{stats.form.title}"</h1>
            <p><Link to={`/my-forms/${id}/responses`}>View individual responses →</Link></p>

            <div className="stat-tiles">
                <div className="card stat-tile">
                    <span className="stat-label">Total responses</span>
                    <span className="stat-value">{stats.totalResponses}</span>
                </div>
                <div className="card stat-tile">
                    <span className="stat-label">Last {stats.daily.length} days</span>
                    <span className="stat-value">{recentTotal}</span>
                </div>
            </div>

            {stats.totalResponses === 0 ? (
                <p>No responses yet, so there is nothing to chart.</p>
            ) : (
                <>
                    <ExportPanel formId={id} />
                    <DailyChart daily={stats.daily} />
                    {stats.questions.map((question) => (
                        <QuestionStats key={question.questionId} question={question} />
                    ))}
                </>
            )}
        </div>
    );
}

function DailyChart({ daily }) {
    const max = Math.max(1, ...daily.map((day) => day.count));

    return (
        <section className="card">
            <h2>Responses per day</h2>
            <p className="chart-note">Highest day: {Math.max(...daily.map((day) => day.count))} · dates in UTC</p>
            <div className="column-chart">
                {daily.map((day) => (
                    <div
                        key={day.date}
                        className="column-slot"
                        tabIndex={0}
                        aria-label={`${day.date}: ${day.count} responses`}
                    >
                        <div className="column-bar" style={{ height: `${(day.count / max) * 100}%` }} />
                        <span className="chart-tooltip">{day.date}: {day.count}</span>
                    </div>
                ))}
            </div>
            <div className="column-axis">
                <span>{daily[0].date}</span>
                <span>{daily[daily.length - 1].date}</span>
            </div>
            <details className="chart-table">
                <summary>Show as table</summary>
                <table>
                    <thead>
                        <tr><th>Date</th><th>Responses</th></tr>
                    </thead>
                    <tbody>
                        {daily.filter((day) => day.count > 0).map((day) => (
                            <tr key={day.date}><td>{day.date}</td><td>{day.count}</td></tr>
                        ))}
                    </tbody>
                </table>
            </details>
        </section>
    );
}

function QuestionStats({ question }) {
    return (
        <section className="card">
            <h2>{question.label}</h2>
            <p className="chart-note">
                Answered: {question.answered} ({percent(question.answerRate)} of responses)
                {question.type === 'multiple_choice' && ' · several options could be picked'}
            </p>
            {question.options ? (
                <ul className="bar-list">
                    {question.options.map(({ option, count, share }) => (
                        <li key={option}>
                            <div className="bar-caption">
                                <span>{option}</span>
                                <span className="bar-value">{count} ({percent(share)})</span>
                            </div>
                            <div className="bar-track">
                                <div className="bar-fill" style={{ width: percent(share) }} />
                            </div>
                        </li>
                    ))}
                </ul>
            ) : (
                <>
                    {question.recent.length === 0 ? (
                        <p>No answers yet.</p>
                    ) : (
                        <>
                            <p className="chart-note">Latest answers:</p>
                            <ul className="text-answers">
                                {question.recent.map((value, index) => (
                                    <li key={index}>{value}</li>
                                ))}
                            </ul>
                        </>
                    )}
                </>
            )}
        </section>
    );
}
