import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

// Shows which backend build is running, so a deployment can be verified in the UI.
export default function VersionFooter() {
    const [info, setInfo] = useState(null);

    useEffect(() => {
        let cancelled = false;
        api.get('/api/version')
            .then((data) => {
                if (!cancelled) setInfo(data);
            })
            .catch(() => {
                // The footer is informational only.
            });
        return () => { cancelled = true; };
    }, []);

    if (!info?.version) return null;

    return (
        <footer className="footer">
            Version {info.version} ({info.gitSha.slice(0, 7)})
        </footer>
    );
}
